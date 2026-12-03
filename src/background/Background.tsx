import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, SlidersHorizontal, X } from "lucide-react";
import { useDialogFocus } from "../components/usePresence";
import { BACKGROUNDS, BACKGROUND_KEY, BACKGROUND_MOTION_KEY, PARTICLES, canAnimateBackground, parseBackground, readBackground, readMotionPaused, writePreference, type BackgroundKind } from "./preferences";

function browserStorage(): Storage | undefined {
  try { return typeof window === "undefined" ? undefined : window.localStorage; } catch { return undefined; }
}
function reducedMotion(): boolean {
  return typeof window !== "undefined" && (window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reducedMotion === "true");
}
interface BackgroundSettings {
  kind: BackgroundKind;
  setKind: (kind: BackgroundKind) => void;
  paused: boolean;
  setPaused: (paused: boolean) => void;
  reduced: boolean;
  persisted: boolean;
}
const BackgroundContext = createContext<BackgroundSettings | null>(null);
function useBackground() {
  const value = useContext(BackgroundContext);
  // Components also render alone in existing SSR/smoke tests. The live app
  // always supplies the provider; isolated previews have safe static defaults.
  return value ?? { kind: "still" as const, setKind: () => undefined, paused: false,
    setPaused: () => undefined, reduced: false, persisted: true };
}

export function BackgroundProvider({ children }: { children: ReactNode }) {
  const [kind, updateKind] = useState(() => readBackground(browserStorage()));
  const [paused, updatePaused] = useState(() => readMotionPaused(browserStorage()));
  const [reduced, setReduced] = useState(reducedMotion);
  const [visible, setVisible] = useState(() => typeof document === "undefined" || document.visibilityState !== "hidden");
  const [persisted, setPersisted] = useState(true);
  const setKind = useCallback((next: BackgroundKind) => {
    updateKind(next); setPersisted(writePreference(browserStorage(), BACKGROUND_KEY, next));
  }, []);
  const setPaused = useCallback((next: boolean) => {
    updatePaused(next); setPersisted(writePreference(browserStorage(), BACKGROUND_MOTION_KEY, String(next)));
  }, []);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReduced(reducedMotion());
    const syncVisibility = () => setVisible(document.visibilityState !== "hidden");
    const syncStorage = (event: StorageEvent) => {
      if (event.storageArea && event.storageArea !== browserStorage()) return;
      if (event.key === BACKGROUND_KEY || event.key === null) updateKind(readBackground(browserStorage()));
      if (event.key === BACKGROUND_MOTION_KEY || event.key === null) updatePaused(readMotionPaused(browserStorage()));
    };
    const observer = new MutationObserver(syncMotion);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-reduced-motion"] });
    media.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncVisibility);
    window.addEventListener("storage", syncStorage);
    syncMotion(); syncVisibility();
    return () => {
      observer.disconnect(); media.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncVisibility); window.removeEventListener("storage", syncStorage);
    };
  }, []);
  const value = useMemo(() => ({ kind, setKind, paused, setPaused, reduced, persisted }), [kind, setKind, paused, setPaused, reduced, persisted]);
  return <BackgroundContext.Provider value={value}>
    <BackgroundLayer kind={kind} animate={canAnimateBackground(kind, reduced, paused, visible)} />
    {children}
  </BackgroundContext.Provider>;
}

export function BackgroundLayer({ kind, animate }: { kind: BackgroundKind; animate: boolean }) {
  return <div className={`cos-background cos-background--${kind}`} data-motion={kind !== "still" && animate ? "running" : "paused"} aria-hidden="true">
    {(kind === "snow" || kind === "starfield") && PARTICLES.map((point, index) => <i key={index} className="cos-background-particle" style={{
      "--x": `${point.x}%`, "--y": `${point.y}%`, "--size": `${point.size}px`, "--opacity": point.opacity,
      "--duration": `${point.duration}s`, "--delay": `${point.delay}s`,
    } as CSSProperties} />)}
    {kind === "aurora" && <><i className="cos-aurora-ribbon cos-aurora-ribbon--one" /><i className="cos-aurora-ribbon cos-aurora-ribbon--two" /></>}
    {kind === "water" && [0, 1, 2, 3, 4, 5].map((index) => <i key={index} className="cos-water-ripple" style={{
      "--x": `${18 + index % 3 * 31}%`, "--y": `${22 + index % 2 * 48}%`, "--delay": `${index * -2.8}s`,
    } as CSSProperties} />)}
  </div>;
}

/** Static preview cards never run animation or render a second live effect. */
export function BackgroundPicker() {
  const { kind, setKind, paused, setPaused, reduced, persisted } = useBackground();
  const id = useId();
  return <section className="cos-background-picker" aria-labelledby={`${id}-title`}>
    <div className="cos-background-picker-heading"><h3 id={`${id}-title`}>Background</h3><span>Make space for focus</span></div>
    <div className="cos-background-options" role="group" aria-label="Choose your background">
      {BACKGROUNDS.map((option) => <button key={option.id} type="button" className="cos-background-option" aria-pressed={kind === option.id} onClick={() => setKind(option.id)}>
        <span className={`cos-background-preview cos-background-preview--${option.id}`} aria-hidden="true"><span className="cos-preview-window"><i /><i /><i /></span>{kind === option.id && <span className="cos-background-check"><Check size={12} /></span>}</span>
        <span className="cos-background-option-name">{option.name}</span><span className="cos-background-option-description">{option.description}</span>
      </button>)}
    </div>
    <label className="cos-background-pause"><input type="checkbox" checked={paused} onChange={(event) => setPaused(event.target.checked)} />Pause background motion</label>
    <p className="cos-background-note" role="status">{!persisted ? "Selected for this visit. Browser storage is unavailable." : reduced ? "Motion is off to respect your reduced-motion preference." : paused ? "A still moment. Your background stays selected." : "Saved in this browser. Motion rests when the tab is hidden."}</p>
  </section>;
}

function BackgroundDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useDialogFocus(ref, true, onClose);
  return createPortal(<div className="cos-background-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="cos-background-dialog glass-overlay" ref={ref} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} tabIndex={-1}>
      <header><div><span className="cos-background-eyebrow">YOUR SPACE</span><h2 id={`${id}-title`}>A little atmosphere.</h2></div><button type="button" className="icon-button" aria-label="Close background settings" onClick={onClose}><X size={19} /></button></header>
      <BackgroundPicker />
    </div>
  </div>, document.body);
}

export function BackgroundTrigger() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    // A portal can detach before shared dialog cleanup sees its focused child.
    // This dialog has one explicit owner, so restore directly to that owner.
    trigger.current?.focus({ preventScroll: true });
  }, []);
  return <><button ref={trigger} type="button" className="cos-background-trigger" aria-label="Background settings" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}><SlidersHorizontal size={15} aria-hidden="true" /><span>Background</span></button>{open && <BackgroundDialog onClose={close} />}</>;
}
