import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {AIMode} from '../client/ai-mode.js';

/** NAU-521: before connecting anything, a player can read in Settings that the story is free and whole, what optional live AI adds, what it never changes, and who pays right now. */
const text=(html:string)=>html.replace(/<[^>]+>/g,' ').replace(/&#x27;|&#39;/g,'’').replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/\s+/g,' ');
/** The Settings live AI section as the panel composes it: explainer, picker, then the current-state line. SettingsPanel itself pulls in stylesheets Node cannot load. */
async function settings(aiMode:AIMode,{sponsored=false,connected=false,aiReady=false}={}){
 const picker='../client/AIModePicker.tsx',{default:AIModePicker,LiveAIExplainer,liveAIStatus}=await import(picker);
 return text(renderToStaticMarkup(createElement('section',null,createElement(LiveAIExplainer),createElement(AIModePicker,{value:aiMode,onChange:()=>{},sponsored,connected,inSettings:true}),createElement('p',null,liveAIStatus(aiMode,{connected,ready:aiReady})))));
}

test('with live AI off, Settings says the whole story is free and what live AI would only add',async()=>{
 const page=await settings('off');
 assert.match(page,/Every chapter, ending and party conversation, and the narrator reading the story aloud, is free with no key/);
 assert.match(page,/never unlocks story or a different path/);
 assert.match(page,/“Can I distract the guard\?”/);
 assert.match(page,/if a matching choice is already on the page, it is offered for you to confirm/);
 assert.match(page,/questions to Mira, Oren or the Dungeon Master/);
 assert.match(page,/generated voice/);
 assert.match(page,/companions choosing among their allowed moves in fights, which sends requests on its own/);
 assert.match(page,/Never changes The game rolls every die and applies the rules to settle every outcome\. Live AI can’t roll, grant items, change facts or open new paths\./);
 assert.match(page,/Who pays for live AI/);
 assert.match(page,/Now: live AI is off\. Nothing is charged\./);
 assert.doesNotMatch(page,/new story branches|unlock(s)? (more|extra) story|different play ?style/i);
});

test('the host option says why it is unavailable, and says who pays once it is on',async()=>{
 const off=await settings('off');
 assert.match(off,/Not offered here: the host hasn’t turned it on\./);
 const on=await settings('sponsored',{sponsored:true,aiReady:true});
 assert.match(on,/The host pays from a small shared allowance, fight requests included\. No key needed\./);
 assert.match(on,/Now: live AI is on and the host’s allowance pays, fight requests included, until its shared limit is reached\./);
});

test('with my own key, Settings says nothing runs until it connects, then that my key pays, including requests fights send on their own',async()=>{
 const waiting=await settings('personal');
 assert.match(waiting,/Now: live AI stays off until your key connects\./);
 assert.match(waiting,/OpenAI bills your account for each live AI request, including ones fights send on their own\. Enter your key below\./);
 const connected=await settings('personal',{connected:true,aiReady:true});
 assert.match(connected,/Now: live AI is on and your key pays\. Fights also send requests on their own, so companions can pick their moves\. OpenAI bills these charges; they are not measured here\./);
 assert.match(connected,/Connected for this visit\./);
});
