import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { ArrowLeft, ArrowRight, Check, Compass, Map, BookOpen, Hammer, Radar, Fingerprint } from "lucide-react";
import type { CareerState } from "../../shared/types";

export type JourneySettings = {
  focus: "clarity" | "skills" | "career-ready";
  mapView: "visual" | "steps" | "milestones";
  learningFormat: "mixed" | "video" | "reading" | "hands-on";
  projectAim: "starter" | "portfolio" | "real-world";
  opportunityType: "explore" | "internships" | "challenges" | "jobs";
  identityPriority: "story" | "portfolio" | "resume" | "interviews";
};

export const JOURNEY_DEFAULTS: JourneySettings = {
  focus: "clarity",
  mapView: "visual",
  learningFormat: "mixed",
  projectAim: "starter",
  opportunityType: "explore",
  identityPriority: "story",
};

type Option = { value: string; title: string; description: string };
type Stage = {
  label: string;
  field: keyof JourneySettings;
  Icon: typeof Compass;
  title: string;
  intro: string;
  question: string;
  takeaway: string;
  options: Option[];
};

const STAGES: Stage[] = [
  {
    label: "Discover", field: "focus", Icon: Compass,
    title: "Give your direction a little focus.",
    intro: "You have a path. Now choose what you would like it to help you with first. This is a starting point, not a permanent decision.",
    question: "What matters most right now?",
    takeaway: "Discover helps you understand your path, its possibilities, and the trade-offs along the way.",
    options: [
      { value: "clarity", title: "Find my footing", description: "Understand this career and what a good first step looks like." },
      { value: "skills", title: "Grow my skills", description: "Focus on the foundations I need to feel more capable." },
      { value: "career-ready", title: "Get career-ready", description: "Connect my skills and experience to a role I can work toward." },
    ],
  },
  {
    label: "Map", field: "mapView", Icon: Map,
    title: "See the road in a way that clicks.",
    intro: "Your career map connects skills, projects, and possibilities. Pick the perspective that makes the next move feel clearest.",
    question: "How do you prefer to see your plan?",
    takeaway: "Map is the big picture: where you are, what connects, and what comes next.",
    options: [
      { value: "visual", title: "A connected map", description: "See how skills, projects, and opportunities fit together." },
      { value: "steps", title: "One step at a time", description: "Prefer an ordered route with a clear next action." },
      { value: "milestones", title: "The key milestones", description: "Keep major goals in view without getting lost in the detail." },
    ],
  },
  {
    label: "Learn", field: "learningFormat", Icon: BookOpen,
    title: "Make learning feel like your thing.",
    intro: "There is no one right way to learn. Start with a format you enjoy, then let practice build your confidence.",
    question: "What format helps you learn best?",
    takeaway: "Learn turns the skills on your map into approachable lessons and practice.",
    options: [
      { value: "mixed", title: "A little of everything", description: "Mix short explanations, examples, and practical exercises." },
      { value: "video", title: "Watch it in action", description: "Start with walkthroughs and visual demonstrations." },
      { value: "reading", title: "Read at my own pace", description: "Work through clear guides, notes, and worked examples." },
      { value: "hands-on", title: "Try it myself", description: "Learn through small experiments and hands-on challenges." },
    ],
  },
  {
    label: "Build", field: "projectAim", Icon: Hammer,
    title: "Turn a little knowledge into something real.",
    intro: "A finished project is a small piece of proof. Choose what you want your first build to do for you.",
    question: "What is your project aim?",
    takeaway: "Build helps you practise, finish, and explain work you can be proud of.",
    options: [
      { value: "starter", title: "Finish a small first build", description: "Keep the scope friendly and build confidence by completing it." },
      { value: "portfolio", title: "Create portfolio proof", description: "Make a polished piece that shows what I can do." },
      { value: "real-world", title: "Solve a real problem", description: "Build something useful for a person, team, or community." },
    ],
  },
  {
    label: "Opportunities", field: "opportunityType", Icon: Radar,
    title: "Choose the doors you want to open.",
    intro: "An opportunity can be a place to learn, meet people, or take your next career step. You do not have to rush into applications.",
    question: "What would you like to look for first?",
    takeaway: "Opportunities helps you explore possibilities beyond your everyday learning plan.",
    options: [
      { value: "explore", title: "Explore & meet people", description: "Start with workshops, communities, and beginner-friendly events." },
      { value: "internships", title: "Internships", description: "Look for practical experience and a first taste of working life." },
      { value: "challenges", title: "Challenges & competitions", description: "Try hackathons, creative briefs, or skill-based competitions." },
      { value: "jobs", title: "Entry-level roles", description: "Focus on first-job possibilities that match my direction." },
    ],
  },
  {
    label: "Identity & Jobs", field: "identityPriority", Icon: Fingerprint,
    title: "Let your work tell your story.",
    intro: "You are more than a list of skills. Choose the part of your career identity you would like to shape first.",
    question: "What should we put first?",
    takeaway: "Identity & Jobs connects your story and evidence to the way you introduce yourself and apply.",
    options: [
      { value: "story", title: "Find my professional story", description: "Explain my interests, strengths, and direction in my own words." },
      { value: "portfolio", title: "Showcase my work", description: "Bring projects and evidence together into a clear portfolio." },
      { value: "resume", title: "Prepare my resume", description: "Turn what I have learned and built into an application-ready resume." },
      { value: "interviews", title: "Practise interviews", description: "Get comfortable talking about my skills and experiences." },
    ],
  },
];

// Also tolerates older/incomplete saved preferences, without mutating the input.
function normalize(settings: JourneySettings): JourneySettings {
  const result = { ...JOURNEY_DEFAULTS };
  for (const stage of STAGES) {
    const value = settings?.[stage.field];
    if (stage.options.some((option) => option.value === value)) {
      Object.assign(result, { [stage.field]: value });
    }
  }
  return result;
}

/** Display-ready copy for the dashboard focus card; no storage or API access. */
export function summarizeJourney(settings: JourneySettings) {
  const safe = normalize(settings);
  const items = STAGES.map((stage) => ({
    stage: stage.label,
    field: stage.field,
    label: stage.options.find((option) => option.value === safe[stage.field])!.title,
  }));
  return {
    title: items[0].label,
    description: `Start with ${items[2].label.toLowerCase()}, ${items[3].label.toLowerCase()}, and ${items[4].label.toLowerCase()}.`,
    items,
  };
}

type Props = {
  state: CareerState;
  initial: JourneySettings;
  onSave: (settings: JourneySettings) => void;
  onCancel?: () => void;
  editing?: boolean;
};

// Intentionally no CSS import: the parent owns importing journey-preferences.css.
export default function JourneyPreferences({ state, initial, onSave, onCancel, editing = false }: Props) {
  const [settings, setSettings] = useState(() => normalize(initial));
  const [step, setStep] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [phase, setPhase] = useState<"enter" | "exit">("enter");
  const [closing, setClosing] = useState(false);
  const [direction, setDirection] = useState(1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locked = useRef(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();

  useEffect(() => {
    setSettings(normalize(initial));
  }, [initial.focus, initial.mapView, initial.learningFormat, initial.projectAim, initial.opportunityType, initial.identityPriority]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const reducedMotion = () => document.documentElement.dataset.reducedMotion === "true" || Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const jump = (next: number, focusHeading = false) => {
    if (locked.current || next === step || next < 0 || next >= STAGES.length || (!editing && next > furthest + 1)) return;
    locked.current = true;
    setDirection(next > step ? 1 : -1);
    setPhase("exit");
    const swap = () => {
      setStep(next);
      setFurthest((value) => Math.max(value, next));
      setPhase("enter");
      locked.current = false;
      timer.current = null;
      if (focusHeading) requestAnimationFrame(() => heading.current?.focus());
    };
    if (reducedMotion()) swap();
    else timer.current = setTimeout(swap, 145);
  };
  const finish = (value?: JourneySettings, cancel = false) => {
    if (locked.current) return;
    locked.current = true;
    setClosing(true);
    const complete = () => {
      timer.current = null;
      if (cancel) onCancel?.();
      else onSave({ ...normalize(value ?? settings) });
    };
    if (reducedMotion()) complete();
    else timer.current = setTimeout(complete, 145);
  };
  const keyTabs = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = editing ? STAGES.length - 1 : furthest;
    let next: number;
    if (event.key === "ArrowRight") next = index === last ? 0 : index + 1;
    else if (event.key === "ArrowLeft") next = index === 0 ? last : index - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else return;
    event.preventDefault();
    if (locked.current) return;
    tabs.current[next]?.focus();
    jump(next);
  };
  const stage = STAGES[step];
  const Icon = stage.Icon;
  const selected = stage.options.find((option) => option.value === settings[stage.field])!;
  const transitioning = phase === "exit" || closing;

  return (
    <section className="journey-preferences" data-closing={closing || undefined} aria-labelledby={`${id}-title`}>
      <header className="jp-header">
        <div>
          <span className="jp-eyebrow">{editing ? "YOUR JOURNEY, REFINED" : "A SMALL TOUR. A PERSONAL START."}</span>
          <h1 id={`${id}-title`}>{editing ? "Make your workspace feel like you." : "Your path. Your way forward."}</h1>
          <p>{editing ? "Your choices are filled in. Jump to any stage and save when you are ready." : "Six quick choices before your first workspace visit. Thoughtful defaults are already selected."}</p>
        </div>
        <div className="jp-path"><Compass size={17} aria-hidden="true" /><span><small>YOUR CHOSEN PATH</small><strong>{state.path?.title ?? "Your career journey"}</strong></span></div>
      </header>

      <div className="jp-tabs" role="tablist" aria-label="Journey preference stages">
        {STAGES.map((item, index) => (
          <button type="button" role="tab" key={item.field} id={`${id}-tab-${index}`} aria-controls={`${id}-panel-${index}`}
            aria-selected={index === step} tabIndex={index === step ? 0 : -1} disabled={!editing && index > furthest}
            ref={(node) => { tabs.current[index] = node; }} onKeyDown={(event) => keyTabs(event, index)} onClick={() => jump(index)}>
            <span className="jp-tab-number">{index < step ? <Check size={13} aria-hidden="true" /> : String(index + 1).padStart(2, "0")}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      <div className="jp-page-shell">
        <div className="jp-page" key={step} id={`${id}-panel-${step}`} role="tabpanel" aria-labelledby={`${id}-tab-${step}`}
          data-motion={phase} data-direction={direction < 0 ? "back" : "forward"} aria-busy={transitioning}>
          <div className="jp-editorial">
            <span className="jp-stage-icon"><Icon size={24} aria-hidden="true" /></span>
            <span className="jp-eyebrow">{stage.label} · {String(step + 1).padStart(2, "0")} / 06</span>
            <h2 ref={heading} tabIndex={-1}>{stage.title}</h2>
            <p>{stage.intro}</p>
            <aside className="jp-takeaway"><strong>A glimpse inside</strong><p>{stage.takeaway}</p></aside>
          </div>
          <fieldset className="jp-choices" disabled={transitioning}>
            <legend>{stage.question}</legend>
            <p className="jp-choice-hint">Choose one. You can change this later in Career Profile.</p>
            <div className="jp-options">
              {stage.options.map((option) => {
                const chosen = option.value === settings[stage.field];
                const optionId = `${id}-${stage.field}-${option.value}`;
                return (
                  <label className="jp-option" key={option.value} data-selected={chosen || undefined} htmlFor={optionId}>
                    <input id={optionId} type="radio" name={`${id}-${stage.field}`} value={option.value} checked={chosen}
                      aria-describedby={`${optionId}-description`} onChange={() => setSettings((current) => ({ ...current, [stage.field]: option.value }))} />
                    <span className="jp-option-copy"><strong>{option.title}</strong><span id={`${optionId}-description`}>{option.description}</span></span>
                    <span className="jp-check" aria-hidden="true">{chosen && <Check size={14} />}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </div>
      </div>
      <div className="jp-selection" role="status" aria-live="polite" aria-atomic="true"><Check size={14} aria-hidden="true" /><span>{stage.label}: <strong>{selected.title}</strong></span></div>
      <footer className="jp-footer">
        <div className="jp-footer-secondary">
          <button type="button" className="jp-back" disabled={step === 0 || transitioning} onClick={() => jump(step - 1, true)}><ArrowLeft size={16} aria-hidden="true" /> Back</button>
          {onCancel && <button type="button" className="jp-text-button" disabled={transitioning} onClick={() => finish(undefined, true)}>{editing ? "Cancel" : "Back to path selection"}</button>}
        </div>
        <div className="jp-footer-primary">
          {!editing && <button type="button" className="jp-text-button jp-quick-finish" disabled={transitioning} onClick={() => finish(JOURNEY_DEFAULTS)}>Use defaults & open workspace</button>}
          <button type="button" className="jp-continue" disabled={transitioning} onClick={() => editing || step === STAGES.length - 1 ? finish() : jump(step + 1, true)}>
            {editing ? "Save changes" : step === STAGES.length - 1 ? "Open my workspace" : "Continue"}<ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </footer>
      {!editing && <p className="jp-footnote">These are starting preferences, not commitments. Quick finish uses the original defaults for all six stages.</p>}
    </section>
  );
}
