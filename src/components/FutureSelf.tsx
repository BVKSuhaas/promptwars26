import { useExit } from "./SetupFrame";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isTopDialog, lockDialogScroll } from "./dialog-stack";
import {
  Check,
  ChevronDown,
  Copy,
  Heart,
  MessageCircle,
  Plus,
  Printer,
  Sparkles,
  X,
} from "lucide-react";
import { requestFuture } from "../future-api";
import { resultLabel } from "../live-api";
import LiveStatus from "./LiveStatus";
import {
  futureChat,
  futureLetter,
  futureTimeline,
  type FutureEvent,
} from "../../shared/future-model";
import type {
  AIContext,
  CareerPath,
  MapNode,
  Profile,
  Task,
} from "../../shared/types";

export interface FutureSelfProps {
  profile: Profile;
  path: CareerPath;
  nodes: MapNode[];
  tasks: Task[];
  /** Number of consecutive active weeks. */
  streak: number;
  sound?: boolean;
  memory?: Partial<AIContext>;
  onAddTasks: (tasks: Task[]) => void;
  onClose: () => void;
}

type Horizon = 1 | 3 | 5;
type Tab = "timeline" | "talk" | "whatif" | "letter" | "passport";
type FutureContext = AIContext & { jump: number; message?: string };

const tabs: Array<{ id: Tab; label: string }> = [
  { id: "timeline", label: "Timeline" },
  { id: "talk", label: "Talk" },
  { id: "whatif", label: "What if" },
  { id: "letter", label: "Letter" },
  { id: "passport", label: "Passport" },
];
const starterColors = new Set<Task["color"]>([
  "lime",
  "violet",
  "cyan",
  "pink",
]);

function makeContext(
  profile: Profile,
  path: CareerPath,
  nodes: MapNode[],
  tasks: Task[],
  streak: number,
  horizon: Horizon,
  memory?: Partial<AIContext>,
  message?: string,
): FutureContext {
  return {
    ...(memory ?? {}),
    profile,
    path,
    nodes,
    tasks,
    streak,
    jump: horizon,
    ...(message ? { message } : {}),
  };
}

function localTimeline(context: FutureContext): FutureEvent[] {
  const events = futureTimeline(context).events;
  const completedSkills = (context.nodes ?? [])
    .filter((node) => node.done && node.kind === "skill")
    .map((node) => node.title)
    .slice(0, 3);
  const progress = completedSkills.length
    ? `You have already practised ${completedSkills.join(", ")}. `
    : "You are still choosing which skills to mark as complete. ";
  return events.map((event, index) =>
    index === 0
      ? {
          ...event,
          phase: "Starting from what you’ve done",
          description: `${progress}Your map has ${(context.nodes ?? []).filter((node) => node.done).length} completed steps, and you set aside ${context.profile.hours} hours each week. Those are real starting points—not a timetable.`,
        }
      : event,
  );
}

function hasUnsafeSpecifics(value: string, allowedName: string): boolean {
  const withoutOwnName = allowedName
    ? value.replace(
        new RegExp(allowedName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"),
        "",
      )
    : value;
  const hasCalendarDate =
    /\b(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,?\s+20\d{2})?|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|20\d{2})\b/i.test(
      withoutOwnName,
    );
  const hasMoneyOrSalary =
    /\b(?:salary|wages?|earnings?)\b|(?:₹|\$|\bINR\b|\bUSD\b)\s*\d/i.test(
      withoutOwnName,
    );
  const promisesOutcome =
    /\b(?:guaranteed to|will definitely|definitely (?:be|become|get|earn|land)|promise(?:d)? you (?:a|that)|you will be hired|will get hired)\b/i.test(
      withoutOwnName,
    );
  const namesAnOrganization =
    /\b(?:at|from|join|apply to|intern at|work at|study at|attend)\s+(?:the\s+)?[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/.test(
      withoutOwnName,
    );
  const namesAPerson =
    /\b(?:ask|talk to|meet|contact|email|message|speak with|speak to)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/.test(
      withoutOwnName,
    );
  return (
    hasCalendarDate ||
    hasMoneyOrSalary ||
    promisesOutcome ||
    namesAnOrganization ||
    namesAPerson ||
    /https?:\/\/|www\./i.test(withoutOwnName)
  );
}

function isFirstPersonPossibility(text: string): boolean {
  return (
    /\b(?:I\b|I'm|I’m|my|me)\b/i.test(text) &&
    /\b(?:possible|possibility|could|might|may|not a prediction|not predict|can change|not certain|experiment)\b/i.test(
      text,
    )
  );
}

function validateTimeline(
  value: unknown,
  strict: boolean,
  name: string,
): FutureEvent[] | null {
  const events = (value as { events?: unknown } | null)?.events;
  if (!Array.isArray(events) || events.length < 4 || events.length > 6)
    return null;
  const checked: FutureEvent[] = [];
  for (const entry of events) {
    if (!entry || typeof entry !== "object") return null;
    const item = entry as Partial<FutureEvent>;
    if (
      typeof item.phase !== "string" ||
      item.phase.trim().length < 2 ||
      item.phase.length > 120 ||
      typeof item.title !== "string" ||
      item.title.trim().length < 2 ||
      item.title.length > 160 ||
      typeof item.description !== "string" ||
      item.description.trim().length < 2 ||
      item.description.length > 700
    )
      return null;
    if (
      strict &&
      hasUnsafeSpecifics(
        `${item.phase} ${item.title} ${item.description}`,
        name,
      )
    )
      return null;
    checked.push({
      phase: item.phase.trim(),
      title: item.title.trim(),
      description: item.description.trim(),
    });
  }
  return checked;
}

function validateLetter(
  value: unknown,
  nodes: MapNode[],
  name: string,
  strict: boolean,
): { text: string; tasks: Task[] } | null {
  const data = value as { text?: unknown; tasks?: unknown } | null;
  if (
    !data ||
    typeof data.text !== "string" ||
    data.text.trim().length < 30 ||
    data.text.length > 4000 ||
    !Array.isArray(data.tasks) ||
    data.tasks.length !== 3
  )
    return null;
  if (
    !isFirstPersonPossibility(data.text) ||
    (strict && hasUnsafeSpecifics(data.text, name))
  )
    return null;
  const tasks: Task[] = [];
  for (const [index, raw] of data.tasks.entries()) {
    if (!raw || typeof raw !== "object") return null;
    const item = raw as Partial<Task>;
    if (
      typeof item.title !== "string" ||
      !item.title.trim() ||
      item.title.length > 120 ||
      typeof item.description !== "string" ||
      !item.description.trim() ||
      item.description.length > 500 ||
      typeof item.minutes !== "number" ||
      !Number.isFinite(item.minutes) ||
      item.minutes < 15 ||
      item.minutes > 90 ||
      typeof item.color !== "string" ||
      !starterColors.has(item.color as Task["color"])
    )
      return null;
    const node = item.nodeId
      ? nodes.find((candidate) => candidate.id === item.nodeId)
      : undefined;
    if (item.nodeId && !node) return null;
    if (strict && hasUnsafeSpecifics(`${item.title} ${item.description}`, name))
      return null;
    tasks.push({
      id: `future-self-start-${index + 1}-${
        item.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .slice(0, 28) || "step"
      }`,
      title: item.title.trim(),
      description: item.description.trim(),
      minutes: item.minutes,
      color: item.color as Task["color"],
      done: false,
      ...(node ? { nodeId: node.id } : {}),
    });
  }
  return { text: data.text.trim(), tasks };
}

function validateChat(
  value: unknown,
  name: string,
  strict: boolean,
): string | null {
  const text = (value as { text?: unknown } | null)?.text;
  if (
    typeof text !== "string" ||
    text.trim().length < 25 ||
    text.length > 4000 ||
    !isFirstPersonPossibility(text)
  )
    return null;
  if (strict && hasUnsafeSpecifics(text, name)) return null;
  return text.trim();
}

const styles = `
.future-self-root{--fs-bg:#0B0B0C;--fs-panel:#171719;--fs-raised:#171719;--fs-text:#F5F1E8;--fs-muted:#BBB8B2;--fs-border:#414040;--fs-coral:#C6A76B;--fs-emerald:#C6A76B;--fs-amber:#C6A76B;--fs-violet:#C6A76B;--fs-cyan:#C6A76B;--fs-pink:#C6A76B;--fs-lime:#C6A76B;--fs-sky:#C6A76B;--fs-magenta:#C6A76B;position:fixed;inset:0;z-index:1000;overflow-y:auto;overscroll-behavior:contain;color:var(--fs-text);background:radial-gradient(ellipse at 75% 0,#C6A76B28,transparent 38%),var(--fs-bg);font-family:inherit;font-size:16px;line-height:1.55;animation:fs-enter 180ms ease-out both}
.future-self-root *{box-sizing:border-box}.future-self-root button,.future-self-root textarea{font:inherit;color:inherit}.future-self-root button{cursor:pointer}.fs-inner{width:min(940px,100%);min-height:100%;margin:auto;padding:20px clamp(16px,4vw,40px) 40px}.fs-topbar{display:flex;align-items:center;justify-content:space-between;gap:16px;border-bottom:1px solid var(--fs-border);padding-bottom:14px}.fs-brand{display:flex;align-items:center;gap:10px;font-weight:750}.fs-brand-mark{display:grid;width:36px;height:36px;place-items:center;border:1px solid var(--fs-magenta);border-radius:12px;color:var(--fs-magenta);background:#C6A76B19}.fs-close,.fs-secondary-button{display:inline-flex;min-height:44px;align-items:center;justify-content:center;gap:8px;border:1px solid var(--fs-border);border-radius:12px;padding:0 14px;background:var(--fs-panel)}
.fs-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;padding:24px 0 20px}.fs-eyebrow{display:flex;align-items:center;gap:8px;margin:0 0 8px;color:var(--fs-magenta);font-weight:700}.fs-heading h1{margin:0;font-size:clamp(27px,4vw,40px);line-height:1.12;letter-spacing:-.03em}.fs-heading p{max-width:600px;margin:10px 0 0;color:var(--fs-muted)}.fs-horizon-wrap{flex:0 0 auto}.fs-horizon-label{display:block;margin-bottom:6px;color:var(--fs-muted)}.fs-horizon{display:flex;gap:6px;padding:5px;border:1px solid var(--fs-border);border-radius:14px;background:var(--fs-panel)}.fs-horizon button{min-height:42px;border:0;border-radius:10px;padding:0 12px;background:transparent;color:var(--fs-muted)}.fs-horizon button[aria-pressed=true]{color:var(--fs-text);background:#C6A76B30;box-shadow:inset 0 0 0 1px var(--fs-magenta)}.fs-lens-note{max-width:255px;margin:7px 0 0;color:var(--fs-muted)}
.fs-tabs{display:flex;gap:6px;overflow-x:auto;border-bottom:1px solid var(--fs-border)}.fs-tabs button{min-height:48px;flex:1;border:0;border-bottom:3px solid transparent;padding:8px 10px;background:transparent;color:var(--fs-muted);font-weight:650;white-space:nowrap}.fs-tabs button[aria-selected=true]{border-bottom-color:var(--fs-magenta);color:var(--fs-text)}.fs-panel{margin-top:18px;border:1px solid var(--fs-border);border-radius:18px;padding:clamp(18px,3vw,26px);background:linear-gradient(145deg,var(--fs-panel),#0B0B0C)}.fs-panel-heading{margin:0 0 16px}.fs-panel-heading h2{margin:0;font-size:22px;line-height:1.25}.fs-panel-heading p{margin:8px 0 0;color:var(--fs-muted)}.fs-status{min-height:24px;margin:12px 0 0;color:var(--fs-muted)}
.fs-timeline{display:grid;gap:12px;margin:0;padding:0;list-style:none}.fs-event{position:relative;border-left:3px solid var(--fs-magenta);border-radius:0 14px 14px 0;padding:14px 16px;background:var(--fs-raised);animation:fs-rise 240ms both}.fs-event-phase{margin:0 0 4px;color:var(--fs-magenta);font-weight:700}.fs-event h3{margin:0;font-size:18px;line-height:1.35}.fs-event p{margin:7px 0 0;color:var(--fs-muted);white-space:pre-wrap}.fs-show-more{display:inline-flex;align-items:center;gap:8px;margin-top:14px;border:0;padding:8px 0;background:transparent;color:var(--fs-cyan);font-weight:700}.fs-scenarios{display:grid;grid-template-columns:1fr 1fr;gap:14px}.fs-scenarios article{border:1px solid var(--fs-border);border-radius:14px;padding:18px;background:var(--fs-raised)}.fs-scenarios article:last-child{border-color:var(--fs-lime)}.fs-scenarios h3{margin:0;font-size:18px}.fs-scenarios p{margin:9px 0 0;color:var(--fs-muted)}.fs-letter{border-color:var(--fs-magenta)}.fs-letter-copy{white-space:pre-wrap;overflow-wrap:anywhere}.fs-start-list{display:grid;gap:10px;margin:18px 0 0;padding:0;list-style:none;counter-reset:fs}.fs-start-task{display:grid;grid-template-columns:34px 1fr;gap:12px;align-items:start;border:1px solid var(--fs-border);border-radius:14px;padding:14px;background:var(--fs-raised);counter-increment:fs}.fs-task-number{display:grid;width:32px;height:32px;place-items:center;border-radius:10px;color:var(--fs-lime);background:#C6A76B20;font-weight:800}.fs-task-body h3{margin:0;font-size:17px}.fs-task-body p{margin:5px 0 0;color:var(--fs-muted)}.fs-primary-button{display:inline-flex;min-height:48px;align-items:center;justify-content:center;gap:9px;margin-top:16px;border:0;border-radius:13px;padding:0 18px;color:var(--fs-bg)!important;background:var(--fs-magenta);font-weight:800}.fs-primary-button:disabled{opacity:.72;cursor:default}.fs-secondary-button:hover,.fs-close:hover{border-color:var(--fs-magenta)}
.fs-talk textarea{display:block;width:100%;min-height:116px;resize:vertical;border:1px solid var(--fs-border);border-radius:12px;padding:12px;background:var(--fs-bg);line-height:1.5}.fs-talk textarea::placeholder{color:var(--fs-muted)}.fs-reply{margin-top:18px;border-left:3px solid var(--fs-magenta);border-radius:0 12px 12px 0;padding:16px;background:#C6A76B14;white-space:pre-wrap;overflow-wrap:anywhere}.fs-reply strong{display:block;margin-bottom:8px;color:var(--fs-magenta)}.fs-passport{border:1px solid var(--fs-magenta);border-radius:18px;padding:22px;background:radial-gradient(ellipse at 100% 0,#C6A76B26,transparent 48%),var(--fs-panel)}.fs-passport h2{margin:10px 0 2px;font-size:28px;overflow-wrap:anywhere}.fs-passport-kicker,.fs-passport-label{color:var(--fs-magenta);font-weight:750}.fs-passport-path,.fs-passport-note,.fs-no-strengths{color:var(--fs-muted)}.fs-passport-label{margin:18px 0 6px}.fs-readiness{font-size:19px;font-weight:750}.fs-strengths{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 0;padding:0;list-style:none}.fs-strengths li{border:1px solid var(--fs-emerald);border-radius:999px;padding:6px 10px;background:#C6A76B18}.fs-streak{margin-top:18px;border-top:1px solid var(--fs-border);padding-top:14px}.fs-passport-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}.fs-copy-status{min-height:24px;color:var(--fs-emerald)}.fs-hint{margin:16px 0 0;color:var(--fs-muted)}.future-self-root :focus-visible{outline:3px solid var(--fs-cyan);outline-offset:3px}.future-self-root button:disabled{cursor:default;opacity:.75}
@keyframes fs-enter{from{opacity:0}to{opacity:1}}@keyframes fs-rise{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}@media(max-width:700px){.fs-heading{align-items:flex-start;flex-direction:column}.fs-horizon-wrap{width:100%}.fs-horizon button{flex:1}.fs-lens-note{max-width:none}.fs-tabs button{min-width:84px}.fs-scenarios{grid-template-columns:1fr}}@media(prefers-reduced-motion:reduce){.future-self-root,.future-self-root *{animation-duration:.01ms!important;animation-iteration-count:1!important;scroll-behavior:auto!important;transition-duration:.01ms!important}}@page{size:A4;margin:14mm}@media print{body *{visibility:hidden!important}.future-self-passport,.future-self-passport *{visibility:visible!important}.future-self-passport{position:absolute!important;inset:0 auto auto 0!important;width:100%!important;background:#F5F1E8!important;color:#0B0B0C!important;box-shadow:none!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}.future-self-passport *{color:#0B0B0C!important;border-color:#0B0B0C!important}.fs-strengths li{background:#C6A76B30!important}.fs-passport-actions,.fs-copy-status{display:none!important}}
`;

export default function FutureSelf({
  profile,
  path,
  nodes,
  tasks,
  streak,
  sound = false,
  memory,
  onAddTasks,
  onClose,
}: FutureSelfProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const {leaving,close}=useExit(onClose);
  const closeRef = useRef(close);
  const audioRef = useRef<AudioContext | null>(null);
  const shimmerPlayedRef = useRef(false);
  const chatRequestRef = useRef(0);
  const [horizon, setHorizon] = useState<Horizon>(1);
  const [tab, setTab] = useState<Tab>("timeline");
  const [visibleEvents, setVisibleEvents] = useState(4);
  const [timeline, setTimeline] = useState<FutureEvent[]>(() =>
    localTimeline(makeContext(profile, path, nodes, tasks, streak, 1, memory)),
  );
  const [timelineStatus, setTimelineStatus] = useState("");
  const [letter, setLetter] = useState(
    () =>
      futureLetter(makeContext(profile, path, nodes, tasks, streak, 1, memory))
        .text,
  );
  const [starterTasks, setStarterTasks] = useState<Task[]>(
    () =>
      validateLetter(
        futureLetter(
          makeContext(profile, path, nodes, tasks, streak, 1, memory),
        ),
        nodes,
        profile.name,
        false,
      )?.tasks ?? [],
  );
  const [letterStatus, setLetterStatus] = useState("");
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [replyStatus, setReplyStatus] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [reflectionLoading, setReflectionLoading] = useState(false);
  closeRef.current = close;

  const context = useMemo(
    () => makeContext(profile, path, nodes, tasks, streak, horizon, memory),
    [profile, path, nodes, tasks, streak, horizon, memory],
  );
  // Keep a generated reflection stable while its actions are being added. A new
  // horizon/profile/map uses the latest full memory; conversation always uses it.
  const generationContext = useMemo(
    () => context,
    [profile, path, nodes, streak, horizon],
  );
  const localEvents = useMemo(
    () => localTimeline(generationContext),
    [generationContext],
  );
  const localLetter = useMemo(
    () => futureLetter(generationContext),
    [generationContext],
  );
  const displayName = profile.name.trim() || "Future you";
  const trackedNodes = nodes.filter((node) => node.kind !== "student");
  const completedCount = trackedNodes.filter((node) => node.done).length;
  const readiness = trackedNodes.length
    ? Math.round((completedCount / trackedNodes.length) * 100)
    : null;
  const completedSkills = nodes
    .filter((node) => node.done && node.kind === "skill")
    .map((node) => node.title);
  const strengths = [
    ...new Set(
      [...(profile.strengths ?? []), ...completedSkills]
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  ].slice(0, 6);
  const isAdded = (task: Task) =>
    tasks.some((item) => item.id === task.id || item.title === task.title);
  const addedCount = starterTasks.filter(isAdded).length;
  const unaddedTasks = starterTasks.filter((task) => !isAdded(task));
  const room = Math.max(
    0,
    profile.hours * 60 - tasks.reduce((sum, task) => sum + task.minutes, 0),
  );
  const passportText = [
    "CAREER PASSPORT",
    displayName,
    `Path: ${path.title}`,
    `Readiness snapshot: ${readiness === null ? "not enough map entries yet" : `${readiness}% map completion (${completedCount} of ${trackedNodes.length})`}`,
    `Strengths: ${strengths.length ? strengths.join(", ") : "No strengths recorded yet"}`,
    `Streak: ${streak} consecutive active week${streak === 1 ? "" : "s"}`,
    "A snapshot of current progress, not a prediction.",
  ].join("\n");

  const playShimmer = useCallback(() => {
    if (!sound || shimmerPlayedRef.current || typeof window === "undefined")
      return;
    try {
      const AudioContextConstructor = window.AudioContext;
      if (!AudioContextConstructor) return;
      const audio = audioRef.current ?? new AudioContextConstructor();
      audioRef.current = audio;
      const play = () => {
        if (shimmerPlayedRef.current || audio.state !== "running") return;
        shimmerPlayedRef.current = true;
        const now = audio.currentTime;
        const gain = audio.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.018, now + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
        gain.connect(audio.destination);
        [659.25, 987.77].forEach((frequency, index) => {
          const oscillator = audio.createOscillator();
          oscillator.type = "sine";
          oscillator.frequency.setValueAtTime(frequency, now);
          oscillator.connect(gain);
          oscillator.start(now + index * 0.06);
          oscillator.stop(now + 0.65);
          oscillator.onended = () => oscillator.disconnect();
        });
        window.setTimeout(() => gain.disconnect(), 800);
      };
      if (audio.state === "running") play();
      else
        void audio
          .resume()
          .then(play)
          .catch(() => undefined);
    } catch {
      // The dialog remains fully usable if Web Audio is unavailable.
    }
  }, [sound]);

  useEffect(() => {
    setTimeline(localEvents);
    setLetter(localLetter.text);
    setStarterTasks(
      validateLetter(localLetter, nodes, displayName, false)?.tasks ?? [],
    );
    setTimelineStatus("Built-in map-grounded reflection · not live AI. Checking for a live reflection…");
    setLetterStatus("Built-in letter and actions · not live AI. Checking for a live reflection…");
    // Do not display a reply from the previous horizon/profile as current.
    chatRequestRef.current++;
    setReply("");
    setReplyStatus("");
    setChatLoading(false);
    setVisibleEvents(4);
  }, [localEvents, localLetter, nodes, displayName]);

  useEffect(() => {
    let active = true;
    setReflectionLoading(true);
    const timelineRequest = requestFuture("timeline", generationContext)
      .then((result) => {
        if (!active) return;
        const events = validateTimeline(
          result.data,
          result.source === "gemini",
          displayName,
        );
        if (events) {
          setTimeline(events);
          setTimelineStatus(resultLabel(result));
        } else {
          setTimeline(localEvents);
          setTimelineStatus("Built-in reflection · not live AI. The live result didn’t pass checks; try again.");
        }
      })
      .catch(() => undefined);
    const letterRequest = requestFuture("letter", generationContext)
      .then((result) => {
        if (!active) return;
        const checked = validateLetter(
          result.data,
          nodes,
          displayName,
          result.source === "gemini",
        );
        if (checked) {
          setLetter(checked.text);
          setStarterTasks(checked.tasks);
          setLetterStatus(resultLabel(result));
        } else {
          setLetter(localLetter.text);
          setStarterTasks(validateLetter(localLetter, nodes, displayName, false)?.tasks ?? []);
          setLetterStatus("Built-in letter · not live AI. The live result didn’t pass checks; try again.");
        }
      })
      .catch(() => undefined);
    void Promise.allSettled([timelineRequest, letterRequest]).then(() => { if (active) setReflectionLoading(false); });
    return () => {
      active = false;
    };
  }, [generationContext, nodes, displayName, refresh]);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    const unlockScroll = lockDialogScroll();
    const focusTimer = window.setTimeout(
      () => { if (isTopDialog(dialogRef.current)) dialogRef.current?.querySelector<HTMLElement>("button")?.focus(); },
      0,
    );
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !isTopDialog(dialogRef.current)) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const items = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',
        ),
      ).filter((item) => item.getClientRects().length > 0);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          !dialogRef.current.contains(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !dialogRef.current.contains(document.activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    playShimmer();
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
      unlockScroll();
      if (previousFocus?.isConnected && (document.activeElement === document.body || dialog?.contains(document.activeElement))) {
        const parentDialog = previousFocus.closest<HTMLElement>('[role="dialog"], [role="alertdialog"], dialog[open]');
        if (parentDialog ? isTopDialog(parentDialog) : !Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"], dialog[open]')).some(isTopDialog)) previousFocus.focus();
      }
      const audio = audioRef.current;
      audioRef.current = null;
      if (audio && audio.state !== "closed")
        void audio.close().catch(() => undefined);
    };
  }, [playShimmer]);

  const handleTabKeys = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const current = tabs.findIndex((item) => item.id === tab);
    let next = current;
    if (event.key === "ArrowRight") next = (current + 1) % tabs.length;
    else if (event.key === "ArrowLeft")
      next = (current - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    const id = tabs[next].id;
    setTab(id);
    document.getElementById(`fs-tab-${id}`)?.focus();
  };

  const sendQuestion = (event: React.FormEvent) => {
    event.preventDefault();
    const message = question.trim();
    if (!message || chatLoading) return;
    const chatContext = makeContext(
      profile,
      path,
      nodes,
      tasks,
      streak,
      horizon,
      memory,
      message,
    );
    const localReply = futureChat(chatContext).text;
    setReply(localReply);
    setReplyStatus("Built-in imagined reply · not live AI. Requesting a live reply…");
    setChatLoading(true);
    const requestId = ++chatRequestRef.current;
    void requestFuture("futureChat", chatContext)
      .then((result) => {
        if (requestId !== chatRequestRef.current) return;
        const checked = validateChat(
          result.data,
          displayName,
          result.source === "gemini",
        );
        if (checked) {
          setReply(checked);
          setReplyStatus(resultLabel(result));
        } else setReplyStatus("Built-in imagined reply · not live AI. The live reply didn’t pass checks.");
      })
      .catch(() => undefined)
      .finally(() => {
        if (requestId === chatRequestRef.current) setChatLoading(false);
      });
  };

  const addActions = () => {
    if (
      !unaddedTasks.length ||
      unaddedTasks.reduce((sum, task) => sum + task.minutes, 0) > room
    )
      return;
    onAddTasks(unaddedTasks);
  };

  const copyPassport = async () => {
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(passportText);
      setCopyStatus("Passport copied.");
    } catch {
      setCopyStatus("Copy is unavailable here. Use Print / Save PDF instead.");
    }
  };

  return (
    <div
      className="future-self-root" data-leaving={leaving || undefined}
      onPointerDownCapture={playShimmer}
      onKeyDownCapture={playShimmer}
    >
      <style>{styles}</style>
      <div
        ref={dialogRef}
        className="fs-inner"
        role="dialog"
        aria-modal="true"
        aria-labelledby="future-self-title"
        aria-describedby="future-self-intro"
        tabIndex={-1}
      >
        <header className="fs-topbar">
          <div className="fs-brand">
            <span className="fs-brand-mark" aria-hidden="true">
              <Sparkles size={19} />
            </span>
            CareerOS · Future Self
          </div>
          <button
            className="fs-close"
            type="button"
            onClick={close}
            aria-label="Close Future Self"
          >
            <X size={18} aria-hidden="true" />
            Close
          </button>
        </header>
        <section className="fs-heading">
          <div>
            <p className="fs-eyebrow">
              <Sparkles size={16} aria-hidden="true" /> A possibility, not a
              prediction
            </p>
            <h1 id="future-self-title">Meet a future version of you</h1>
            <p id="future-self-intro">
              A kind, changeable reflection built from your path, real progress,
              and time for learning.
            </p>
          </div>
          <div className="fs-horizon-wrap">
            <span className="fs-horizon-label">Choose a time lens</span>
            <div
              className="fs-horizon"
              role="group"
              aria-label="Future reflection horizon"
            >
              {([1, 3, 5] as const).map((years) => (
                <button
                  key={years}
                  type="button"
                  aria-pressed={horizon === years}
                  onClick={() => setHorizon(years)}
                >
                  {years} year{years === 1 ? "" : "s"}
                </button>
              ))}
            </div>
            <p className="fs-lens-note">
              The horizon is for imagining, not a schedule or promise.
            </p>
          </div>
        </section>
        <LiveStatus />
        <button className="fs-secondary-button" type="button" disabled={reflectionLoading} onClick={() => setRefresh((value) => value + 1)}>
          {reflectionLoading ? "Checking live reflections…" : "Retry live reflections"}
        </button>
        <div
          className="fs-tabs"
          role="tablist"
          aria-label="Future Self views"
          onKeyDown={handleTabKeys}
        >
          {tabs.map((item) => (
            <button
              key={item.id}
              id={`fs-tab-${item.id}`}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              aria-controls="fs-tabpanel"
              tabIndex={tab === item.id ? 0 : -1}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <main
          id="fs-tabpanel"
          role="tabpanel"
          aria-labelledby={`fs-tab-${tab}`}
          tabIndex={0}
        >
          {tab === "timeline" && (
            <section className="fs-panel" aria-labelledby="fs-timeline-title">
              <div className="fs-panel-heading">
                <h2 id="fs-timeline-title">Your {horizon}-year possibility</h2>
                <p>
                  Grounded in what you’ve done, your weekly hours, and what
                  you’re exploring.
                </p>
              </div>
              <ol className="fs-timeline">
                {timeline.slice(0, visibleEvents).map((event, index) => (
                  <li className="fs-event" key={`${event.phase}-${index}`}>
                    <p className="fs-event-phase">{event.phase}</p>
                    <h3>{event.title}</h3>
                    <p>{event.description}</p>
                  </li>
                ))}
              </ol>
              {timeline.length > visibleEvents && (
                <button
                  className="fs-show-more"
                  type="button"
                  onClick={() => setVisibleEvents(timeline.length)}
                >
                  Show {timeline.length - visibleEvents} more{" "}
                  <ChevronDown size={18} aria-hidden="true" />
                </button>
              )}
              <p className="fs-status" role="status" aria-live="polite">
                {timelineStatus}
              </p>
            </section>
          )}
          {tab === "talk" && (
            <section
              className="fs-panel fs-talk"
              aria-labelledby="fs-talk-title"
            >
              <div className="fs-panel-heading">
                <h2 id="fs-talk-title">Talk to Future Self</h2>
                <p>
                  Ask a question or share a worry. The reply speaks in first
                  person, as one possible you.
                </p>
              </div>
              <form onSubmit={sendQuestion}>
                <label className="fs-horizon-label" htmlFor="fs-question">
                  What would you like to talk about?
                </label>
                <textarea
                  id="fs-question"
                  value={question}
                  maxLength={600}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder="What feels hard, or what do you hope I remember?"
                />
                <button
                  className="fs-primary-button"
                  type="submit"
                  disabled={!question.trim() || chatLoading}
                >
                  <MessageCircle size={18} aria-hidden="true" />
                  {chatLoading ? "Thinking with you…" : "Ask Future Self"}
                </button>
              </form>
              {reply && (
                <div className="fs-reply" role="status" aria-live="polite">
                  <strong>
                    <Heart size={16} aria-hidden="true" /> An imagined
                    first-person reply
                  </strong>
                  {reply}
                </div>
              )}
              {replyStatus && <p className="fs-status" role="status">{replyStatus} {!chatLoading && "Submit the same question again to retry."}</p>}
              <p className="fs-hint">
                This is a reflection, not a prediction. Your plans can change as
                you learn.
              </p>
            </section>
          )}
          {tab === "whatif" && (
            <section className="fs-panel" aria-labelledby="fs-whatif-title">
              <div className="fs-panel-heading">
                <h2 id="fs-whatif-title">What if my pace changes?</h2>
                <p>
                  Two gentle scenarios to help you choose—not judge—your pace.
                </p>
              </div>
              <div className="fs-scenarios">
                <article>
                  <h3>A lower-effort season</h3>
                  <p>
                    Around {Math.max(1, Math.floor(profile.hours / 2))} hours of
                    practice could keep a small habit alive. Some tasks can wait
                    while you make room for school, rest, or something
                    unexpected. Skills you’ve completed remain part of what you
                    know. You can return when it feels right.
                  </p>
                </article>
                <article>
                  <h3>A more focused season</h3>
                  <p>
                    You’ve set aside {profile.hours} hours a week. If that still
                    fits, using more of that available time—not adding extra
                    hours—can make room for repeated practice, feedback, and a
                    small project connected to {path.title}. You can adjust the
                    plan any week.
                  </p>
                </article>
              </div>
              <p className="fs-hint">
                Neither scenario guarantees an outcome. Your worth is not
                measured by pace or streaks.
              </p>
            </section>
          )}
          {tab === "letter" && (
            <section
              className="fs-panel fs-letter"
              aria-labelledby="fs-letter-title"
            >
              <div className="fs-panel-heading">
                <h2 id="fs-letter-title">A letter from a possible you</h2>
                <p>
                  Three small start-today actions, each 15–90 minutes. Choose
                  what fits.
                </p>
              </div>
              <div className="fs-letter-copy">{letter}</div>
              <ol className="fs-start-list">
                {starterTasks.map((task, index) => (
                  <li className="fs-start-task" key={task.id}>
                    <span className="fs-task-number" aria-hidden="true">
                      {index + 1}
                    </span>
                    <div className="fs-task-body">
                      <h3>{task.title}</h3>
                      <p>
                        {task.description} · {task.minutes} min
                      </p>
                      <button
                        className="fs-secondary-button"
                        type="button"
                        disabled={isAdded(task) || room < task.minutes}
                        onClick={() => onAddTasks([task])}
                      >
                        {isAdded(task) ? (
                          <Check size={17} />
                        ) : (
                          <Plus size={17} />
                        )}{" "}
                        {isAdded(task) ? "Added" : "Add to My Week"}
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
              <button
                className="fs-primary-button"
                type="button"
                onClick={addActions}
                disabled={
                  !unaddedTasks.length ||
                  unaddedTasks.reduce((sum, task) => sum + task.minutes, 0) >
                    room
                }
              >
                <Plus size={18} aria-hidden="true" />
                {unaddedTasks.length
                  ? "Add remaining actions to My Week"
                  : "Actions added to My Week"}
              </button>
              <p className="fs-hint">
                {room <
                unaddedTasks.reduce((sum, task) => sum + task.minutes, 0)
                  ? "Your week has limited room. Add one action that fits, or shorten/remove a planned task first."
                  : "These actions fit your remaining weekly budget."}
              </p>
              <p className="fs-status" role="status" aria-live="polite">
                {letterStatus} {addedCount ? `${addedCount} of 3 actions added.` : ""}
              </p>
            </section>
          )}
          {tab === "passport" && (
            <section
              className="fs-panel fs-passport future-self-passport"
              aria-labelledby="fs-passport-title"
            >
              <p className="fs-passport-kicker">Career Passport</p>
              <h2 id="fs-passport-title">{displayName}</h2>
              <p className="fs-passport-path">Selected path · {path.title}</p>
              <p className="fs-passport-label">Readiness snapshot</p>
              <div className="fs-readiness">
                {readiness === null
                  ? "Keep exploring your map"
                  : `${readiness}% of mapped steps complete`}
              </div>
              <p className="fs-passport-label">
                Strengths and completed skills
              </p>
              {strengths.length ? (
                <ul className="fs-strengths">
                  {strengths.map((strength) => (
                    <li key={strength}>{strength}</li>
                  ))}
                </ul>
              ) : (
                <p className="fs-no-strengths">
                  Your strengths can grow as you explore and practise.
                </p>
              )}
              <div className="fs-streak">
                <strong>
                  {streak} consecutive active week{streak === 1 ? "" : "s"}
                </strong>
                <div className="fs-passport-note">
                  A record of weeks you showed up—not an obligation to keep
                  going without a break.
                </div>
              </div>
              <p className="fs-hint">
                A snapshot of your current progress, not a career-outcome
                prediction.
              </p>
              <div className="fs-passport-actions">
                <button
                  className="fs-secondary-button"
                  type="button"
                  onClick={copyPassport}
                >
                  <Copy size={17} aria-hidden="true" />
                  Copy passport
                </button>
                <button
                  className="fs-secondary-button"
                  type="button"
                  onClick={() => window.print()}
                >
                  <Printer size={17} aria-hidden="true" />
                  Print / Save PDF
                </button>
              </div>
              <p className="fs-copy-status" role="status" aria-live="polite">
                {copyStatus}
              </p>
            </section>
          )}
        </main>
        <p className="fs-hint">
          Your career belongs to you. This future is a possibility, not a
          prediction.
        </p>
      </div>
    </div>
  );
}
