import type {Entity} from './types.js';
/** Only the location on screen and decisions already made cross the network. */
export type ChimeSite='belfry'|'post'|'barge'|'press'|'kiln'|'mint'|'orchard'|'switch'|'balcony'|'crypt'|'hearth'|'foundry';
export type ChimeResult='people'|'proof'|'both'|'lost';
export type PostStop='roost'|'junction'|'observatory';
export type PostalMark='wing'|'hand'|'key';
export type PostalReply='found'|'redirected'|'stranded';
export type Dispatch='ballot'|'invitation'|'record';
export type LetterStage='mail'|'mislaid'|'sent';
export interface Receipt {chapter:number;title:string;choice:string;text:string}
export interface Journey {
 stage:'fork'|'site'|'setback'|'result'|'road'|'vow'|'question'|'reply'|LetterStage;
 stop?:PostStop;
 delivery?:{mark:PostalMark;reply?:PostalReply}|{dispatch:Dispatch};
 twoSheets?:boolean;
 letters?:Receipt[];
 guest?:Pick<Entity,'name'|'modelClassId'|'appearanceId'>;
 meetings?:Receipt[];
 nextPost?:string;
 paperWing?:'map'|'thread';
 location?:ChimeSite;
 guide?:'mira'|'oren';
 voice?:{who:string;text:string};
 chapter:number;
 lanterns:number;
 proof:number;
 /** The last bell only: what the party witnessed, then what it adds up to, then Ione's watch if the party left her treading (NAU-505). */
 reckoning?:{seen:{text:string;kept:boolean}[];inferred:string;watch?:string};
 history:{chapter:number;site?:ChimeSite;title:string;summary:string;result:ChimeResult|'passed'}[];
}
