import {CanvasTexture,SRGBColorSpace,ShaderMaterial,Vector3} from 'three';
import {makeFacetedDie} from './faceted-die';

// One atlas for all faces. The ink lives on the polygons, so the numbers move,
// foreshorten and disappear over the rim just like the enamel underneath.
const CELL=192;
function enamel(faces:number[][][],radii:number[]){
 const canvas=document.createElement('canvas');
 canvas.width=5*CELL;canvas.height=4*CELL;
 const c=canvas.getContext('2d')!;
 for(const [index,outline] of faces.entries()){
  c.save();c.translate(((index%5)+.5)*CELL,(Math.floor(index/5)+.5)*CELL);
  const points=outline.map(([x,y])=>[(x-.5)*CELL,(.5-y)*CELL]),r=radii[index]*CELL;
  const frame=(k:number)=>{
   c.beginPath();for(const [x,y] of points)c.lineTo(x*k,y*k);c.closePath();
  };
  // Deep blue-green enamel, a pool of light below the engraved numerals.
  const wash=c.createRadialGradient(-r*.28,r*.52,0,0,0,r*2.1);
  wash.addColorStop(0,'#22677d');wash.addColorStop(.54,'#123b55');wash.addColorStop(1,'#081925');
  c.fillStyle=wash;c.fillRect(-CELL/2,-CELL/2,CELL,CELL);
  frame(.943);c.lineJoin='round';c.lineWidth=2.9;c.strokeStyle='#062032';c.stroke();
  c.lineWidth=1.45;c.strokeStyle='#dbb676';c.stroke();
  frame(.869);c.lineWidth=1.15;c.strokeStyle='#68abba';c.stroke();
  // Small brass spearpoints and a cut-out in every corner.
  for(const [x,y] of points){
   const len=Math.hypot(x,y);
   c.save();c.rotate(Math.atan2(y,x));
   const start=Math.max(.55*len,r*.94),tip=.87*len;
   c.beginPath();c.moveTo(start,0);c.lineTo(tip-8,4.7);c.lineTo(tip,0);c.lineTo(tip-8,-4.7);c.closePath();
   c.fillStyle='#edc477';c.fill();c.fillStyle='#113447';c.beginPath();c.arc(tip-7,0,1.8,0,Math.PI*2);c.fill();
   c.restore();
  }
  const n=String(index+1),underline=n==='6'||n==='9';
  c.font='bold '+(r*2.25)+'px Georgia, "Times New Roman", serif';
  const box=c.measureText(n),w=box.actualBoundingBoxLeft+box.actualBoundingBoxRight,h=box.actualBoundingBoxAscent+box.actualBoundingBoxDescent;
  const pair=n.length===2,triangle=points.length===3;
  const sx=Math.min(1,r*(pair?(triangle?1.65:1.78):1.21)/w),sy=Math.min(1,r*(underline?1.18:pair&&triangle?1.29:1.41)/h);
  c.save();c.scale(sx,sy);const x=box.actualBoundingBoxLeft-w/2,y=box.actualBoundingBoxAscent-h/2+(underline?-.118:.025)*r/sy;
  c.lineWidth=7;c.strokeStyle='#031827';c.strokeText(n,x,y);
  c.lineWidth=2.2;c.strokeStyle='#ecb464';c.strokeText(n,x,y);
  c.fillStyle='#fff5d4';c.fillText(n,x,y);c.restore();
  if(underline){c.fillStyle='#ffe6a7';c.fillRect(-r*.43,r*.625,r*.86,r*.082);}
  c.restore();
 }
 const texture=new CanvasTexture(canvas);texture.colorSpace=SRGBColorSpace;texture.anisotropy=4;return texture;
}

const vertex=/* glsl */`
 varying vec2 st;
 varying vec3 N,E;
 void main(){
  st=uv;
  vec4 world=modelViewMatrix*vec4(position,1.);
  N=normalize(normalMatrix*normal);E=-world.xyz;
  gl_Position=projectionMatrix*world;
 }
`;

// The die is carried from moonlight to torchlight. A small camera-space key
// and reflected light strips keep the rolled face clear in every chapter.
const fragment=/* glsl */`
 varying vec2 st;
 varying vec3 N,E;
 uniform sampler2D enamel;
 uniform float settle,flash;
 uniform vec3 tint;
 void main(){
  vec3 n=normalize(N), eye=normalize(E), refl=reflect(-eye,n);
  float view=max(0.,dot(n,eye));
  vec3 top=normalize(vec3(-.46,.79,.47));
  float edge=pow(1.-view,2.8);
  float key=max(dot(n,top),0.);
  float strip=pow(max(0.,dot(refl,normalize(vec3(-.61,.69,.39)))),11.);
  float glint=pow(max(0.,dot(refl,normalize(vec3(.69,-.51,.32)))),19.);
  vec3 color;
  #ifdef RAIL
   float sky=smoothstep(-.36,.68,refl.y);
   float seam=1.-smoothstep(.02,.27,abs(refl.y+.24));
   color=mix(vec3(.19,.067,.018),vec3(1.,.68,.28),sky);
   color+=vec3(.77,.53,.23)*(seam+.4*key)+vec3(1.,.89,.62)*(strip+glint+edge);
   color=mix(color,tint,.12+flash*.44);
  #else
   vec3 base=texture2D(enamel,st).rgb;
   float face=smoothstep(.80,.94,view);
   color=base*(.125+key*.23+face*(.46+.44*settle));
   color+=vec3(.031,.143,.212)*edge+vec3(.125,.24,.38)*strip+vec3(.08,.24,.33)*glint;
   color+=tint*flash*.26;
  #endif
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
 }
`;

export function makeTableDie(sides:number){
 const shape=makeFacetedDie(sides),texture=enamel(shape.faces,shape.radii);
 const uniforms={enamel:{value:texture},settle:{value:0},flash:{value:0},tint:{value:new Vector3(1,.65,.15)}};
 const surface=(rail:boolean)=>new ShaderMaterial({uniforms,defines:rail?{RAIL:1}:{},vertexShader:vertex,fragmentShader:fragment,toneMapped:false});
 const materials=[surface(false),surface(true)];
 return {...shape,materials,uniforms,dispose(){texture.dispose();materials.forEach(m=>m.dispose());shape.geometry.dispose();}};
}
