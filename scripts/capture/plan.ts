/** Pure choices for the capture run, kept apart so tests can prove each one without a browser. */
export interface Size {name:string;width:number;height:number}
export const DEFAULT_SIZES='1280x800,390x844';
export function parseSizes(text:string):Size[]{
 const sizes=text.split(',').map(s=>s.trim()).filter(Boolean).map(s=>{const m=/^(\d{3,4})x(\d{3,4})$/.exec(s);if(!m)throw Error(`Sizes look like 1280x800, not ${s}.`);return {name:s,width:Number(m[1]),height:Number(m[2])};});
 if(!sizes.length)throw Error('Name at least one size.');
 if(new Set(sizes.map(s=>s.name)).size<sizes.length)throw Error('Each size may appear once.');
 return sizes;
}
/** How Chromium draws WebGL without a GPU. SwiftShader ships inside Chromium; llvmpipe needs Mesa on the machine. */
export const RENDERERS={swiftshader:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],llvmpipe:['--use-angle=gl','--ignore-gpu-blocklist']} as const;
export type Renderer=keyof typeof RENDERERS;
export function rendererFlags(name:string):readonly string[]{
 if(!(name in RENDERERS))throw Error(`Renderer is ${Object.keys(RENDERERS).join(' or ')}, not ${name}.`);
 return RENDERERS[name as Renderer];
}
/** One browser, no profile left behind, no sound, no background throttling of the only tab. */
export const browserArgs=(profile:string,renderer:string)=>['--headless=new','--remote-debugging-pipe',`--user-data-dir=${profile}`,'--no-first-run','--no-default-browser-check','--mute-audio','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-extensions','--disable-sync',...rendererFlags(renderer),'about:blank'];
/** What the page reports once it stops waiting for a scene. */
export interface Look {title:string;gpu:string;shades:number;lost:boolean;failure:boolean;sideways:boolean;reduced:boolean;errors:string[];timeout?:string}
/** Fewer shades than this is a flat field: a lost context or an empty room. */
export const MIN_SHADES=24;
export function judge(look:Look|undefined,want:{title:string;reduced:boolean}):string[]{
 if(!look)return ['the page never reported'];
 const problems:string[]=[];
 if(look.timeout)problems.push(look.timeout);
 if(look.title!==want.title)problems.push(`the heading read "${look.title}", not "${want.title}"`);
 if(look.failure)problems.push('the 3D scene could not load');
 if(look.lost||look.shades<MIN_SHADES)problems.push('the scene was blank');
 if(look.reduced!==want.reduced)problems.push('the motion choice was ignored');
 if(look.sideways)problems.push('the page scrolls sideways');
 return [...new Set([...problems,...look.errors])];
}
export const shotName=(scene:string,size:Size,reduced:boolean)=>`${scene}-${size.name}${reduced?'-reduced':''}.png`;
