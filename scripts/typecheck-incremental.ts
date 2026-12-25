import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
export const targets={server:'tsconfig.server.json',client:'tsconfig.json',hosted:'tsconfig.hosted.json'} as const;
export type Target=keyof typeof targets;
export const buildInfo=(name:Target)=>`node_modules/.cache/typecheck/${name}.tsbuildinfo`;
const isTarget=(name:string):name is Target=>Object.hasOwn(targets,name);
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const root=fileURLToPath(new URL('../',import.meta.url)),tsc=createRequire(import.meta.url).resolve('typescript/bin/tsc'),asked=process.argv.slice(2),unknown=asked.filter(name=>!isTarget(name));
 if(unknown.length){console.error(`Unknown typecheck target: ${unknown.join(', ')}. Use ${Object.keys(targets).join(', ')}.`);process.exit(2);}
 const failed:Target[]=[];
 for(const name of asked.length?asked.filter(isTarget):Object.keys(targets) as Target[]){const run=spawnSync(process.execPath,[tsc,'-p',targets[name],'--noEmit','--incremental','--tsBuildInfoFile',buildInfo(name)],{cwd:root,stdio:'inherit'});if(run.status!==0)failed.push(name);}
 if(failed.length){console.error(`Typecheck failed: ${failed.join(', ')}`);process.exitCode=1;}
}
