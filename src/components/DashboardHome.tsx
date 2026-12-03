import { ArrowRight, BookOpen, CheckCircle2, Clock3, Compass, FolderGit2, Gamepad2, ListChecks, Map, MessageSquare, Radar, Sparkles, UserRound } from "lucide-react";
import type { CareerState } from "../../shared/types";
import { firstName } from "../../shared/generators";

export interface DashboardHomeProps {
  state: CareerState;
  /** Legacy props accepted for integration compatibility; never used as display data. */
  sample?: CareerState;
  onSample?: () => void;
  onFresh: () => void;
  onReset?: () => void;
  onMap: () => void;
  onWeek: () => void;
  onLibrary: () => void;
  onSimulator: () => void;
  onStage: (target: CareerState["view"] | "discover") => void;
  onNox?: () => void;
  onCareerProfile?: () => void;
  onNavigate?: (view: CareerState["view"]) => void;
  streak: number;
}
export default function DashboardHome(props: DashboardHomeProps) {
  const { state, onMap, onWeek, onLibrary, onSimulator, streak } = props;
  const pending = state.tasks.filter((task) => !task.done);
  const completed = state.tasks.filter((task) => task.done);
  const mapWork = state.nodes.filter((node) => !["student", "path"].includes(node.kind));
  const mapDone = mapWork.filter((node) => node.done).length;
  const nextNode = mapWork.find((node) => !node.done);
  const project = state.nodes.find((node) => node.kind === "project" && !node.done) || state.nodes.find((node) => node.kind === "project");
  const opportunity = state.nodes.find((node) => node.kind === "opportunity" && !node.done) || state.nodes.find((node) => node.kind === "opportunity");
  const recentWork = completed.slice(-3).reverse();
  const recentNodes = mapWork.filter((node) => node.done && !completed.some((task) => task.nodeId === node.id)).slice(-2).reverse();
  const go = (view: CareerState["view"]) => props.onNavigate ? props.onNavigate(view) : props.onStage(view);
  const nox = props.onNox || (() => go("buddy"));
  const careerProfile = props.onCareerProfile || props.onFresh;
  const progress = mapWork.length ? Math.round(mapDone / mapWork.length * 100) : 0;
  const next = pending[0];
  return <div className="cos-dashboard">
    <header className="cos-dash-heading">
      <div><p className="cos-eyebrow">YOUR WORKSPACE</p><h1>{state.profile ? `Welcome back, ${firstName(state.profile.name)}.` : "Make space for your next move."}</h1><p>{state.path ? <>Working towards <strong>{state.path.title}</strong>. One useful action at a time.</> : "Your tasks, direction and ideas will come together here."}</p></div>
      <button type="button" className="cos-button cos-button-quiet" onClick={careerProfile}><UserRound size={17} aria-hidden="true" />Career Profile</button>
    </header>

    <section className="cos-dashboard-stats" aria-label="Current workspace summary">
      <div><span className="cos-stat-icon"><ListChecks size={19} aria-hidden="true" /></span><span><strong>{pending.length}</strong><small>Tasks to do</small></span></div>
      <div><span className="cos-stat-icon"><CheckCircle2 size={19} aria-hidden="true" /></span><span><strong>{completed.length}</strong><small>Tasks completed</small></span></div>
      <div><span className="cos-stat-icon"><Clock3 size={19} aria-hidden="true" /></span><span><strong>{state.profile ? `${state.profile.hours}h` : "—"}</strong><small>Weekly time budget</small></span></div>
      <div><span className="cos-stat-icon"><Sparkles size={19} aria-hidden="true" /></span><span><strong>{streak}</strong><small>Active {streak === 1 ? "week" : "weeks"} in a row</small></span></div>
    </section>

    <div className="cos-dashboard-grid">
      <section className="cos-glass cos-next-action" aria-labelledby="cos-next-title">
        <div className="cos-card-top"><span className="cos-eyebrow"><Clock3 size={15} aria-hidden="true" />NEXT ACTION</span><span className="cos-status">{next ? `${next.minutes} min` : !state.profile ? "Setup" : nextNode ? "From your map" : "At your pace"}</span></div>
        <h2 id="cos-next-title">{next?.title || (!state.profile ? "Start with what matters to you." : !state.path ? "Choose a direction to explore." : nextNode?.title || "Your current plan is complete.")}</h2>
        <p>{next?.description || (!state.profile ? "Add your interests, strengths and available time to shape a plan that fits." : !state.path ? "Compare careers and choose a path to bring your map and tasks into focus." : nextNode?.description || "Review your progress, explore a project, or talk through your next idea with Nox.")}</p>
        <button type="button" className="cos-button cos-button-gold" onClick={next ? onWeek : !state.profile ? props.onFresh : !state.path ? onLibrary : nextNode ? onMap : nox}>{next ? "Open task" : !state.profile ? "Complete career setup" : !state.path ? "Explore careers" : nextNode ? "Open Career Map" : "Plan with Nox"}<ArrowRight size={17} aria-hidden="true" /></button>
      </section>

      <section className="cos-glass cos-map-highlight" aria-labelledby="cos-map-title">
        <div className="cos-card-top"><span className="cos-eyebrow"><Map size={15} aria-hidden="true" />CAREER MAP</span><button type="button" className="cos-icon-link" onClick={onMap} aria-label="Open Career Map"><ArrowRight size={19} /></button></div>
        <h2 id="cos-map-title">{state.path?.title || "Your direction, connected."}</h2>
        <p>{mapWork.length ? `${mapDone} of ${mapWork.length} map actions complete` : "Choose a career to create your personal roadmap."}</p>
        <div className="cos-map-visual" aria-hidden="true"><span className="cos-map-dot is-filled"><Compass size={18} /></span><i /><span className={`cos-map-dot${mapDone > 0 ? " is-filled" : ""}`}><BookOpen size={18} /></span><i /><span className={`cos-map-dot${project?.done ? " is-filled" : ""}`}><FolderGit2 size={18} /></span><i /><span className={`cos-map-dot${opportunity?.done ? " is-filled" : ""}`}><Radar size={18} /></span></div>
        <div className="cos-progress" role="progressbar" aria-label="Completed career map actions" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></div>
        <button type="button" className="cos-text-link" onClick={state.path ? onMap : onLibrary}>{state.path ? "See your full map" : "Find a direction"}<ArrowRight size={16} aria-hidden="true" /></button>
      </section>

      <section className="cos-glass cos-tasks-card" aria-labelledby="cos-tasks-title">
        <div className="cos-card-top"><h2 id="cos-tasks-title">Your tasks</h2><button type="button" className="cos-text-link" onClick={onWeek}>View all<ArrowRight size={15} aria-hidden="true" /></button></div>
        {pending.length ? <ul className="cos-task-preview">{pending.slice(0, 3).map((task) => <li key={task.id}><button type="button" onClick={onWeek}><span className="cos-task-circle" aria-hidden="true" /><span><strong>{task.title}</strong><small>{task.category ? `${task.category === "build" ? "Project" : task.category === "apply" ? "Opportunity" : task.category === "identity" ? "Identity" : "Learning"} · ` : ""}{task.minutes} min</small></span><ArrowRight size={15} aria-hidden="true" /></button></li>)}</ul> : <div className="cos-empty"><CheckCircle2 size={24} aria-hidden="true" /><p>{completed.length ? "You’ve finished the tasks in this plan." : "No tasks planned yet. Add a manageable action to your week."}</p><button type="button" className="cos-text-link" onClick={onWeek}>Open Tasks<ArrowRight size={16} aria-hidden="true" /></button></div>}
      </section>

      <section className="cos-glass cos-nox-card" aria-labelledby="cos-nox-title"><div className="cos-card-top"><span className="cos-eyebrow"><MessageSquare size={15} aria-hidden="true" />NOX</span><span className="cos-nox-orb" aria-hidden="true"><Sparkles size={21} /></span></div><h2 id="cos-nox-title">A thinking partner for your next move.</h2><p>{state.chat.length ? "Pick up your conversation, turn an idea into a task, or work through something that feels unclear." : "Bring a question, a rough idea, or a tricky decision. Work it through with Nox."}</p><button type="button" className="cos-button cos-button-quiet" onClick={nox}>{state.chat.length ? "Continue with Nox" : "Talk to Nox"}<ArrowRight size={17} aria-hidden="true" /></button></section>

      <section className="cos-glass cos-tool-card" aria-labelledby="cos-project-title"><span className="cos-eyebrow"><FolderGit2 size={15} aria-hidden="true" />PROJECTS</span><h2 id="cos-project-title">{project?.title || "Make something worth sharing."}</h2><p>{project ? project.description : "Find a practical brief, build at your pace, and save work for your portfolio."}</p>{project && <span className="cos-status">{project.done ? "Map project completed" : "Suggested on your map"}</span>}<button type="button" className="cos-text-link" onClick={() => go("build")}>Open Projects<ArrowRight size={16} aria-hidden="true" /></button></section>
      <section className="cos-glass cos-tool-card" aria-labelledby="cos-opportunity-title"><span className="cos-eyebrow"><Radar size={15} aria-hidden="true" />OPPORTUNITIES</span><h2 id="cos-opportunity-title">{opportunity?.title || "Find a place to put skills to work."}</h2><p>{opportunity ? opportunity.description : "Explore experiences that fit your direction. Verify real listings before saving or applying."}</p>{opportunity && <span className="cos-status">{opportunity.done ? "Map exploration completed" : "Suggested on your map"}</span>}<button type="button" className="cos-text-link" onClick={() => go("radar")}>Open Opportunities<ArrowRight size={16} aria-hidden="true" /></button></section>

      <section className="cos-glass cos-activity-card" aria-labelledby="cos-activity-title"><div className="cos-card-top"><h2 id="cos-activity-title">Recent activity</h2><CheckCircle2 size={19} aria-hidden="true" /></div><p className="cos-caption">Completed work in your current plan · not ordered by completion time</p>{recentWork.length || recentNodes.length ? <ul className="cos-activity-list">{recentWork.map((task) => <li key={task.id}><CheckCircle2 size={16} aria-hidden="true" /><span><strong>{task.title}</strong><small>Task completed · {task.minutes} min</small></span></li>)}{recentNodes.map((node) => <li key={node.id}><CheckCircle2 size={16} aria-hidden="true" /><span><strong>{node.title}</strong><small>Map action completed</small></span></li>)}</ul> : <p className="cos-empty-copy">No completed work yet. Your small wins will appear here as you check off tasks and map actions.</p>}</section>
      <section className="cos-glass cos-simulator-card" aria-labelledby="cos-sim-title"><Gamepad2 size={25} aria-hidden="true" /><h2 id="cos-sim-title">Try the work, not just the title.</h2><p>Explore workplace decisions in your Career Simulator, then use what you learn to choose your next action.</p><button type="button" className="cos-text-link" onClick={onSimulator}>Open Simulator<ArrowRight size={16} aria-hidden="true" /></button><button type="button" className="cos-text-link cos-muted-link" onClick={onLibrary}>Browse the Career Library<ArrowRight size={16} aria-hidden="true" /></button></section>
    </div>
  </div>;
}
