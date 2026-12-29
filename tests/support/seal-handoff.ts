import type {PresentationFrame} from '../../shared/types.js';
export const handoff=(frames:PresentationFrame[])=>frames.filter(f=>/brace/.test(f.log.text)&&/weight/.test(f.log.text));
