import {Component, Suspense, createContext, useContext, useEffect, useMemo, useState, type ReactNode} from 'react';
import {useGLTF} from '@react-three/drei';
import {Box3, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Object3D, Vector3, type Mesh} from 'three';
import {noRaycast} from './rooms/kit';
import {sceneOnePolished} from './SceneOnePreviewLook';
import {sceneOneModels, type SceneOneModel} from '../shared/scene-one-preview-models';

const route = '/__scene-one-private/';
type Extent = readonly [number, number, number];
const lanternMaterials = new WeakMap<MeshStandardMaterial, MeshStandardMaterial>();
function litLantern(source: MeshStandardMaterial) {
  const existing = lanternMaterials.get(source);
  if (existing) return existing;
  const material = source.clone();
  // The source bakes amber glass into the albedo. Reuse that mask so the
  // glazing glows and the original frame, handle and brackets stay opaque.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      #ifdef USE_MAP
        vec3 pane = diffuseColor.rgb;
        float amber = smoothstep(.20,.45,pane.r) * smoothstep(.045,.20,pane.r-pane.b)
          * smoothstep(.06,.19,pane.g);
        totalEmissiveRadiance += amber * vec3(.91,.30,.047);
      #endif
    `);
  };
  material.customProgramCacheKey = () => 'scene-one-lantern-glass';
  lanternMaterials.set(source, material);
  return material;
}

const slots = {
  cart: {extent: [1.8, 1.15, 1.25], yaw: Math.PI / 2, floor: 0},
  // The export already lies flat. Seat it on the mud within the existing wheel pivot.
  wheel: {extent: [.76, .17, .76], yaw: 0, floor: -.068, pitch: Math.PI / 2},
} as const;

class PreviewFallback extends Component<{fallback: ReactNode; children: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() { return {failed: true}; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function PreviewModel({name, extent, yaw = 0, floor = 0, pitch = 0}: {
  name: SceneOneModel; extent: Extent; yaw?: number; floor?: number; pitch?: number;
}) {
  const filename = name + '.glb';
  // Assets sent for this preview must use embedded, uncompressed GLB resources.
  const {scene} = useGLTF(route + filename, false, false);
  const model = useMemo(() => {
    const object = new Group();
    object.rotation.y = yaw;
    object.add(scene.clone(true));
    object.traverse(node => {
      const mesh = node as Mesh;
      if (!mesh.isMesh) return;
      if (sceneOnePolished && name === 'wall-lantern' && mesh.material instanceof MeshStandardMaterial) {
        mesh.material = litLantern(mesh.material);
      }
      node.castShadow = true;
      node.receiveShadow = true;
      node.raycast = () => {};
    });
    const box = new Box3().setFromObject(object, true);
    const size = box.getSize(new Vector3());
    const center = box.getCenter(new Vector3());
    if (box.isEmpty() || ![size.x, size.y, size.z].every(Number.isFinite)
        || Math.max(size.x, size.y, size.z) < .001) {
      throw new Error('Private Scene 1 model has invalid bounds: ' + name);
    }
    const scale = Math.min(
      extent[0] / Math.max(size.x, .001),
      extent[1] / Math.max(size.y, .001),
      extent[2] / Math.max(size.z, .001),
    );
    return {object, scale, offset: [-center.x * scale, floor - box.min.y * scale, -center.z * scale] as [number, number, number]};
  }, [extent, floor, name, scene, yaw]);
  // Undo the procedural wheel's XY-to-ground rotation for the already-flat export.
  return <group name={'private-scene-one:' + filename} rotation={[pitch, 0, 0]}>
    <group position={model.offset} scale={model.scale}><primitive object={model.object} /></group>
  </group>;
}

const AvailableModels = createContext<ReadonlySet<SceneOneModel>>(new Set());
const allowed = new Set<string>(sceneOneModels);

export function PreviewAssets({children, batch = false}: {children: ReactNode; batch?: boolean}) {
  const [available, setAvailable] = useState<ReadonlySet<SceneOneModel>>(new Set());
  useEffect(() => {
    const controller = new AbortController();
    const selection = batch ? new URLSearchParams(location.search).get('scene1Assets') : 'cart,wheel';
    const selected = selection === null ? allowed : new Set(selection.split(','));
    void fetch(route + 'available.json', {signal: controller.signal})
      .then(async response => response.ok && response.headers.get('content-type')?.includes('application/json')
        ? response.json() : [])
      .then((entries: unknown) => {
        if (!Array.isArray(entries) || controller.signal.aborted) return;
        const names = entries.flatMap((file: unknown) =>
          typeof file === 'string' && file.endsWith('.glb') ? [file.slice(0, -4)] : []);
        setAvailable(new Set(names.filter((name): name is SceneOneModel => allowed.has(name) && selected.has(name))));
      }).catch(() => {});
    return () => controller.abort();
  }, [batch]);
  return <AvailableModels.Provider value={available}>{children}</AvailableModels.Provider>;
}

export type KitPropProps = {
  name: SceneOneModel;
  fallback: ReactNode;
  extent: Extent;
  position?: [number, number, number];
  yaw?: number;
  floor?: number;
  pitch?: number;
  fittedDetail?: ReactNode;
};

export function KitProp({fallback, position, fittedDetail, ...model}: KitPropProps) {
  const available = useContext(AvailableModels);
  if (!available.has(model.name)) return fallback;
  return <PreviewFallback fallback={fallback}>
    <Suspense fallback={fallback}>
      <group position={position}><PreviewModel {...model}/>{fittedDetail}</group>
    </Suspense>
  </PreviewFallback>;
}

export type ModelPlacement = {
  position: [number, number, number];
  height: number;
  yaw: number;
  width?: number;
};

function RepeatedModel({name, placements, shadow}: {
  name: SceneOneModel; placements: ModelPlacement[]; shadow: boolean;
}) {
  const {scene} = useGLTF(route + name + '.glb', false, false);
  const meshes = useMemo(() => {
    scene.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(scene);
    const center = bounds.getCenter(new Vector3());
    const h = Math.max(.001, bounds.max.y - bounds.min.y);
    const pivot = new Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z);
    const transform = new Object3D(), instance = new Matrix4();
    const result: InstancedMesh[] = [];
    scene.traverse(node => {
      const mesh = node as Mesh;
      if (!mesh.isMesh) return;
      const inst = new InstancedMesh(mesh.geometry, mesh.material, placements.length);
      const local = new Matrix4().multiplyMatrices(pivot, mesh.matrixWorld);
      placements.forEach(({position, height, yaw, width = 1}, index) => {
        const s = height / h;
        transform.position.set(...position);
        transform.rotation.y = yaw;
        transform.scale.set(s * width, s, s * width);
        transform.updateMatrix();
        inst.setMatrixAt(index, instance.multiplyMatrices(transform.matrix, local));
      });
      inst.castShadow = shadow;
      inst.receiveShadow = true;
      inst.raycast = noRaycast;
      inst.computeBoundingSphere();
      result.push(inst);
    });
    return result;
  }, [scene, placements, shadow]);
  useEffect(() => () => meshes.forEach(mesh => mesh.dispose()), [meshes]);
  return <group name={'scene-one-instances:' + name}>
    {meshes.map((mesh, i) => <primitive key={i} object={mesh}/>)}
  </group>;
}

export function KitRepeats({name, placements, fallback, shadow = false}: {
  name: SceneOneModel; placements: ModelPlacement[]; fallback: ReactNode; shadow?: boolean;
}) {
  const available = useContext(AvailableModels);
  if (!available.has(name)) return fallback;
  return <PreviewFallback fallback={fallback}>
    <Suspense fallback={fallback}><RepeatedModel name={name} placements={placements} shadow={shadow}/></Suspense>
  </PreviewFallback>;
}

export default function SceneOnePrivatePreview({cart, wheel, place}: {
  cart: ReactNode;
  wheel: ReactNode;
  place: (cart: ReactNode, wheel: ReactNode) => ReactNode;
}) {
  return <PreviewAssets>{place(
    <KitProp name="cart" fallback={cart} {...slots.cart} />,
    <KitProp name="wheel" fallback={wheel} {...slots.wheel} />,
  )}</PreviewAssets>;
}
