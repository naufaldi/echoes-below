import {createElement,type ComponentPropsWithoutRef} from 'react';

/** The native button keeps focus, keyboard and offline interaction even before the SDK loads. */
export default function GameButton({children,disabled,...props}:ComponentPropsWithoutRef<'button'>){
 return createElement('ui-button',disabled?{disabled:true}:null,<button type="button" disabled={disabled} {...props}>{children}</button>);
}
