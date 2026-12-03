import {isTopDialog,lockDialogScroll} from "./components/dialog-stack";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Code2,
  Compass,
  Gamepad2,
  Heart,
  Lightbulb,
  Loader2,
  Map,
  Menu,
  MessageSquareHeart,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  WandSparkles,
  X,
} from "lucide-react";
import type {
  AIContext,
  CareerPath,
  CareerState,
  ChatMessage,
  MapNode,
  MiniProject,
  Profile,
  Task,
} from "../shared/types";
import {
  generateMap,
  generateMoreTasks,
  generatePaths,
  generateSample,
} from "../shared/generators";
import type { PortfolioProject } from "../shared/careers";
import {
  EMPTY_EXTRAS,
  EXTRAS_KEY,
  PALETTE,
  enrichMap,
  loadExtras,
  linkedNodeDone,
  streakFrom,
  weekKey,
} from "./experience";
import {
  emptyState,
  formatTime,
  loadState,
  playSound,
  readiness,
  requestAI,
  STORAGE_KEY,
} from "./lib";
import { requestAgent as requestLiveAgent } from "./live-api";
import CareerMap from "./components/CareerMap";
import Onboarding, { Modal, PathChoices } from "./components/Onboarding";
import WeekPlan from "./components/WeekPlan";
import Buddy from "./components/Buddy";
import AppMenu from "./components/AppMenu";
import DashboardHome from "./components/DashboardHome";
import FutureSelf from "./components/FutureSelf";
import { LeftSidebar } from "./components/LeftSidebar";
import { TaskReminderCenter } from "./components/TaskReminderCenter";
import { CareerSimulator } from "./components/CareerSimulator";
import {
  CareerLibrary,
  LearnUpskillPanel,
  BuildShowcasePanel,
  OpportunityRadar,
} from "./components/ExplorePanels";
import {
  ProfessionalIdentityStudio,
  InternshipJobTracker,
} from "./components/IdentityAndJobs";

import { AccountAvatar, AccountProfile, type AccountUser } from "./account/Account";
import { GuestWorkspaceSession, SyncIndicator } from "./account/WorkspaceSession";
import { renameWorkspaceStudent, workspaceStorage } from "./account/storage";
import JourneyPreferences, { JOURNEY_DEFAULTS, summarizeJourney, type JourneySettings } from './components/JourneyPreferences';
import CareerProfile from "./components/CareerProfile";
import { SetupFrame, exitDuration, useExit } from "./components/SetupFrame";

const viewCopy: Record<CareerState["view"], [string, string, string]> = {
  overview: ["WORKSPACE", "Career overview", ""],
  "career-profile": ["PERSONAL SETTINGS", "Career Profile", "Your preferences and career direction. Change what fits as your plans evolve."],
  "account-profile": ["ACCOUNT SETTINGS", "Profile", "Your sign-in details and the avatar you use across CareerOS."],
  map: ["WORKSPACE · ROADMAP", "Your career roadmap", "Follow a step to see what it takes, or head to Learn & Upskill to start practising."],
  week: ["WORKSPACE · MY TASKS", "This week’s plan", "See what fits your time, check off finished work, and set reminders for the rest."],
  buddy: ["WORKSPACE · ASSISTANT", "Nox", "Write, learn, or explore a career question with Nox."],
  library: ["WORKSPACE · MY CAREER", "Career library", "Explore 56 paths. Compare two side by side before changing your plan."],
  learn: ["WORKSPACE · LEARN", "Learn & upskill", "Pick a skill, try a 20-minute exercise, and save a note about what you learned."],
  build: ["WORKSPACE · BUILD", "Projects & portfolio", "Choose a small project to build. Add the finished work to your portfolio."],
  radar: ["WORKSPACE · EXPLORE", "Opportunity radar", "Explore types of opportunities, then verify a real listing before saving its deadline."],
  identity: ["WORKSPACE · IDENTITY", "Professional identity", "Turn your experience into a profile, a résumé outline, and an interview example."],
  jobs: ["WORKSPACE · APPLY", "Internships & jobs", "Track real openings from your shortlist through the interview. Applications stay in your hands."],
  simulator: ["CAREER LAB · SIMULATOR", "A day in the role", "Make three workplace decisions and use what you learn to choose your next task."],
};
function sampleState(): CareerState {
  const sample = generateSample();
  if (sample.tasks.length > 0) {
    sample.tasks[0] = { ...sample.tasks[0], done: true };
  }
  return {
    ...sample,
    nodes: enrichMap(sample.nodes, sample.profile!, sample.path!, true),
  };
}
function savedSetupChoice(): Profile | null {
  try {
    const draft = JSON.parse(workspaceStorage.getItem("careeros.setup.v1") || "null");
    return draft?.stage === "paths" && draft.profile?.name && draft.profile?.level ? draft.profile as Profile : null;
  } catch { return null; }
}
function initialState(): CareerState {
  const saved = loadState();
  return saved.profile && saved.path
    ? { ...saved, nodes: enrichMap(saved.nodes, saved.profile, saved.path) }
    : saved;
}
function snapshotKey(profile: Profile, path: CareerPath) {
  return `${profile.name.toLowerCase()}:${path.id}`;
}
function mergePlan(old: Task[], fresh: Task[], hours: number): Task[] {
  let room = hours * 60;
  const seen = new Set<string>();
  return [...old, ...fresh].flatMap((task) => {
    if (seen.has(task.title.toLowerCase()) || room < 15) return [];
    seen.add(task.title.toLowerCase());
    const minutes = Math.min(90, room, Math.max(15, task.minutes));
    room -= minutes;
    const link = fresh.find((item) => item.title === task.title)?.nodeId;
    return [{ ...task, minutes, ...(link ? { nodeId: link } : {}) }];
  });
}
function InspectorFrame({
  children,
  onClose,
  label,
}: {
  children: ReactNode;
  onClose: () => void;
  label: string;
}) {
  const {leaving,close} = useExit(onClose);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const releaseScroll=lockDialogScroll();
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    const key = (event: KeyboardEvent) => {
      if(!isTopDialog(ref.current))return;
      if (event.key === "Escape") close();
      if (event.key === "Tab") {
        const items = Array.from(
          ref.current?.querySelectorAll<HTMLElement>(
            "button:not(:disabled),input,textarea,a[href]",
          ) || [],
        ).filter(el=>el.getClientRects().length>0 && !el.closest("[inert],[hidden]"));
        if (event.shiftKey && document.activeElement === items[0]) {
          event.preventDefault();
          items.at(-1)?.focus();
        } else if (!event.shiftKey && document.activeElement === items.at(-1)) {
          event.preventDefault();
          items[0]?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      releaseScroll();
      if(previous?.isConnected && (!document.querySelector('[role="dialog"][aria-modal="true"]') || previous.closest('[role="dialog"]')))previous.focus({preventScroll:true});
    };
  }, [close]);
  return (
    <div
      className="inspector-backdrop" data-leaving={leaving || undefined}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section
        className="node-inspector"
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        <button
          className="modal-close icon-button"
          aria-label="Close node details"
          onClick={close}
        >
          <X />
        </button>
        {children}
      </section>
    </div>
  );
}

export default function App() {
  return <GuestWorkspaceSession><CareerWorkspace /></GuestWorkspaceSession>;
}
export function CareerWorkspace({user,onUpdateUser,onLogout,initialView}: {user?:AccountUser;onUpdateUser?:(user:AccountUser)=>void;onLogout?:()=>Promise<void>;initialView?:CareerState['view']}) {
  const [state, setState] = useState<CareerState>(()=>({...initialState(),view:(initialView === "account-profile" ? "career-profile" : initialView) || "overview"})),
    [extras, setExtras] = useState(loadExtras);
  const [onboarding, setOnboarding] = useState(false),
    [onboardingProfile, setOnboardingProfile] = useState<Profile | null>(null),
    [pendingProfile, setPendingProfile] = useState<Profile | null>(savedSetupChoice),
    [pathChoices, setPathChoices] = useState<CareerPath[] | null>(() => { const profile = savedSetupChoice(); return profile ? generatePaths(profile) : null; });
  const [journey,setJourney]=useState<{settings:JourneySettings;pending:boolean}>(()=>{try {const raw=JSON.parse(workspaceStorage.getItem('careeros.journey.v1')||'null');return {settings:{...JOURNEY_DEFAULTS,...raw?.settings},pending:raw?.pending===true};}catch{return {settings:{...JOURNEY_DEFAULTS},pending:false};}});
  const [journeyEdit,setJourneyEdit]=useState(false);
  const changeJourney=(settings:JourneySettings,pending:boolean)=>{const value={settings,pending}; setJourney(value);workspaceStorage.setItem('careeros.journey.v1',JSON.stringify(value));};
  const saveJourney=(settings:JourneySettings)=>{changeJourney(settings,false);setJourneyEdit(false);};
  const [editStep,setEditStep]=useState(0),[setupLibrary,setSetupLibrary]=useState(false),[viewLeaving,setViewLeaving]=useState(false);
  const viewTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const [selectedId, setSelectedId] = useState<string | null>(null),
    [project, setProject] = useState<MiniProject | null>(null),
    [resetOpen, setResetOpen] = useState(false),
    [menuOpen, setMenuOpen] = useState(false),
    [futureOpen, setFutureOpen] = useState(false),
    [sidebarOpen, setSidebarOpen] = useState(false),
    [reminderOpen, setReminderOpen] = useState(false),
    [reminderPopupTaskId, setReminderPopupTaskId] = useState<string | null>(null);
  const weekTabKeys=(event:React.KeyboardEvent<HTMLElement>)=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;event.preventDefault();const next=event.key==="Home"?"plan":event.key==="End"?"buddy":weekTab==="plan"?"buddy":"plan";setWeekTab(next);document.getElementById("mobile-tab-"+next)?.focus();};
  const [busy, setBusy] = useState(false),
    [chatBusy, setChatBusy] = useState(false),
    [projectBusy, setProjectBusy] = useState(false),
    [mapBusy, setMapBusy] = useState(false),
    [weekTab, setWeekTab] = useState<"plan" | "buddy">("plan");
  const [toast, setToast] = useState(""),
    [celebrate, setCelebrate] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
      undefined,
    ),
    celebrationTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
      undefined,
    );
  const generation = useRef(0),
    dirty = useRef(0),
    projectRequest = useRef(0),
    chatLock = useRef(false);
  const mainPanel = useRef<HTMLElement>(null);
  const lastView = useRef(state.view);
  useEffect(() => {
    document.title = `${viewCopy[state.view][1]} · CareerOS`;
    if (lastView.current === state.view) return;
    lastView.current = state.view;
    mainPanel.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [state.view]);
  const stateRef = useRef(state);
  stateRef.current = state;
  const sample = useMemo(sampleState, []),
    active = !!(state.profile && state.path),
    score = readiness(state),
    streak = streakFrom(extras.activeWeeks),
    selected = state.nodes.find((node) => node.id === selectedId);
  const pendingTasks = useMemo(
    () => state.tasks.filter((task) => !task.done),
    [state.tasks],
  );
  const reminderPopupTask =
    pendingTasks.find((task) => task.id === reminderPopupTaskId) ?? null;
  const notice = useCallback((message: string) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 5500);
  }, []);
  useEffect(() => {
    {
      try {
        workspaceStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        workspaceStorage.setItem(EXTRAS_KEY, JSON.stringify(extras));
      } catch {
        notice(
          "Your changes could not be saved. Keep this tab open and check the save status.",
        );
      }
    }
  }, [state, extras, notice]);
  useEffect(() => {
    document.documentElement.dataset.reducedMotion = String(
      extras.reducedMotion,
    );
  }, [extras.reducedMotion]);
  const fireTaskReminder = useCallback(
    (manual = false) => {
      const unfinished = stateRef.current.tasks.filter((t) => !t.done);
      if (!unfinished.length) {
        if (manual) notice("All your tasks are completed — great work!");
        return;
      }
      const nextTask = unfinished[0];
      setReminderPopupTaskId(nextTask.id);
      playSound(stateRef.current.sound, "pop");
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        window.Notification.permission === "granted"
      ) {
        try {
          new window.Notification("CareerOS Task Reminder", {
            body: `${unfinished.length} unfinished task${unfinished.length > 1 ? "s" : ""}. Up next: ${nextTask.title} (${nextTask.minutes} min).`,
          });
        } catch {
          // In-app reminder popup already visible.
        }
      }
    },
    [notice],
  );
  useEffect(() => {
    if (!active || !extras.remindersEnabled || pendingTasks.length === 0) return;
    const intervalMs = Math.max(1, extras.reminderIntervalMin) * 60 * 1000;
    const id = setInterval(() => {
      fireTaskReminder(false);
    }, intervalMs);
    return () => clearInterval(id);
  }, [
    active,
    extras.remindersEnabled,
    extras.reminderIntervalMin,
    pendingTasks.length,
    fireTaskReminder,
  ]);
  const suggestMoreCareerTasks = () => {
    if (!state.profile || !state.path) {
      openProfile();
      return;
    }
    const more = generateMoreTasks(state.profile, state.path, state.tasks);
    if (!more.length) {
      notice(
        "Your weekly hours are nicely full! Complete or adjust a task first to add more.",
      );
      return;
    }
    addTasks(more);
    notice(
      `Added ${more.length} more tailored ${state.path.title} tasks to My Tasks!`,
    );
  };
  useEffect(
    () => () => {
      clearTimeout(toastTimer.current);
      clearTimeout(celebrationTimer.current);
      clearTimeout(viewTimer.current);
      generation.current++;
    },
    [],
  );
  const sound = useCallback(
    (kind: "pop" | "done" | "celebrate" = "pop") =>
      playSound(state.sound, kind),
    [state.sound],
  );
  const markActiveWeek = () =>
    setExtras((current) => ({
      ...current,
      activeWeeks: Array.from(
        new Set([...current.activeWeeks, weekKey()]),
      ).slice(-104),
    }));
  const closeMenu = useCallback(() => setMenuOpen(false), []),
    closeFuture = useCallback(() => setFutureOpen(false), []),
    closeReset = useCallback(() => setResetOpen(false), []),
    closePaths = useCallback(() => {setPathChoices(null);setPendingProfile(null);}, []);
  const closeOnboarding = useCallback(() => {
    if (!busy) setOnboarding(false);
  }, [busy]);
  const closeInspector = useCallback(() => {
    setSelectedId(null);
    setProject(null);
    projectRequest.current++;
    setProjectBusy(false);
  }, []);
  const context = (extra: Partial<AIContext> = {}): AIContext => ({
    profile: state.profile || sample.profile!,
    path: state.path || sample.path,
    nodes: state.nodes,
    tasks: state.tasks,
    // Buddy supplies its own history. Do not forward personal writing to other AI tools.
    history: [],
    savedIdeas: extras.savedIdeas.slice(-20),
    lastViewedNode:
      state.nodes.find((node) => node.id === extras.lastViewedNode) || null,
    streak,
    ...extra,
  });
  const invalidate = () => {
    generation.current++;
    dirty.current++;
    projectRequest.current++;
    chatLock.current = false;
    setBusy(false);
    setMapBusy(false);
    setChatBusy(false);
    setProjectBusy(false);
    setSelectedId(null);
    setProject(null);
  };
  const navigate = (view: CareerState['view']) => {
    if (!user && view === 'account-profile') view = 'career-profile';
    setMenuOpen(false); setSidebarOpen(false); closeInspector();
    clearTimeout(viewTimer.current);
    const finish=()=>{setViewLeaving(false);setState(current=>({...current,view}));if(view==='week')setWeekTab('plan');};
    const duration = exitDuration(); if (view===state.view || !duration) {finish();return;}
    setViewLeaving(true); viewTimer.current=setTimeout(finish,duration);
  };
  const openProfile = (step=0) => {setMenuOpen(false);setEditStep(step);setOnboardingProfile(state.profile);setOnboarding(true);};
  const choosePaths = () => {
    setMenuOpen(false);
    if (!state.profile) {
      openProfile();
      return;
    }
    setPendingProfile(state.profile);
    setPathChoices(generatePaths(state.profile));
  };
  const submitProfile = async (profile: Profile) => {
    if (busy) return;
    if (active && state.profile) {
      dirty.current++;generation.current++;setBusy(false);setMapBusy(false);chatLock.current=false;setChatBusy(false);setPendingProfile(null);setPathChoices(null);
      renameWorkspaceStudent(state.profile.name,profile.name);
      if(state.profile.name.toLowerCase()!==profile.name.toLowerCase()) {
        const prefix=state.profile.name.toLowerCase()+':';
        setExtras(current=>({...current,pathSnapshots:Object.fromEntries(Object.entries(current.pathSnapshots).map(([k,v])=>[k.startsWith(prefix)?profile.name.toLowerCase()+':'+k.slice(prefix.length):k,v]))}));
      }
      setState(current=>({...current, profile, view:'career-profile',nodes:current.nodes.map(n=>n.kind==='student'?{...n,title:profile.name}:n)}));setOnboarding(false);notice('Career Profile updated. Your map, tasks and conversations are unchanged.');return;
    }
    const ticket = ++generation.current;
    setBusy(true);
    workspaceStorage.setItem("careeros.setup.v1", JSON.stringify({stage:"paths", step:4, profile}));
    setPendingProfile(profile);
    setPathChoices(generatePaths(profile));
    setOnboarding(false);
    const result = await requestAI<{ paths: CareerPath[] }>(
      "paths",
      context({ profile }),
    );
    if (ticket !== generation.current) return;
    if (result.source === "gemini") setPathChoices(current=>current ? result.data.paths : null);
    setBusy(false);
    if (result.notice) notice(result.notice);
  };
  const pickPath = (path: CareerPath) => {
    const profile = (active?state.profile:pendingProfile) || state.profile || sample.profile!,
      sameStudent =
        state.profile?.name.toLowerCase() === profile.name.toLowerCase();
    const snapshot = state.path?.id===path.id && sameStudent ? {nodes:state.nodes,tasks:state.tasks} : extras.pathSnapshots[snapshotKey(profile, path)],
      data = generateMap(profile, path),
      ticket = ++generation.current;
    dirty.current++;
    const before = dirty.current;
    if (state.profile && state.path)
      setExtras((current) => ({
        ...current,
        pathSnapshots: {
          ...current.pathSnapshots,
          [snapshotKey(state.profile!, state.path!)]: {
            nodes: state.nodes,
            tasks: state.tasks,
          },
        },
      }));
    const oldTasks = sameStudent
      ? state.tasks.map((task) =>
          state.path?.id === path.id ? task : { ...task, nodeId: undefined },
        )
      : [];
    const fresh = (snapshot?.tasks || data.tasks).map((task) => ({
      ...task,
      id: task.id.startsWith(`${path.id}-`) ? task.id : `${path.id}-${task.id}`,
    }));
    const nodes =
      snapshot?.nodes ||
      enrichMap(data.nodes, profile, path, true).map((node) => ({
        ...node,
        done:
          node.done ||
          (sameStudent &&
            state.nodes.some((old) => old.done && old.title === node.title)),
      }));
    const tasks = snapshot ? snapshot.tasks : mergePlan(oldTasks, fresh, profile.hours);
    sound();
    chatLock.current = false;
    setChatBusy(false);
    setProjectBusy(false);
    setSelectedId(null);
    setProject(null);
    projectRequest.current++;
    setBusy(false);
    setMapBusy(!snapshot);
    setState((current) => ({
      ...current,
      profile,
      path,
      nodes,
      tasks,
      view: active ? "career-profile" : "overview",
      chat: sameStudent ? current.chat : [],
    }));
    if (!active) changeJourney({...JOURNEY_DEFAULTS},true);
    workspaceStorage.removeItem("careeros.setup.v1");
    setPendingProfile(null);
    setSetupLibrary(false);
    setPathChoices(null);
    if (snapshot) {
      notice(
        "Your saved map is back, with your progress and positions intact.",
      );
      return;
    }
    notice(
      `${path.title} selected! We added ${tasks.length} tailored starter tasks to My Tasks.`,
    );
    void requestAI<{ nodes: MapNode[]; tasks: Task[] }>(
      "map",
      context({ profile, path, nodes, tasks }),
    ).then((result) => {
      if (ticket !== generation.current) return;
      if (result.source === "gemini" && dirty.current === before)
        setState((current) => ({
          ...current,
          nodes: enrichMap(result.data.nodes, profile, path, true).map(
            (node) => ({
              ...node,
              done:
                node.done ||
                nodes.some((old) => old.done && old.title === node.title),
            }),
          ),
          tasks: mergePlan(
            oldTasks,
            result.data.tasks.map((task) => ({
              ...task,
              id: task.id.startsWith(`${path.id}-`)
                ? task.id
                : `${path.id}-${task.id}`,
            })),
            profile.hours,
          ),
        }));
      setMapBusy(false);
      if (result.notice) notice(result.notice);
    });
  };
  const selectNode = (node: MapNode) => {
    projectRequest.current++;
    setProjectBusy(false);
    setProject(null);
    setSelectedId(node.id);
    setExtras((current) => ({ ...current, lastViewedNode: node.id }));
    sound();
  };
  const moveNode = (id: string, x: number, y: number) => {
    dirty.current++;
    setState((current) => ({
      ...current,
      nodes: current.nodes.map((node) =>
        node.id === id ? { ...node, x, y } : node,
      ),
    }));
  };
  const saveProject = (incoming: PortfolioProject) => {
    setExtras((current) => ({
      ...current,
      portfolio: [
        ...current.portfolio.filter((project) => project.id !== incoming.id),
        incoming,
      ],
    }));
    notice(
      incoming.finished
        ? "Your finished project is on your shelf. Nice work."
        : "Project saved. Build it at your pace.",
    );
  };
  const recordProjectNode = (node: MapNode) => {
    if (node.kind !== "project" || !state.profile || !state.path) return;
    saveProject({
      id: `map-${state.path.id}-${node.id}`,
      title: node.title,
      description: node.description,
      readme: `# ${node.title}\n\n${node.description}\n\n## My process\nAdd your actual steps, screenshots, and reflections before sharing.\n\n## Skills\n${state.path.tags.map((tag) => `- ${tag}`).join("\n")}`,
      skills: state.path.tags,
      createdAt: new Date().toISOString(),
      finished: true,
    });
  };
  const celebration = () => {
    sound("celebrate");
    setCelebrate(true);
    clearTimeout(celebrationTimer.current);
    celebrationTimer.current = setTimeout(() => setCelebrate(false), 3500);
    notice("Your whole week is complete. Small steps, big win!");
  };
  const completeNode = (id: string) => {
    const node = state.nodes.find((item) => item.id === id);
    if (!node || node.done) return;
    dirty.current++;
    markActiveWeek();
    recordProjectNode(node);
    setState((current) => ({
      ...current,
      nodes: current.nodes.map((item) =>
        item.id === id ? { ...item, done: true, color: "emerald" } : item,
      ),
      tasks: current.tasks.map((task) =>
        task.nodeId === id ? { ...task, done: true } : task,
      ),
    }));
    if (
      state.tasks.some((task) => !task.done && task.nodeId === id) &&
      state.tasks.every((task) => task.done || task.nodeId === id)
    )
      celebration();
    else {
      sound("done");
      notice("One step closer. Your map progress just went up!");
    }
  };
  const toggleTask = (id: string) => {
    const task = state.tasks.find((item) => item.id === id);
    if (!task) return;
    const done = !task.done;
    dirty.current++;
    if (done) {
      markActiveWeek();
      const node = state.nodes.find((item) => item.id === task.nodeId);
      if (node) recordProjectNode(node);
    }
    setState((current) => ({
      ...current,
      tasks: current.tasks.map((item) =>
        item.id === id ? { ...item, done } : item,
      ),
      nodes: current.nodes.map((node) =>
        node.id === task.nodeId
          ? {
              ...node,
              done: linkedNodeDone(current.tasks, id, done),
              color: linkedNodeDone(current.tasks, id, done)
                ? "emerald"
                : node.kind === "project"
                  ? "violet"
                  : node.kind === "identity"
                    ? "pink"
                    : node.kind === "opportunity"
                      ? "cyan"
                      : node.kind === "milestone"
                        ? "sky"
                        : node.kind === "path"
                          ? "coral"
                          : "lime",
            }
          : node,
      ),
    }));
    if (done && state.tasks.every((item) => item.id === id || item.done))
      celebration();
    else {
      sound(done ? "done" : "pop");
      if (done)
        notice(
          "Nice work. One small step counts. Take a pause if you need one.",
        );
    }
  };
  const addTasks = (incoming: Task[]) => {
    const current = stateRef.current;
    if (!current.profile) return false;
    let room =
      current.profile.hours * 60 -
      current.tasks.reduce((sum, item) => sum + item.minutes, 0);
    const additions: Task[] = [];
    for (const task of incoming) {
      if (
        room < 15 ||
        current.tasks.some(
          (item) => item.id === task.id || item.title === task.title,
        ) ||
        additions.some((item) => item.title === task.title)
      )
        continue;
      const minutes = Math.min(90, room, Math.max(15, task.minutes));
      room -= minutes;
      additions.push({ ...task, minutes, done: false });
    }
    if (!additions.length) {
      notice(
        room < 15
          ? "Your week is full. Remove or shorten a task before adding another."
          : "That step is already in your week.",
      );
      return false;
    }
    dirty.current++;
    const next = { ...current, tasks: [...current.tasks, ...additions] };
    stateRef.current = next;
    setState(next);
    sound();
    notice(
      `${additions.length} ${additions.length === 1 ? "small step" : "small steps"} added. Keep your week doable.`,
    );
    return true;
  };
  const editTask = (task: Task) => {
    dirty.current++;
    setState((current) => ({
      ...current,
      tasks: current.tasks.map((item) => (item.id === task.id ? task : item)),
    }));
  };
  const taskForNode = (node: MapNode): Task => ({
    id: `node-task-${state.path?.id}-${node.id}`,
    title:
      node.kind === "project"
        ? `Build ${node.title}`
        : node.kind === "opportunity"
          ? `Explore ${node.title}`
          : `Practice ${node.title}`,
    description: node.description,
    minutes: Math.min(90, Math.max(15, node.minutes || 30)),
    color:
      node.kind === "identity"
        ? "pink"
        : node.kind === "project"
          ? "violet"
          : node.kind === "opportunity"
            ? "cyan"
            : "lime",
    category:
      node.kind === "identity"
        ? "identity"
        : node.kind === "project"
          ? "build"
          : node.kind === "opportunity"
            ? "apply"
            : "learn",
    done: false,
    nodeId: node.id,
  });
  const createProject = async () => {
    if (!selected || projectBusy) return;
    setProjectBusy(true);
    const ticket = generation.current,
      request = ++projectRequest.current;
    const result = await requestAI<MiniProject>(
      "project",
      context({ node: selected }),
    );
    if (ticket === generation.current && request === projectRequest.current) {
      setProject(result.data);
      setProjectBusy(false);
      if (result.notice) notice(result.notice);
    }
  };
  const sendMessage = async (message: string, regenerate = false) => {
    if (chatLock.current || !active) return;
    chatLock.current = true;
    setChatBusy(true);
    const ticket = generation.current;
    const history = regenerate
      ? state.chat.slice(
          0,
          state.chat.at(-1)?.role === "assistant" ? -1 : undefined,
        )
      : state.chat;
    setState((current) => ({
      ...current,
      chat: regenerate
        ? history
        : [
            ...current.chat,
            { id: `user-${Date.now()}`, role: "user", text: message },
          ],
    }));
    const result = await requestAI<{ text: string; tasks: Task[]; truncated?: boolean }>(
      "chat",
      context({
        message,
        history: regenerate && history.at(-1)?.role === "user" ? history.slice(0, -1) : history,
      }),
    );
    if (ticket !== generation.current) return;
    setState((current) => ({
      ...current,
      chat: [
        ...current.chat,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          text: result.data.truncated
            ? `${result.data.text}\n\n*Reply reached its length limit. Send “continue” to pick up here.*`
            : result.data.text,
          tasks: result.data.tasks,
          source: result.source,
        } as ChatMessage,
      ].slice(-80),
    }));
    chatLock.current = false;
    setChatBusy(false);
    if (result.notice) notice(result.notice);
  };
  const saveIdea = (text: string) => {
    setExtras((current) => ({
      ...current,
      savedIdeas: current.savedIdeas.includes(text)
        ? current.savedIdeas
        : [...current.savedIdeas, text].slice(-50),
    }));
    notice("Idea saved. You’ll find it in Menu.");
  };
  const addMapIdea = (task: Task) => {
    if (state.nodes.some((node) => node.description === task.description)) {
      notice("That idea is already on your map.");
      return;
    }
    dirty.current++;
    const count = state.nodes.filter((node) =>
      node.id.startsWith("buddy-node"),
    ).length;
    setState((current) => ({
      ...current,
      nodes: [
        ...current.nodes,
        {
          id: `buddy-node-${Date.now()}`,
          title: task.title.slice(0, 70),
          description: task.description.slice(0, 500),
          why: "You chose to add this suggestion from Nox. It is an optional step, not a requirement.",
          kind: task.category === "build" ? "project" : "skill",
          color: task.category === "build" ? "violet" : "lime",
          x: 110 + (count % 4) * 245,
          y: 710,
          minutes: Math.min(90, Math.max(15, task.minutes)),
          done: false,
          parent:
            current.nodes.find((node) => node.kind === "student")?.id || null,
        },
      ],
    }));
    notice(
      "You added an optional idea to Full View. Drag it to make it yours.",
    );
  };
  const openFuture = () => {
    setMenuOpen(false);
    closeInspector();
    if (!active) return;
    setFutureOpen(true);
  };
  const toggleSound = () => {
    const enabled = !state.sound;
    setState((current) => ({ ...current, sound: enabled }));
    playSound(enabled);
  };
  const reset = () => {
    invalidate();
    workspaceStorage.clear();setJourney({settings:{...JOURNEY_DEFAULTS},pending:false});setJourneyEdit(false);
    setPendingProfile(null);setPathChoices(null);setSetupLibrary(false);setOnboarding(false);
    setState({ ...emptyState, sound: state.sound });
    setExtras({ ...EMPTY_EXTRAS, reducedMotion: extras.reducedMotion });
    setResetOpen(false);
    setFutureOpen(false);
    setMenuOpen(false);
    notice("A clean slate. Your next chapter starts whenever you’re ready.");
  };
  const requestAgent = async (
    action: "interview" | "opportunities",
    message = "",
  ) => {
    return requestLiveAgent(action, context({ message }));
  };
  const explainCareer = async (option: CareerPath) => {
    const result = await requestAI<{ text: string }>(
      "chat",
      context({
        message: `Explain why exploring ${option.title} could fit my interests, subjects, strengths, and weekly time. This is a Career Library option, not my chosen path. Its first skills are ${option.tags.join(", ")}. Give one concrete first try and a trade-off; don't assume I have done this career's skills.`,
      }),
    );
    if (result.source === "gemini") return result.data.text;
    const p = stateRef.current.profile;
    return `${p?.name || "You"}, treat ${option.title} as an experiment, not a final decision. With ${p?.hours || 4} weekly hours, try a 20-minute introduction to ${option.tags[0] || "one foundation skill"} and note what you enjoyed or found tiring. ${option.tradeoff} Discuss course prerequisites with a teacher or the official institution.`;
  };
  const futureMemory = useMemo(
    () => context(),
    [
      state.profile,
      state.path,
      state.nodes,
      state.tasks,
      state.chat,
      extras.savedIdeas,
      extras.lastViewedNode,
      streak,
    ],
  );
  const buddy = (
    <Buddy
      compact={state.view === "week"}
      messages={state.chat}
      busy={chatBusy}
      onSend={sendMessage}
      onAdd={addTasks}
      tasks={state.tasks}
      name={state.profile?.name || (user?.username || "")}
      onRegenerate={() => {
        const message = state.chat
          .filter((item) => item.role === "user")
          .at(-1);
        if (message) void sendMessage(message.text, true);
      }}
      onClear={() => {
        if (!chatLock.current) setState((current) => ({ ...current, chat: [] }));
      }}
      onSaveIdea={saveIdea}
      onAddMap={addMapIdea}
      onFuture={openFuture}
      savedIdeas={extras.savedIdeas}
    />
  );
  const [eyebrow, title, hint] = viewCopy[state.view];
  if (!active) return <SetupFrame choosing={Boolean(pathChoices || setupLibrary)}>
    {setupLibrary && pendingProfile ? <><button className="ghost-button setup-back" onClick={()=>{setSetupLibrary(false);setPathChoices(generatePaths(pendingProfile));}}>← Back to matches</button><CareerLibrary profile={pendingProfile} currentPath={null} onPick={pickPath}/></> : pathChoices && pendingProfile ? <><button className="ghost-button setup-back" onClick={()=>{generation.current++;setBusy(false);setPathChoices(null);}}>← Edit my answers</button><PathChoices paths={pathChoices} profile={pendingProfile} onPick={pickPath} onClose={closePaths} busy={false} onExploreMore={()=>{setSetupLibrary(true);setPathChoices(null);}}/></> : <Onboarding accountName={(user?.username || "")} initialProfile={pendingProfile} onClose={()=>{}} onSubmit={submitProfile} busy={busy}/>}
    <SyncIndicator/>
  </SetupFrame>;
  if(journey.pending) return <SetupFrame choosing={false} personalizing><JourneyPreferences state={state} initial={journey.settings} onSave={saveJourney}/><SyncIndicator/></SetupFrame>;
  const focusSummary=summarizeJourney(journey.settings);
  const focusView:CareerState['view']=journey.settings.focus==='skills'?'learn':journey.settings.focus==='career-ready'?'identity':'map';
  const prefByView:Partial<Record<CareerState['view'],[keyof JourneySettings,string]>>={learn:['learningFormat','Learning format'],build:['projectAim','Project focus'],radar:['opportunityType','Opportunity focus'],identity:['identityPriority','Your priority'],jobs:['identityPriority','Your priority']};
  const pref=prefByView[state.view];
  return (
    <div className="app-shell has-left-sidebar">
      <a href="#workspace-content" className="workspace-skip">Skip to workspace</a>
      <LeftSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        view={state.view}
        state={state}
        pendingTasksCount={pendingTasks.length}
        streak={streak}
        readiness={score}
        onNavigate={navigate}
        onCareerProfile={()=>navigate("career-profile")}
        onAccountProfile={user ? ()=>navigate("account-profile") : undefined}
        onDiscover={choosePaths}
        onOpenFuture={openFuture}
        onOpenReminders={() => setReminderOpen(true)}
        onEditProfile={() => openProfile()}
        onToggleSound={toggleSound}
        onReset={() => setResetOpen(true)}
      />
      <div className="app-workspace">
      <header className="topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="icon-button sidebar-open-mobile"
            aria-label="Open navigation sidebar"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu />
          </button>
          <a
            href="#"
            className="brand topbar-brand-mobile"
            aria-label="CareerOS home"
            onClick={(event) => {
              event.preventDefault();
              navigate("overview");
            }}
          >
            <img src="/logo.svg" alt="" />
            Career<span>OS</span>
          </a>
        </div>
        <div className="workspace-location"><span>Workspace</span><ChevronRight size={14}/><strong>{state.view==='overview'?'Overview':title}</strong></div>
        <div className="topbar-right">
          {user && <button className="account-shortcut" type="button" aria-label="Open account Profile" onClick={()=>navigate('account-profile')}><AccountAvatar avatar={user.avatar} size={24}/><span>{user.username}</span></button>}
          <button
            type="button"
            className={`icon-button reminder-bell-btn${
              pendingTasks.length > 0 ? " has-pending" : ""
            }`}
            aria-label={`Task reminders (${pendingTasks.length} unfinished)`}
            title="Task reminder notifications"
            onClick={() => setReminderOpen(true)}
          >
            <Bell size={18} />
            {pendingTasks.length > 0 && (
              <span className="bell-count">{pendingTasks.length}</span>
            )}
          </button>
          <div
            className="progress-ring"
            role="progressbar"
            aria-label="Career plan progress, not hiring readiness"
            aria-valuenow={score}
            aria-valuemin={0}
            aria-valuemax={100}
            style={{
              background: `conic-gradient(${PALETTE.emerald} ${score}%,#414040 0)`,
            }}
          >
            <span>{score}%</span>
          </div>
          <button
            className="icon-button sound-button"
            onClick={toggleSound}
            aria-label={state.sound ? "Mute sound" : "Turn sound on"}
            aria-pressed={state.sound}
          >
            {state.sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button
            className="icon-button"
            aria-label="Open menu and settings"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <Menu />
          </button>
        </div>
      </header>
      <main id="workspace-content" ref={mainPanel} tabIndex={-1} aria-label={viewCopy[state.view][1]} data-view={state.view} className={`main-content${viewLeaving?" workspace-view-leaving":""}`} key={state.view}>
        {state.view === "overview" ? (
          <>
          <DashboardHome
            state={state}
            onFresh={()=>openProfile()} onStage={v=>v==="discover"?choosePaths():navigate(v)}
            onNavigate={navigate} onCareerProfile={()=>navigate('career-profile')} onNox={()=>navigate('buddy')}
            onMap={()=>navigate('map')} onWeek={()=>navigate('week')} onLibrary={()=>navigate('library')} onSimulator={()=>navigate('simulator')}
            streak={streak}
          />
          <section className="journey-summary-bar" aria-label="Your workspace focus"><div><span className="eyebrow">YOUR FOCUS</span><h2>{focusSummary.title}</h2><p>{state.path?.title} · {focusSummary.items.find(i=>i.field==='projectAim')?.label}</p></div><button type="button" className="secondary-button" onClick={()=>navigate(focusView)}>Open {viewCopy[focusView][1]} <ArrowRight size={16}/></button></section></>
        ) : (
          <>
            {state.view !== "buddy" && (
              <div className="view-heading">
                <span className="eyebrow">{eyebrow}</span>
                <h1>{title}</h1>
                <p>{hint}</p>
              </div>
            )}
            {state.view==='career-profile' && <><CareerProfile state={state} onEdit={openProfile} onChangePath={choosePaths} onLibrary={()=>navigate('library')}/><section className="journey-summary-bar"><div><span className="eyebrow">WORKSPACE PREFERENCES</span><h2>Career stages</h2><p>Change the focus, map, learning, projects, opportunities, and identity settings you chose during setup.</p></div><button className="secondary-button" type="button" onClick={()=>setJourneyEdit(true)}>Edit career stages <ArrowRight size={16}/></button></section></>}
            {pref && <aside className="journey-pref-note"><span>{pref[1]}: <strong>{focusSummary.items.find(item=>item.field===pref[0])?.label}</strong></span><button type="button" className="text-button" onClick={()=>navigate('career-profile')}>Career Profile</button></aside>}
            {state.view==='account-profile' && user && onUpdateUser && onLogout && <AccountProfile user={user} onUpdate={onUpdateUser} onLogout={onLogout}/>}
            {mapBusy && (
              <div className="inline-loading" role="status">
                <Loader2 size={18} className="spin" />
                Your map is ready. Checking for tailored suggestions…
              </div>
            )}
            {state.view === "library" && (
              <CareerLibrary
                profile={active?state.profile:pendingProfile}
                currentPath={state.path}
                onPick={pickPath}
              />
            )}
            {active && state.view === "map" && (
              <>
                {journey.settings.mapView==='milestones' && <div className="journey-pref-note"><strong>Your milestone view</strong><span>{state.nodes.find(n=>n.kind==='milestone'&&!n.done)?.title||'Review your roadmap below'}</span><a href="#career-milestones">See timeline</a></div>}
                <CareerMap
                  nodes={state.nodes}
                  initialMode={journey.settings.mapView==="steps"?"list":"simple"}
                  onSelect={selectNode}
                  onMove={moveNode}
                  onInteract={() => sound()}
                  expanded
                  onFuture={openFuture}
                  onNextStage={() => navigate("learn")}
                  nextStageLabel="Open Learn & Upskill"
                />
                <div id="career-milestones" className="roadmap-strip" aria-label="Possible roadmap">
                  <span>
                    <b>This month</b>Try one skill
                  </span>
                  <ArrowRight size={20} />
                  <span>
                    <b>3 months</b>Finish a small project
                  </span>
                  <ArrowRight size={20} />
                  <span>
                    <b>1 year</b>
                    {/class/i.test(state.profile!.level)
                      ? "Explore a study route"
                      : "Build evidence & seek feedback"}
                  </span>
                  <ArrowRight size={20} />
                  <span>
                    <b>Career goal</b>
                    {state.path!.title}
                  </span>
                </div>
                <details className="plan-b">
                  <summary>
                    Plan B routes · your first choice isn’t forever
                  </summary>
                  <p>
                    Try a related direction, a diploma or degree route where
                    eligible, or a project-first exploration while you decide.
                    Requirements vary by institution; check prerequisites with a
                    teacher and official sources.
                  </p>
                  <button
                    className="secondary-button"
                    onClick={() => navigate("library")}
                  >
                    Compare another path
                    <ArrowRight size={18} />
                  </button>
                </details>
                <div className="map-next-links">
                  <button
                    className="primary-button"
                    onClick={() => navigate("learn")}
                  >
                    Open Learn & Upskill
                    <ArrowRight size={18} />
                  </button>
                  <button
                    className="secondary-button"
                    onClick={() => navigate("week")}
                  >
                    Go to My Tasks ({pendingTasks.length} waiting)
                    <ArrowRight size={18} />
                  </button>
                  <button
                    className="ghost-button"
                    onClick={() => navigate("simulator")}
                  >
                    <Gamepad2 size={17} /> Test-Drive Day-in-the-Life Sim
                    <ArrowRight size={18} />
                  </button>
                </div>
                <p className="screen-hint">
                  Hint: tap a node for its what, why, and next step. Full View
                  shows every branch.
                </p>
              </>
            )}
            {active && state.view === "week" && (
              <>
                <div className="week-mobile-tabs" role="tablist" aria-label="Weekly workspace" onKeyDown={weekTabKeys}>
                  <button
                    role="tab" id="mobile-tab-plan" aria-controls="mobile-panel-plan" tabIndex={weekTab==="plan"?0:-1}
                    aria-selected={weekTab === "plan"}
                    onClick={() => setWeekTab("plan")}
                  >
                    My week
                  </button>
                  <button
                    role="tab" id="mobile-tab-buddy" aria-controls="mobile-panel-buddy" tabIndex={weekTab==="buddy"?0:-1}
                    aria-selected={weekTab === "buddy"}
                    onClick={() => setWeekTab("buddy")}
                  >
                    Nox
                  </button>
                </div>
                <div className="week-buddy-layout">
                  <div
                    id="mobile-panel-plan" role="tabpanel" aria-label="Weekly plan" className={`week-pane ${weekTab === "plan" ? "active" : ""}`}
                  >
                    <WeekPlan
                      tasks={state.tasks}
                      hours={state.profile!.hours}
                      onToggle={toggleTask}
                      onAdd={(task) => addTasks([task])}
                      onRemove={(id) => {
                        dirty.current++;
                        setState((current) => ({
                          ...current,
                          tasks: current.tasks.filter((task) => task.id !== id),
                        }));
                      }}
                      onEdit={editTask}
                      onReorder={(tasks) => {
                        dirty.current++;
                        setState((current) => ({ ...current, tasks }));
                      }}
                      streak={streak}
                      activeWeek={extras.activeWeeks.includes(weekKey())}
                      onToggleStreak={markActiveWeek}
                      onSuggestMore={suggestMoreCareerTasks}
                      onOpenReminders={() => setReminderOpen(true)}
                      full
                    />
                  </div>
                  <div
                    id="mobile-panel-buddy" role="tabpanel" aria-label="Nox chat" className={`buddy-pane ${weekTab === "buddy" ? "active" : ""}`}
                  >
                    {buddy}
                  </div>
                </div>
                <p className="screen-hint">
                  Hint: complete one small task, or tell Nox what feels hard.
                  Both count as moving forward.
                </p>
              </>
            )}
            {active && state.view === "buddy" && buddy}
            {active && state.view === "learn" && (
              <LearnUpskillPanel
                profile={state.profile!}
                path={state.path!}
                nodes={state.nodes}
                onAddTask={(task) => addTasks([task])}
              />
            )}
            {active && state.view === "build" && (
              <BuildShowcasePanel
                profile={state.profile!}
                path={state.path!}
                projects={extras.portfolio}
                onSaveProject={saveProject}
                onAddTask={(task) => addTasks([task])}
              />
            )}
            {active && state.view === "radar" && (
              <OpportunityRadar
                profile={state.profile!}
                path={state.path!}
                onAddTask={(task) => addTasks([task])}
                onSuggestTypes={() => requestAgent("opportunities")}
              />
            )}
            {active && state.view === "identity" && (
              <ProfessionalIdentityStudio
                profile={state.profile!}
                path={state.path!}
                finishedProjects={Array.from(
                  new Set([
                    ...extras.portfolio
                      .filter((project) => project.finished)
                      .map((project) => project.title),
                    ...state.nodes
                      .filter((node) => node.done && node.kind === "project")
                      .map((node) => node.title),
                  ]),
                )}
                onInterview={async (question, answer) =>
                    requestAgent(
                      "interview",
                      `Question: ${question}\nStudent answer: ${answer}`,
                    )
                }
              />
            )}
            {active && state.view === "jobs" && (
              <InternshipJobTracker
                profile={state.profile!}
                path={state.path!}
                nodes={state.nodes}
                readiness={score}
              />
            )}
            {state.view === "simulator" && (
              <CareerSimulator
                profile={state.profile}
                path={state.path}
                onAddFollowUpTasks={(newTasks) => {
                  addTasks(newTasks);
                  notice("Added 2 simulation practice tasks to My Tasks!");
                }}
                onOpenBuddy={(prompt) => {
                  navigate("buddy");
                  void sendMessage(prompt);
                }}
                onOpenLibrary={() => navigate("library")}
                onOpenTasks={() => navigate("week")}
              />
            )}
          </>
        )}
        <footer>
          <span>
            <img src="/logo.svg" alt="" /> CareerOS
          </span>
          <SyncIndicator/>
        </footer>
      </main>
      <nav className="bottom-nav" aria-label="Mobile navigation">
        <button
          className={state.view === "library" ? "active" : ""}
          onClick={() => navigate("library")}
        >
          <Compass size={21} />
          My Career
        </button>
        <button
          className={state.view === "map" ? "active" : ""}
          onClick={() => navigate("map")}
        >
          <Map size={21} />
          Map
        </button>
        <button
          className={state.view === "week" ? "active" : ""}
          onClick={() => navigate("week")}
        >
          <CalendarDays size={21} />
          My Tasks
        </button>
        <button
          className={state.view === "buddy" ? "active" : ""}
          onClick={() => navigate("buddy")}
        >
          <MessageSquareHeart size={21} />
          Nox
        </button>
        <button onClick={() => setSidebarOpen(true)}>
          <Menu size={21} />
          More
        </button>
      </nav>
      <TaskReminderCenter
        open={reminderOpen}
        onClose={() => setReminderOpen(false)}
        tasks={state.tasks}
        remindersEnabled={extras.remindersEnabled}
        reminderIntervalMin={extras.reminderIntervalMin}
        careerTitle={state.path?.title}
        activePopupTask={reminderPopupTask}
        onDismissPopup={() => setReminderPopupTaskId(null)}
        onToggleTask={toggleTask}
        onGoToTasks={() => navigate("week")}
        onUpdateReminderSettings={(enabled, intervalMin) => {
          setExtras((current) => ({
            ...current,
            remindersEnabled: enabled,
            reminderIntervalMin: intervalMin,
          }));
          notice(
            enabled
              ? `Task reminders on (every ${intervalMin} min).`
              : "Automatic task reminders paused.",
          );
        }}
        onTriggerNow={() => fireTaskReminder(true)}
      />
      <AppMenu
        open={menuOpen}
        onClose={closeMenu}
        view={state.view}
        onNavigate={navigate}
        onCareerProfile={()=>navigate("career-profile")}
        onAccountProfile={user ? ()=>navigate("account-profile") : undefined}
        onDiscover={() => openProfile()}
        onFuture={openFuture}
        onReset={() => setResetOpen(true)}
        sound={state.sound}
        onSound={toggleSound}
        reducedMotion={extras.reducedMotion}
        onMotion={() =>
          setExtras((current) => ({
            ...current,
            reducedMotion: !current.reducedMotion,
          }))
        }
        savedIdeas={extras.savedIdeas}
        streak={streak}
      />
      </div>
      {journeyEdit && <Modal label="Edit career stages" wide onClose={()=>setJourneyEdit(false)}><JourneyPreferences state={state} initial={journey.settings} onSave={saveJourney} onCancel={()=>setJourneyEdit(false)} editing/></Modal>}
      {onboarding && (
        <Onboarding
          onClose={closeOnboarding}
          onSubmit={submitProfile}
          busy={busy}
          editing initialStep={editStep} initialProfile={onboardingProfile}
        />
      )}
      {pathChoices && pendingProfile && (
        <PathChoices
          paths={pathChoices}
          profile={pendingProfile}
          onPick={pickPath}
          onClose={closePaths}
          busy={false}
          onExploreMore={() => {
            setPathChoices(null);
            navigate("library");
          }}
        />
      )}
      {selected && (
        <InspectorFrame
          onClose={closeInspector}
          label={`Explore ${selected.title}`}
        >
          <div
            className={`modal-icon ${selected.done ? "emerald" : selected.color}`}
          >
            {selected.done ? (
              <CheckCircle2 size={28} />
            ) : selected.kind === "project" ? (
              <Code2 size={28} />
            ) : (
              <Lightbulb size={28} />
            )}
          </div>
          <span className={`eyebrow ${selected.color}-text`}>
            {selected.kind.toUpperCase()}
            {selected.done ? " · COMPLETED" : ""}
          </span>
          <h2>{selected.title}</h2>
          <p className="modal-intro">{selected.description}</p>
          <div className="inspector-why">
            <span>
              <Heart size={18} />
              Why this helps your path
            </span>
            <p>{selected.why}</p>
          </div>
          <p className="inspector-time">
            <Clock3 size={18} />A first step:{" "}
            {formatTime(selected.minutes || 30)}
          </p>
          <div className="inspector-actions">
            <button
              className={
                selected.done
                  ? "secondary-button"
                  : "primary-button complete-action"
              }
              disabled={selected.done}
              onClick={() => completeNode(selected.id)}
            >
              <CheckCircle2 size={20} />
              {selected.done ? "You’ve done this!" : "Mark Done"}
            </button>
            <button
              className="secondary-button"
              onClick={() => addTasks([taskForNode(selected)])}
            >
              <Plus size={20} />
              Add to My Week
            </button>
            <button
              className="secondary-button"
              onClick={() => void createProject()}
              disabled={projectBusy}
            >
              {projectBusy ? (
                <Loader2 size={20} className="spin" />
              ) : (
                <WandSparkles size={20} />
              )}
              Create a Mini-Project
            </button>
            <button
              className="secondary-button"
              onClick={() => {
                const message = `Explain ${selected.title} simply, why it helps my ${state.path?.title} path, and one small next step.`;
                closeInspector();
                navigate("buddy");
                void sendMessage(message);
              }}
            >
              <Sparkles size={20} />
              Ask Nox about this
            </button>
          </div>
          {projectBusy && (
            <div
              className="module-skeleton"
              role="status"
              aria-label="Finding a beginner project"
            >
              <i />
              <i />
              <i />
            </div>
          )}
          {project && (
            <div className="generated-project">
              <span className="eyebrow violet-text">A SMALL PROJECT GOAL</span>
              <h3>{project.title}</h3>
              <p>
                {formatTime(project.minutes)} total · split it into short
                sessions.
              </p>
              <ol>
                {project.steps.map((step, index) => (
                  <li key={index}>{step}</li>
                ))}
              </ol>
              <p>
                <strong>What to show off:</strong> your draft or demo, one
                decision you made, and one thing you learned.
              </p>
              <button
                className="secondary-button"
                onClick={() =>
                  addTasks([
                    {
                      id: `mini-${selected.id}-${project.title}`,
                      title: project.title,
                      description: project.steps.join(" "),
                      minutes: Math.min(90, project.minutes),
                      done: false,
                      color: "violet",
                      category: "build",
                    },
                  ])
                }
              >
                <Plus size={18} />
                Add the first project session
              </button>
            </div>
          )}
          <p className="screen-hint">
            Hint: choose one action. You can come back for the others.
          </p>
        </InspectorFrame>
      )}
      {futureOpen && state.profile && state.path && (
        <FutureSelf
          profile={state.profile}
          path={state.path}
          nodes={state.nodes}
          tasks={state.tasks}
          streak={streak}
          sound={state.sound}
          memory={futureMemory}
          onAddTasks={addTasks}
          onClose={closeFuture}
        />
      )}
      {resetOpen && (
        <Modal label="Reset your student data" onClose={closeReset}>
          <div className="modal-icon amber">
            <RotateCcw size={28} />
          </div>
          <h2>A fresh start?</h2>
          <p className="modal-intro">
            This clears your profile, map, weekly tasks, chat, saved ideas,
            portfolio, application tracker, and streak from this browser workspace. Sound, motion, and background preferences stay.
          </p>
          <div className="confirm-actions">
            <button className="secondary-button" onClick={closeReset}>
              Keep my progress
            </button>
            <button className="primary-button" onClick={reset}>
              Reset Data
              <RotateCcw size={18} />
            </button>
          </div>
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <Sparkles size={20} />
          <span>{toast}</span>
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={18} />
          </button>
        </div>
      )}
      {celebrate && (
        <div className="celebration" aria-hidden="true">
          {Array.from({ length: 36 }, (_, index) => (
            <i
              key={index}
              style={{
                left: `${index * 2.8}%`,
                background: Object.values(PALETTE)[index % 9],
                animationDelay: `${(index % 7) * 0.09}s`,
              }}
            />
          ))}
          <div className="celebration-card">
            <CheckCircle2 size={40} />
            <strong>Small steps. Big win.</strong>
            <span>Your week is complete!</span>
          </div>
        </div>
      )}
    </div>
  );
}
