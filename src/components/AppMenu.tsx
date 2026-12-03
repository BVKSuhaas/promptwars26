import { useRef } from "react";
import {
  BookOpen, Briefcase, Check, Compass, FolderGit2, Gamepad2, Heart, Home,
  IdCard, ListChecks, Map, MessageSquare, Radar, RotateCcw, Sparkles,
  UserRound, Volume2, VolumeX, X,
} from "lucide-react";
import type { CareerState } from "../../shared/types";
import type { NavigationView } from "./LeftSidebar";
import { useDialogFocus, usePresence } from "./usePresence";
import { BackgroundPicker } from "../background/Background";
export interface AppMenuProps {
  open: boolean;
  onClose: () => void;
  view: NavigationView;
  onNavigate: (view: CareerState["view"]) => void;
  onDiscover: () => void;
  onFuture: () => void;
  onAccountProfile?: () => void;
  onCareerProfile?: () => void;
  onReset: () => void;
  sound: boolean;
  onSound: () => void;
  reducedMotion: boolean;
  onMotion: () => void;
  savedIdeas: string[];
  streak: number;
}
export default function AppMenu(props: AppMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { present, visible } = usePresence(props.open);
  useDialogFocus(ref, props.open, props.onClose);
  if (!present) return null;
  const act = (callback: () => void) => { props.onClose(); callback(); };
  const groups = [
    { title: "Workspace", items: [
      { view: "overview", title: "Overview", Icon: Home },
      { view: "map", title: "Career Map", Icon: Map },
      { view: "library", title: "Career Library", Icon: Compass },
      { view: "week", title: "Tasks", Icon: ListChecks },
    ] },
    { title: "Grow & create", items: [
      { view: "learn", title: "Learn & Upskill", Icon: BookOpen },
      { view: "build", title: "Projects", Icon: FolderGit2 },
      { view: "radar", title: "Opportunities", Icon: Radar },
      { view: "jobs", title: "Job Tracker", Icon: Briefcase },
      { view: "identity", title: "Professional Identity", Icon: IdCard },
    ] },
    { title: "Explore & reflect", items: [
      { view: "simulator", title: "Career Simulator", Icon: Gamepad2 },
      { view: "buddy", title: "Nox", Icon: MessageSquare },
    ] },
  ] as const;
  const profileLink = (account: boolean) => {
    const id = account ? "account-profile" : "career-profile";
    return <button type="button" data-view={id} className={props.view === id ? "selected" : ""} aria-current={props.view === id ? "page" : undefined}
      onClick={() => act((account ? props.onAccountProfile : props.onCareerProfile) || props.onDiscover)}>
      {account ? <UserRound size={19} aria-hidden="true" /> : <IdCard size={19} aria-hidden="true" />}{account ? "Profile" : "Career Profile"}
      {props.view === id && <Check size={16} aria-hidden="true" />}
    </button>;
  };
  return <div className={`menu-backdrop cos-menu-backdrop${visible ? " is-visible" : ""}`} inert={!props.open} onMouseDown={(event) => { if (event.target === event.currentTarget) props.onClose(); }}>
    <div className="app-menu cos-app-menu" ref={ref} role="dialog" aria-modal={props.open ? true : undefined} aria-label="CareerOS tools and preferences">
      <div className="menu-header"><button type="button" className="brand" onClick={() => act(() => props.onNavigate("overview"))}><img src="/logo.svg" alt="" />Career<span>OS</span></button><button type="button" className="icon-button" onClick={props.onClose} aria-label="Close menu"><X size={21} /></button></div>
      <p className="menu-hint">Your tools, all in one place.</p>
      {groups.map((group, index) => <section className="cos-menu-group" key={group.title} aria-label={group.title}>
        <h2>{group.title}</h2><nav aria-label={`${group.title} tools`}>
          {group.items.map(({ view, title, Icon }) => <button type="button" data-view={view} key={view} className={props.view === view ? "selected" : ""} aria-current={props.view === view ? "page" : undefined} onClick={() => act(() => props.onNavigate(view))}><Icon size={19} aria-hidden="true" />{title}{props.view === view && <Check size={16} aria-hidden="true" />}</button>)}
          {index === 0 && profileLink(false)}
          {index === 2 && <button type="button" onClick={() => act(props.onFuture)}><Sparkles size={19} aria-hidden="true" />Future Self</button>}
        </nav>
      </section>)}
      {props.onAccountProfile && <section className="cos-menu-group cos-account-section" aria-label="Account"><h2>Account</h2><nav aria-label="Account navigation">{profileLink(true)}</nav></section>}
      <details className="menu-section"><summary>Saved ideas <span>{props.savedIdeas.length}</span></summary>{props.savedIdeas.length ? props.savedIdeas.map((idea, index) => <p className="saved-idea" key={index}><Heart size={16} aria-hidden="true" />{idea}</p>) : <p>No saved ideas yet. Save a useful thought from your conversation with Nox.</p>}</details>
      <details className="menu-section"><summary>Workspace preferences</summary>
        <button type="button" className="menu-setting" aria-pressed={props.sound} onClick={props.onSound}>{props.sound ? <Volume2 size={19} aria-hidden="true" /> : <VolumeX size={19} aria-hidden="true" />}Sound: {props.sound ? "on" : "muted"}</button>
        <button type="button" className="menu-setting" aria-pressed={props.reducedMotion} onClick={props.onMotion}><Sparkles size={19} aria-hidden="true" />Reduced motion: {props.reducedMotion ? "on" : "off"}</button>
        <BackgroundPicker />
        <button type="button" className="menu-setting" onClick={() => act(props.onDiscover)}><IdCard size={19} aria-hidden="true" />Edit career setup</button>
        <button type="button" className="menu-setting reset-menu" onClick={() => act(props.onReset)}><RotateCcw size={19} aria-hidden="true" />Reset workspace data</button>
      </details>
    </div>
  </div>;
}
