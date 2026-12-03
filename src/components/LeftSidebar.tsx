import { useEffect, useRef, useState } from "react";
import {
  Bell, BookOpen, Briefcase, Compass, FolderGit2, Gamepad2, Home,
  IdCard, ListChecks, Map as MapIcon, MessageSquare, Radar, Sparkles, UserRound, X,
} from "lucide-react";
import type { CareerState } from "../../shared/types";
import { firstName } from "../../shared/generators";
import { useDialogFocus, usePresence } from "./usePresence";

export type NavigationView = CareerState["view"] | "career-profile" | "account-profile";
export interface LeftSidebarProps {
  open: boolean;
  onClose: () => void;
  view: NavigationView;
  state: CareerState;
  pendingTasksCount: number;
  streak: number;
  readiness: number;
  onNavigate: (view: CareerState["view"]) => void;
  onDiscover: () => void;
  onOpenFuture: () => void;
  onOpenReminders: () => void;
  onEditProfile: () => void;
  onCareerProfile?: () => void;
  onAccountProfile?: () => void;
  onToggleSound: () => void;
  onReset: () => void;
}

export function LeftSidebar(props: LeftSidebarProps) {
  const { open, onClose, state, view } = props;
  const ref = useRef<HTMLElement>(null);
  const [isDrawer, setIsDrawer] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 1080px)").matches);
  const { present, visible } = usePresence(open);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 1080px)");
    const update = () => setIsDrawer(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useDialogFocus(ref, open && isDrawer, onClose);
  const act = (callback: () => void) => { onClose(); callback(); };
  const go = (target: CareerState["view"]) => act(() => props.onNavigate(target));
  const careerProfile = () => act(props.onCareerProfile || props.onEditProfile);
  const groups: Array<{ title: string; items: Array<{ id: CareerState["view"]; label: string; icon: typeof Home; badge?: number }> }> = [
    { title: "Workspace", items: [
      { id: "overview", label: "Overview", icon: Home },
      { id: "map", label: "Career Map", icon: MapIcon },
      { id: "library", label: "Career Library", icon: Compass },
      { id: "week", label: "Tasks", icon: ListChecks, badge: props.pendingTasksCount },
    ] },
    { title: "Grow & create", items: [
      { id: "learn", label: "Learn & Upskill", icon: BookOpen },
      { id: "build", label: "Projects", icon: FolderGit2 },
      { id: "radar", label: "Opportunities", icon: Radar },
      { id: "jobs", label: "Job Tracker", icon: Briefcase },
      { id: "identity", label: "Professional Identity", icon: IdCard },
    ] },
    { title: "Explore & reflect", items: [
      { id: "simulator", label: "Career Simulator", icon: Gamepad2 },
      { id: "buddy", label: "Nox", icon: MessageSquare },
    ] },
  ];
  return <>
    {isDrawer && present && <div className={`sidebar-backdrop cos-nav-backdrop${visible ? " is-visible" : ""}`} onClick={onClose} aria-hidden="true" />}
    <aside ref={ref} className={`left-sidebar cos-navigation${(!isDrawer || visible) ? " is-open" : ""}${isDrawer && present ? " is-present" : ""}`}
      aria-label="CareerOS navigation" role={isDrawer && open ? "dialog" : undefined}
      aria-modal={isDrawer && open ? true : undefined} inert={isDrawer && !open}>
      <div className="sidebar-top">
        <button type="button" className="brand sidebar-brand" onClick={() => go("overview")} aria-label="CareerOS overview">
          <img src="/logo.svg" alt="" /><span>Career<span>OS</span></span>
        </button>
        <button type="button" className="icon-button sidebar-close-mobile" onClick={onClose} aria-label="Close navigation"><X size={19} /></button>
      </div>
      <button type="button" className="cos-sidebar-person" onClick={careerProfile}>
        <span className="cos-avatar" aria-hidden="true">{state.profile?.name.trim().charAt(0).toUpperCase() || <UserRound size={18} />}</span>
        <span><strong>{state.profile ? firstName(state.profile.name) : "Your workspace"}</strong><small>{state.path?.title || "Set your career direction"}</small></span>
      </button>
      <nav className="sidebar-scroll" aria-label="Career tools">
        {groups.map((group, index) => <div className="sidebar-section" key={group.title}>
          <h2 className="sidebar-section-label">{group.title}</h2>
          {group.items.map(({ id, label, icon: Icon, badge }) => <button type="button" key={id} data-view={id} className={`sidebar-nav-item${view === id ? " is-active" : ""}`} aria-current={view === id ? "page" : undefined} onClick={() => go(id)}>
            <span className="sidebar-nav-icon" aria-hidden="true"><Icon size={18} /></span><span className="sidebar-nav-copy"><strong>{label}</strong></span>
            {!!badge && <span className="sidebar-badge" aria-label={`${badge} unfinished tasks`}>{badge}</span>}
          </button>)}
          {index === 0 && <button type="button" data-view="career-profile" className={`sidebar-nav-item${view === "career-profile" ? " is-active" : ""}`} aria-current={view === "career-profile" ? "page" : undefined} onClick={careerProfile}>
            <span className="sidebar-nav-icon" aria-hidden="true"><IdCard size={18} /></span><span className="sidebar-nav-copy"><strong>Career Profile</strong></span>
          </button>}
          {index === 2 && <button type="button" className="sidebar-nav-item" onClick={() => act(props.onOpenFuture)}><span className="sidebar-nav-icon" aria-hidden="true"><Sparkles size={18} /></span><span className="sidebar-nav-copy"><strong>Future Self</strong></span></button>}
        </div>)}
        <div className="sidebar-section cos-account-section">
          <h2 className="sidebar-section-label">Preferences</h2>
          {props.onAccountProfile && <button type="button" data-view="account-profile" className={`sidebar-nav-item${view === "account-profile" ? " is-active" : ""}`} aria-current={view === "account-profile" ? "page" : undefined} onClick={() => act(props.onAccountProfile || props.onEditProfile)}>
            <span className="sidebar-nav-icon" aria-hidden="true"><UserRound size={18} /></span><span className="sidebar-nav-copy"><strong>Profile</strong></span>
          </button>}
          <button type="button" className="sidebar-nav-item" onClick={() => act(props.onOpenReminders)}><span className="sidebar-nav-icon" aria-hidden="true"><Bell size={18} /></span><span className="sidebar-nav-copy"><strong>Reminders</strong></span></button>
        </div>
      </nav>
    </aside>
  </>;
}
