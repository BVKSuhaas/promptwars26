import {createContext,useCallback,useEffect,useRef,useState,type ReactNode} from 'react';
import {ChevronRight} from 'lucide-react';
import { BackgroundTrigger } from '../background/Background';
export const EmbeddedSetup = createContext(false);
export function exitDuration() {return typeof window==='undefined' || document.documentElement.dataset.reducedMotion==='true' || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0:145;}
export function useExit(onClose:()=>void) {
 const callback=useRef(onClose);callback.current=onClose;
 const [leaving,setLeaving]=useState(false),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const close=useCallback(()=>{if(timer.current)return; const duration=exitDuration(); if(!duration){callback.current();return;}setLeaving(true);timer.current=setTimeout(()=>{timer.current=undefined;setLeaving(false);callback.current();},duration);},[]);
 return {leaving,close};
}
export function SetupFrame({children,choosing,personalizing=false}:{children:ReactNode;choosing:boolean;personalizing?:boolean}) {
 return <div className="setup-frame"><header className="setup-header"><span className="setup-brand"><img src="/logo.svg" alt=""/>CareerOS</span><nav className="setup-tab-strip" aria-label="Career setup progress"><span className="is-current" aria-current="step">01 <b>Career setup</b></span><ChevronRight/><span>02 <b>Workspace</b></span></nav><div className="setup-header-actions"><BackgroundTrigger/></div></header><main className="setup-main"><p className="setup-caption">YOUR CAREER PROFILE <span>/</span> {personalizing?'PERSONALIZE YOUR WORKSPACE':choosing?'CHOOSE A DIRECTION':'SET YOUR PREFERENCES'}</p><EmbeddedSetup.Provider value={true}>{children}</EmbeddedSetup.Provider></main></div>;
}
