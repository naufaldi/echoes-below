import {randomUUID} from 'node:crypto';
import {assertSaveVersion,GameError,type Save} from './game.js';

/** Call after selecting the checkpoint for this save and owner. The parsed
 * snapshot is independent of the live save. Billing stays with its campaign. */
export function restoreCheckpoint(snapshot:string,source:Pick<Save,'id'|'campaignId'>):Save{
 const copy=JSON.parse(snapshot) as Save;
 assertSaveVersion(copy);
 if(copy.id!==source.id)throw new GameError(404,'NOT_FOUND','Checkpoint not found.');
 copy.campaignId=source.campaignId??source.id;
 copy.id=randomUUID();
 copy.name='Restored · '+copy.party[0].name;
 copy.createdAt=copy.updatedAt=new Date().toISOString();
 copy.revision=0;
 copy.checkpointIds=[];
 copy.presentation=[];
 delete copy.plans;
 // Revision 1 belongs to the next choice. Keep past rolls in the journal
 // without letting their old revision numbers trigger narration again.
 for(const entry of copy.logs)entry.revision=0;
 const text='You return to an earlier moment. The road you left stays where it was.';
 if(copy.logs.length<250&&copy.logs.at(-1)?.text!==text)copy.logs.push({id:randomUUID(),revision:0,speaker:'dm',source:'rules',text,rolls:[]});
 return copy;
}
