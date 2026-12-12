import {Component,Suspense,type ReactNode} from 'react';
import {useGLTF} from '@react-three/drei';
import {WorldLabel} from './WorldLabels';
// A speculative rejection stays in Drei's cache. Give the first real visit
// a fresh request before showing the normal fallback or the manual retry.
const prepared=new Set<string>();
export function prepareModel(url:string){
 if(prepared.has(url))return;
 prepared.add(url);
 useGLTF.preload(url);
}
type Props={url:string;name:string;id:string;position:[number,number,number];children:ReactNode;fallback?:ReactNode;loading?:ReactNode};
class AssetBoundary extends Component<Props,{failed:boolean;attempt:number}>{
 state={failed:false,attempt:0};
 static getDerivedStateFromError(){return{failed:true};}
 componentDidCatch(){if(prepared.delete(this.props.url))this.retry();}
 retry=()=>{useGLTF.clear(this.props.url);this.setState(s=>({failed:false,attempt:s.attempt+1}));};
 render(){return this.state.failed?(this.props.fallback??<WorldLabel error id={'asset-error:'+this.props.id} text={this.props.name+' unavailable'} detail="Select to retry model" priority={95} position={this.props.position} onSelect={this.retry}/>):<Suspense key={this.state.attempt} fallback={this.props.loading??null}>{this.props.children}</Suspense>;}
}
export default function IsolatedAsset(props:Props){return <AssetBoundary key={props.url} {...props}/>;}
