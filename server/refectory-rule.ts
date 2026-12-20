/** NAU-495: after the Silent Refectory is settled, what the party sees whichever way the slate's reading went. The elders' rule is a caution; the song's missing rest is its own silence. On a page after the recorded outcome, so the outcome keeps its narration. */
const SETTLED=' This silence is the elders’ caution, not the machine’s law. The missing rest belongs to the song, for the whole choir to hold.';
const SEEN=['Under the laughter, the stones in your pack lie still.','Word follows word down the tables, and the stones in your pack lie still.'] as const;
export function refectoryAfter(room:string,choice:0|1){if(room==='choir-3')return SEEN[choice]+SETTLED;}
