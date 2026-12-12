import React from 'react';
import {createRoot} from 'react-dom/client';
import World from '../../../client/World';
import {inspectPreviewAnimation} from '../../../client/rogue-preview';
import type {PublicSave} from '../../../shared/types';
const fixtures=await fetch('./fixture.json').then(r=>r.json()) as Record<'start'|'clue',PublicSave>;
const save=fixtures[new URLSearchParams(location.search).get('stage')==='clue'?'clue':'start'];
Object.assign(window,{inspectElian:()=>inspectPreviewAnimation('side:water-names'),fixtureScene:save.scene.id});
createRoot(document.getElementById('root')!).render(<World save={save} selected="side:water-names" onSelect={()=>{}} reduced heroClass="guardian" heroRace="human" heroAppearance="ember" companions={null as never} focus={null}/>);
