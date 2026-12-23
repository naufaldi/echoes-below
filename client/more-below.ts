type Box=Pick<DOMRectReadOnly,'top'|'bottom'|'height'>;
/** Whether a scroller's end lies below its visible edge. A hidden panel (a closed drawer) measures nothing and shows no cue. */
export const endsBelow=(e:{isIntersecting:boolean;boundingClientRect:Box;rootBounds:Box|null})=>!e.isIntersecting&&!!e.rootBounds&&e.boundingClientRect.height>0&&e.boundingClientRect.top>=e.rootBounds.bottom;
