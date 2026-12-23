import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {CanvasTexture,SRGBColorSpace,type Sprite,type SpriteMaterial} from 'three';

/** Scene-space text drawn to a canvas texture. Stays in the WebGL scene, so it creates no DOM per frame. */
export default function TextSprite({text,caption,color,position,height=.42,rise=0,life=0,reduced=false,italic=false}:{text:string;caption?:string;color:string;position:[number,number,number];height?:number;rise?:number;life?:number;reduced?:boolean;italic?:boolean}){
 const texture=useMemo(()=>{
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')!,font=`${italic?'italic ':''}${life?800:600} 96px "Fraunces", Georgia, serif`;
  ctx.font=font;const numberWidth=ctx.measureText(text).width;
  const small='800 32px system-ui, sans-serif';ctx.font=small;
  const width=Math.ceil(Math.max(numberWidth,caption?ctx.measureText(caption).width:0))+48;
  canvas.width=width;canvas.height=caption?168:128;
  ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin=life?'round':'miter';ctx.lineWidth=12;ctx.strokeStyle=life?'#150f17':'rgba(10,12,16,.85)';
  const y=canvas.height-62;
  ctx.strokeText(text,width/2,y);ctx.fillStyle=color;ctx.fillText(text,width/2,y);
  if(caption){ctx.font=small;ctx.lineWidth=9;ctx.strokeText(caption,width/2,28);ctx.fillStyle='#fff1ce';ctx.fillText(caption,width/2,28);}
  const t=new CanvasTexture(canvas);t.colorSpace=SRGBColorSpace;return t;
 },[text,color,italic,caption,life]);
 useEffect(()=>()=>texture.dispose(),[texture]);
 const sprite=useRef<Sprite>(null),material=useRef<SpriteMaterial>(null),age=useRef(0);
 useFrame((_,delta)=>{
  if(!life||!sprite.current||!material.current)return;age.current+=delta;const t=Math.min(1,age.current/life);
  if(!reduced){
   const punch=1+.19*Math.sin(Math.PI*Math.min(1,age.current/.21));
   sprite.current.scale.set(height*aspect*punch,height*punch,1);
   sprite.current.position.y=position[1]+rise*(1-(1-t)**3);
  }
  material.current.opacity=t<.7?1:Math.max(0,1-(t-.7)/.3);
 });
 const aspect=texture.image.width/texture.image.height;
 return <sprite ref={sprite} raycast={()=>null} position={position} scale={[height*aspect,height,1]} renderOrder={20}><spriteMaterial ref={material} map={texture} transparent depthTest={false} depthWrite={false} toneMapped={false}/></sprite>;
}
