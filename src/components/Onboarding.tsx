import {isTopDialog,lockDialogScroll} from "./dialog-stack";
import { EmbeddedSetup, useExit } from "./SetupFrame";
import { workspaceStorage } from "../account/storage";
import { useContext, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  Clock3,
  Code2,
  GraduationCap,
  Heart,
  Lightbulb,
  Loader2,
  Palette,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import type { CareerPath, Interest, Profile } from "../../shared/types";

export function Modal({
  children,
  onClose,
  label,
  wide = false,
}: {
  children: React.ReactNode;
  onClose: () => void;
  label: string;
  wide?: boolean;
}) {
  const embedded = useContext(EmbeddedSetup);
  const {leaving,close} = useExit(onClose);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (embedded) return;
    const before = document.activeElement as HTMLElement | null;
    const releaseScroll=lockDialogScroll();
    const timer = setTimeout(
      () =>
        ref.current
          ?.querySelector<HTMLElement>('input,button,[tabindex="0"]')
          ?.focus(),
      30,
    );
    const key = (event: KeyboardEvent) => {
      if(!isTopDialog(ref.current))return;
      if (event.key === "Escape") close();
      if (event.key === "Tab") {
        const list = Array.from(
          ref.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled),input,select,textarea,[tabindex="0"]',
          ) || [],
        ).filter(el=>el.getClientRects().length>0 && !el.closest("[inert],[hidden]"));
        const first = list[0],
          last = list[list.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", key);
      releaseScroll();
      if(before?.isConnected && (!document.querySelector('[role="dialog"][aria-modal="true"]') || before.closest('[role="dialog"]')))before.focus({preventScroll:true});
    };
  }, [close,embedded]);
  if (embedded) return <section className={`setup-sheet modal ${wide ? "wide-modal" : ""}`} aria-label={label}>{children}</section>;
  return (
    <div
      className="modal-backdrop" data-leaving={leaving || undefined}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`modal ${wide ? "wide-modal" : ""}`}
      >
        <button
          className="modal-close icon-button"
          aria-label="Close dialog"
          onClick={close}
        >
          <X size={20} />
        </button>
        {children}
      </div>
    </div>
  );
}

type InterestOption = {
  value: Interest;
  title: string;
  subtitle: string;
  Icon: typeof Code2;
  color: string;
};

const interestOptions: InterestOption[] = [
  {
    value: "ai",
    title: "apps & AI",
    subtitle: "Make useful apps and experiment with artificial intelligence.",
    Icon: Sparkles,
    color: "violet",
  },
  {
    value: "design",
    title: "websites & design",
    subtitle: "Shape clear, welcoming digital experiences.",
    Icon: Palette,
    color: "coral",
  },
  {
    value: "data",
    title: "data & numbers",
    subtitle: "Find patterns and tell the story behind them.",
    Icon: BarChart3,
    color: "cyan",
  },
  {
    value: "media",
    title: "content & media",
    subtitle: "Tell stories through writing, video, audio, or digital media.",
    Icon: Sparkles,
    color: "magenta",
  },
  {
    value: "teaching",
    title: "teaching & helping people",
    subtitle: "Explain ideas and help people or communities grow.",
    Icon: GraduationCap,
    color: "emerald",
  },
  {
    value: "business",
    title: "business & money",
    subtitle: "Understand money, organisations, and useful ideas.",
    Icon: BarChart3,
    color: "amber",
  },
  {
    value: "science",
    title: "science & research",
    subtitle: "Ask careful questions and learn from evidence.",
    Icon: Lightbulb,
    color: "cyan",
  },
  {
    value: "robotics",
    title: "hardware/robots",
    subtitle: "Make and test things that work in the physical world.",
    Icon: Code2,
    color: "lime",
  },
  {
    value: "law",
    title: "law & public service",
    subtitle: "Explore rules, rights, and how public services help people.",
    Icon: ShieldCheck,
    color: "sky",
  },
  {
    value: "arts",
    title: "arts & performance",
    subtitle: "Create, perform, and express ideas in your own way.",
    Icon: Palette,
    color: "pink",
  },
  {
    value: "unsure",
    title: "Not sure",
    subtitle: "That’s a fine place to start. We can explore together.",
    Icon: Lightbulb,
    color: "violet",
  },
];

const stages = [
  "Class 10",
  "Class 11-12",
  "College year 1",
  "College year 2",
  "College year 3",
  "College year 4",
  "Recent graduate",
];
const stageNotes: Record<string, string> = {
  "Class 10": "Explore interests early and see which Class 11–12 streams fit best.",
  "Class 11-12": "Connect your current stream to degrees, diplomas, and starter projects.",
  "College year 1": "Build strong foundation skills and explore career directions.",
  "College year 2": "Start small portfolio projects, hackathons, and club roles.",
  "College year 3": "Target internships, real-world builds, and resume readiness.",
  "College year 4": "Focus on placements, interviews, and full-time job applications.",
  "Recent graduate": "Polish your portfolio, close key skill gaps, and land your first role.",
};
const streams = [
  "MPC",
  "BiPC",
  "Science",
  "Commerce",
  "Arts / Humanities",
  "Vocational / diploma",
  "Other / still deciding",
];
const streamNotes: Record<string, string> = {
  MPC: "Maths, Physics & Chemistry — great for engineering, tech, data & design.",
  BiPC: "Biology, Physics & Chemistry — fits medicine, biotech, health & life sciences.",
  Science: "General science track — keeps tech, research, and healthcare open.",
  Commerce: "Business, economics & accounts — fits finance, product, marketing & law.",
  "Arts / Humanities": "Writing, society, design & law — fits media, UX, teaching & policy.",
  "Vocational / diploma": "Hands-on technical or applied skills — fast path to real projects.",
  "Other / still deciding": "Totally fine! We will suggest flexible, beginner-friendly paths.",
};
const branches = [
  "Computer science / CSE",
  "Information technology",
  "Electronics / ECE",
  "Electrical",
  "Mechanical",
  "Civil",
  "Arts & humanities",
  "Commerce & management",
  "Science & research",
  "Law & public service",
  "Health & life sciences",
  "Design & media",
  "Education & social sciences",
  "Other / not listed",
];
const subjects = [
  "Math",
  "Physics",
  "Computer science",
  "Biology",
  "Business studies",
  "Art & design",
  "English & writing",
  "Still exploring",
];
const strengths = [
  "Solving puzzles",
  "Explaining ideas",
  "Making things",
  "Noticing details",
  "Being creative",
  "Working with people",
  "Sticking with a challenge",
  "Still discovering",
];
const confusions = [
  "Choosing a direction",
  "What to learn first",
  "Finding projects to try",
  "Staying consistent",
  "Explaining my skills",
  "Finding internships or opportunities",
];
const confusionNotes: Record<string, string> = {
  "Choosing a direction": "Compare 3 clear career matches with zero pressure.",
  "What to learn first": "Get a step-by-step beginner roadmap and daily 20-min plan.",
  "Finding projects to try": "Pick small weekend builds you can show on a portfolio.",
  "Staying consistent": "Break work into bite-sized weekly tasks with reminders.",
  "Explaining my skills": "Draft a resume summary, bio, and practice interviews.",
  "Finding internships or opportunities": "Spot hackathons, scholarships, workshops, and roles.",
};

type QuizQuestion = { scenario: string; options: string[] };
const quizQuestions: QuizQuestion[] = [
  {
    scenario:
      "A friend asks you to help with a club sign-up page. What sounds fun to try first?",
    options: [
      "Make the page look clear",
      "Write the code behind it",
      "Ask people what they need",
    ],
  },
  {
    scenario: "An app you use is confusing. What would you be curious to do?",
    options: [
      "Sketch a simpler screen",
      "Work out how it was built",
      "Look for patterns in feedback",
    ],
  },
  {
    scenario:
      "Your class has a pile of survey answers. Which small task would you pick?",
    options: [
      "Sort the answers and spot trends",
      "Make a friendly summary",
      "Build a tool to organize them",
    ],
  },
  {
    scenario:
      "A community group wants to save time each week. Where might you start?",
    options: [
      "Automate a repeated task",
      "Talk with the people doing it",
      "Design a better process",
    ],
  },
  {
    scenario:
      "You get a free afternoon to learn something new. What pulls you in?",
    options: [
      "Make a tiny game",
      "Try a science or health question",
      "Explore how devices work",
    ],
  },
  {
    scenario:
      "A team has an idea but does not know what to make first. What would you enjoy?",
    options: [
      "Choose one useful first feature",
      "Create a quick visual concept",
      "Test the idea with people",
    ],
  },
  {
    scenario:
      "A website has a security warning. What would you want to understand?",
    options: [
      "How to protect its users",
      "How its technology works",
      "How to explain the risk clearly",
    ],
  },
  {
    scenario:
      "A small robot follows the wrong path. Which part would you investigate?",
    options: [
      "Its code and logic",
      "Its sensors and hardware",
      "The route and the data",
    ],
  },
  {
    scenario:
      "You are sharing a project with classmates. What role feels natural today?",
    options: [
      "Build a working demo",
      "Tell the story with visuals",
      "Coordinate ideas and next steps",
    ],
  },
  {
    scenario:
      "Imagine a first project you would feel proud to finish. What might it do?",
    options: [
      "Help someone solve a real problem",
      "Make something playful or beautiful",
      "Reveal a useful pattern or insight",
    ],
  },
];

function stageFromLevel(level: string): string {
  const value = level.toLowerCase();
  if (value.includes("class 10") || value.includes("10th")) return "Class 10";
  if (
    value.includes("class 11") ||
    value.includes("class 12") ||
    value.includes("11th") ||
    value.includes("12th")
  ) {
    return "Class 11-12";
  }
  if (value.includes("graduate") || value.includes("grad"))
    return "Recent graduate";
  const match = value.match(/(1st|first|2nd|second|3rd|third|4th|fourth)/);
  if (match) {
    const year = match[1];
    const number =
      year === "1st" || year === "first"
        ? 1
        : year === "2nd" || year === "second"
          ? 2
          : year === "3rd" || year === "third"
            ? 3
            : 4;
    return `College year ${number}`;
  }
  return stages.includes(level) ? level : "";
}

function initialProfile(value?: Profile | null): Profile {
  if (!value) {
    return {
      name: "",
      level: "",
      interest: "unsure",
      hours: 8,
      confusion: "",
      interests: [],
      subjects: [],
      strengths: [],
      confusions: [],
      stream: "",
      streamOther: "",
      branch: "",
      branchOther: "",
      quizAnswers: [],
    };
  }
  const interests = value.interests?.length
    ? [...value.interests]
    : [value.interest];
  const selectedConfusions = value.confusions?.length
    ? [...value.confusions]
    : value.confusion
      ? [value.confusion]
      : [];
  const branchFromLegacyLevel =
    value.level.match(/\b(CSE|ECE|IT)\b/i)?.[0] ?? "";
  return {
    ...value,
    level: stageFromLevel(value.level),
    interest: interests[0] ?? value.interest,
    interests,
    confusion: selectedConfusions[0] ?? value.confusion,
    confusions: selectedConfusions,
    subjects: value.subjects ? [...value.subjects] : [],
    strengths: value.strengths ? [...value.strengths] : [],
    stream: value.stream ?? "",
    streamOther: value.streamOther ?? "",
    branch: value.branch ?? branchFromLegacyLevel,
    branchOther: value.branchOther ?? "",
    quizAnswers: value.quizAnswers ? [...value.quizAnswers] : [],
  };
}

function submitReady(profile: Profile): boolean {
  return Boolean(
    profile.name.trim() &&
      profile.level &&
      profile.interests?.length &&
      profile.confusions?.length,
  );
}

export default function Onboarding({
  onClose,
  onSubmit,
  busy,
  initialProfile: startingProfile,
  initialStep=0, accountName="", editing=false,
}: {
  onClose: () => void;
  onSubmit: (profile: Profile) => void;
  busy: boolean;
  initialProfile?: Profile | null;
  initialStep?: number; accountName?: string; editing?: boolean;
}) {
  const embedded = useContext(EmbeddedSetup);
  const [draft] = useState(() => { if (!embedded) return null; try { return JSON.parse(workspaceStorage.getItem("careeros.setup.v1") || "null") as {profile?:Profile,step?:number}|null; } catch {return null;} });
  const [step, setStep] = useState(Math.max(0,Math.min(4, (embedded ? draft?.step : initialStep) || 0)));
  const [profile, setProfile] = useState<Profile>(() => {
    const value=initialProfile(startingProfile || draft?.profile);
    return {...value,name:value.name || accountName};
  });
  useEffect(()=>{if(embedded)workspaceStorage.setItem("careeros.setup.v1",JSON.stringify({step,profile}));},[embedded,step,profile]);
  const [quizQuestion, setQuizQuestion] = useState<number | null>(null);
  const patch = (data: Partial<Profile>) =>
    setProfile((current) => ({ ...current, ...data }));
  const selectedInterests = profile.interests ?? [];
  const selectedConfusions = profile.confusions ?? [];
  const quizAnswers = profile.quizAnswers ?? [];
  const hasRequiredAnswers = submitReady(profile);

  const finish = () => {
    if (busy || !hasRequiredAnswers) return;
    const interests = profile.interests?.length
      ? profile.interests
      : [profile.interest];
    const selected = profile.confusions?.length
      ? profile.confusions
      : [profile.confusion];
    const completedAnswers = (profile.quizAnswers ?? []).filter(Boolean);
    const result: Profile = {
      ...profile,
      name: profile.name.trim(),
      interests,
      interest: interests[0] ?? profile.interest,
      confusions: selected,
      confusion: selected[0] ?? profile.confusion,
    };
    if (completedAnswers.length) result.quizAnswers = completedAnswers;
    else delete result.quizAnswers;
    onSubmit(result);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (quizQuestion !== null) {
      if (!quizAnswers[quizQuestion]) return;
      if (quizQuestion < quizQuestions.length - 1)
        setQuizQuestion(quizQuestion + 1);
      else finish();
      return;
    }
    if (editing && hasRequiredAnswers) { finish(); return; }
    if (step < 4) setStep(step + 1);
    else finish();
  };

  const canContinue =
    quizQuestion !== null
      ? Boolean(quizAnswers[quizQuestion])
      : step === 0
        ? Boolean(
            profile.name.trim() &&
              profile.level &&
              (profile.level !== "Class 11-12" || profile.stream),
          )
        : step === 1
          ? selectedInterests.length > 0
          : step === 4
            ? selectedConfusions.length > 0
            : true;

  const toggleInterest = (value: Interest) => {
    const current = selectedInterests;
    let next: Interest[];
    if (current.includes(value))
      next = current.filter((item) => item !== value);
    else if (value === "unsure") next = ["unsure"];
    else if (current.includes("unsure")) next = [value];
    else if (current.length < 3) next = [...current, value];
    else return;
    patch({ interests: next, interest: next[0] ?? profile.interest });
  };

  const toggleChip = (
    field: "subjects" | "strengths" | "confusions",
    value: string,
  ) => {
    const current = profile[field] ?? [];
    const next = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value];
    patch(
      field === "confusions"
        ? { confusions: next, confusion: next[0] ?? "" }
        : { [field]: next },
    );
  };

  const goBack = () => {
    if (quizQuestion !== null) {
      if (quizQuestion === 0) setQuizQuestion(null);
      else setQuizQuestion(quizQuestion - 1);
    } else if (step > 0) setStep(step - 1);
  };

  const stepTitles = [
    "Where are you starting from?",
    "What catches your interest?",
    "What feels familiar to you?",
    "How much time feels doable?",
    "What feels unclear right now?",
  ];
  const stepIntros = [
    "Step 1 of 5 · Tell us your current class or year so every skill and task matches your level.",
    "Step 2 of 5 · Tap 1 to 3 topics that sound fun — even 1 pick unlocks Step 3 right away.",
    "Step 3 of 5 · Optional quick check of subjects and strengths so your projects feel personal.",
    "Step 4 of 5 · Set a comfortable weekly time budget so CareerOS never overloads your schedule.",
    "Step 5 of 5 · Pick what you want clarity on first — we will tailor your map and tasks to it.",
  ];

  return (
    <Modal onClose={onClose} label="Build your starting profile">
      <div className="modal-icon coral">
        <GraduationCap size={25} />
      </div>
      <span className="eyebrow">
        {quizQuestion === null
          ? `A LITTLE ABOUT YOU · ${step + 1} OF 5`
          : `OPTIONAL DEEPER QUIZ · ${quizQuestion + 1} OF ${quizQuestions.length}`}
      </span>
      <h2>
        {quizQuestion === null
          ? stepTitles[step]
          : "A small what-would-you-do?"}
      </h2>
      <p className="modal-intro">
        {quizQuestion === null
          ? stepIntros[step]
          : "There are no right answers. Choose what you would be most curious to try."}
      </p>
      {editing && quizQuestion === null && step === 0 && (
        <p className="edit-warning">
          Your current answers are filled in. Switching paths keeps your saved
          path snapshots, completed progress, weekly tasks, and Nox chat.
          Nothing is replaced or deleted.
        </p>
      )}
      <ol className="onboarding-progress" aria-label="Profile setup progress">
        {stepTitles.map((title, index) => (
          <li key={title}>
            <button type="button" className={`setup-step-tab ${index===step?'current':''}`} aria-current={index===step?'step':undefined} disabled={!editing && index>step} onClick={()=>{setQuizQuestion(null);setStep(index);}} aria-label={`Step ${index+1}: ${title}`}>
              <span>{String(index+1).padStart(2,'0')}</span><b>{['About you','Interests','Strengths','Pace','Goals'][index]}</b>
            </button>
          </li>
        ))}
      </ol>
      {quizQuestion !== null && (
        <ol
          className="deeper-quiz-progress"
          aria-label={`Question ${quizQuestion + 1} of 10`}
        >
          {quizQuestions.map((question, index) => (
            <li
              key={question.scenario}
              className={index <= quizQuestion ? "active" : ""}
            />
          ))}
        </ol>
      )}
      <form onSubmit={handleSubmit}>
        {quizQuestion === null && step === 0 && (
          <div className="onboarding-question">
            <label className="onboarding-field">
              <span>What should we call you?</span>
              <input
                value={profile.name}
                onChange={(event) => patch({ name: event.target.value })}
                placeholder="Your first name"
                autoComplete="given-name"
                maxLength={40}
                required
              />
            </label>
            <label className="onboarding-field">
              <span>Where are you in your journey?</span>
              <select
                value={profile.level}
                onChange={(event) => {
                  const level = event.target.value;
                  patch({
                    level,
                    stream:
                      level === "Class 11-12" ? (profile.stream ?? "") : "",
                    streamOther:
                      level === "Class 11-12"
                        ? (profile.streamOther ?? "")
                        : "",
                    branch:
                      level.startsWith("College year") ||
                      level === "Recent graduate"
                        ? (profile.branch ?? "")
                        : "",
                    branchOther:
                      level.startsWith("College year") ||
                      level === "Recent graduate"
                        ? (profile.branchOther ?? "")
                        : "",
                  });
                }}
                required
              >
                <option value="" disabled>
                  Choose the closest fit
                </option>
                {stages.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
              </select>
              {profile.level && stageNotes[profile.level] && (
                <small className="option-explain-note">
                  {stageNotes[profile.level]}
                </small>
              )}
            </label>
            {profile.level === "Class 11-12" && (
              <label className="onboarding-field">
                <span>Which stream are you in?</span>
                <select
                  value={profile.stream ?? ""}
                  onChange={(event) =>
                    patch({
                      stream: event.target.value,
                      streamOther:
                        event.target.value === "Other / still deciding"
                          ? (profile.streamOther ?? "")
                          : "",
                    })
                  }
                  required
                >
                  <option value="" disabled>
                    Choose a stream
                  </option>
                  {streams.map((stream) => (
                    <option key={stream}>{stream}</option>
                  ))}
                </select>
                {profile.stream && streamNotes[profile.stream] && (
                  <small className="option-explain-note">
                    {streamNotes[profile.stream]}
                  </small>
                )}
                {profile.stream === "Other / still deciding" && (
                  <input
                    value={profile.streamOther ?? ""}
                    onChange={(event) =>
                      patch({ streamOther: event.target.value })
                    }
                    placeholder="Add your stream or subjects (optional)"
                    aria-label="Other stream or subjects"
                    maxLength={100}
                  />
                )}
              </label>
            )}
            {(profile.level.startsWith("College year") ||
              profile.level === "Recent graduate") && (
              <label className="onboarding-field">
                <span>
                  Branch or field <small>(optional)</small>
                </span>
                <select
                  value={profile.branch ?? ""}
                  onChange={(event) => patch({ branch: event.target.value })}
                >
                  <option value="">Choose a branch or field (optional)</option>
                  {branches.map((branch) => (
                    <option key={branch}>{branch}</option>
                  ))}
                </select>
                <input
                  value={profile.branchOther ?? ""}
                  onChange={(event) =>
                    patch({ branchOther: event.target.value })
                  }
                  placeholder="Add your branch or field in your own words (optional)"
                  aria-label="Branch or field in your own words"
                  maxLength={100}
                />
              </label>
            )}
            <p className="privacy-note">
              <ShieldCheck size={16} /> Just for your plan. No account, no
              pressure.
            </p>
          </div>
        )}

        {quizQuestion === null && step === 1 && (
          <fieldset className="onboarding-question">
            <legend className="onboarding-field-legend">
              What sounds interesting?
            </legend>
            <div className="onboarding-step2-guide">
              <p className="onboarding-selection-hint">
                <strong>{selectedInterests.length} of 3 selected</strong>
                {selectedInterests.length === 0
                  ? " — Tap any 1 card below to unlock Step 3."
                  : selectedInterests.length >= 3
                    ? " — Max 3 picked! Tap a highlighted card to swap, or click Continue to Step 3 below."
                    : " — Looking good! Pick more or click Continue to Step 3 below."}
              </p>
              {selectedInterests.length === 0 && (
                <button
                  type="button"
                  className="ghost-button step2-quick-btn"
                  onClick={() => toggleInterest("unsure")}
                >
                  Not sure yet — pick for me
                </button>
              )}
            </div>
            <div className="interest-options">
              {interestOptions.map(
                ({ value, title, subtitle, Icon, color }) => {
                  const selected = selectedInterests.includes(value);
                  const limitReached =
                    selectedInterests.length >= 3 && !selected;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={selected}
                      disabled={limitReached}
                      className={`interest-option ${selected ? "selected" : ""}`}
                      onClick={() => toggleInterest(value)}
                    >
                      <span className={`option-icon ${color}`}>
                        <Icon size={21} />
                      </span>
                      <span>
                        <strong>{title}</strong>
                        <small>{subtitle}</small>
                      </span>
                      {selected && <Check size={17} aria-hidden="true" />}
                    </button>
                  );
                },
              )}
            </div>
          </fieldset>
        )}

        {quizQuestion === null && step === 2 && (
          <div className="onboarding-question">
            <fieldset className="onboarding-chip-group">
              <legend>
                Which subjects do you enjoy or know a little about?
              </legend>
              <div className="onboarding-chips">
                {subjects.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`onboarding-chip ${(profile.subjects ?? []).includes(item) ? "selected" : ""}`}
                    aria-pressed={(profile.subjects ?? []).includes(item)}
                    onClick={() => toggleChip("subjects", item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset className="onboarding-chip-group">
              <legend>What are some strengths you bring?</legend>
              <div className="onboarding-chips">
                {strengths.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`onboarding-chip ${(profile.strengths ?? []).includes(item) ? "selected" : ""}`}
                    aria-pressed={(profile.strengths ?? []).includes(item)}
                    onClick={() => toggleChip("strengths", item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        )}

        {quizQuestion === null && step === 3 && (
          <fieldset className="onboarding-question">
            <legend className="onboarding-field-legend">
              How many hours can you give each week?
            </legend>
            <div className="hours-options">
              {[4, 8, 12].map((hours) => (
                <button
                  key={hours}
                  type="button"
                  className={profile.hours === hours ? "selected" : ""}
                  aria-pressed={profile.hours === hours}
                  onClick={() => patch({ hours })}
                >
                  <Clock3 size={18} />
                  <strong>{hours} hours / week</strong>
                  <small>
                    {hours === 4
                      ? "~35 min/day · Easy & steady alongside exams"
                      : hours === 8
                        ? "~1 hr/day · Balanced learning + mini-project"
                        : "~1.5+ hr/day · Deep project & hackathon pace"}
                  </small>
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {quizQuestion === null && step === 4 && (
          <div className="onboarding-question">
            <fieldset className="onboarding-chip-group">
              <legend>What would you like a little help figuring out?</legend>
              <p className="onboarding-selection-hint">
                Choose all that feel relevant.
              </p>
              <div className="onboarding-chips">
                {confusions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`onboarding-chip onboarding-chip-explained ${(profile.confusions ?? []).includes(item) ? "selected" : ""}`}
                    aria-pressed={(profile.confusions ?? []).includes(item)}
                    onClick={() => toggleChip("confusions", item)}
                  >
                    <strong>{item}</strong>
                    <small>{confusionNotes[item]}</small>
                  </button>
                ))}
              </div>
            </fieldset>
            <section
              className="deeper-quiz-invite"
              aria-label="Optional deeper quiz"
            >
              <div>
                <strong>Want a more personal starting point?</strong>
                <p>
                  Try 10 quick, optional scenarios. You can skip them at any
                  time.
                </p>
              </div>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setQuizQuestion(0)}
              >
                Try the deeper quiz <ArrowRight size={15} />
              </button>
            </section>
          </div>
        )}

        {quizQuestion !== null && (
          <fieldset className="onboarding-question deeper-quiz-question">
            <legend className="onboarding-field-legend">
              {quizQuestions[quizQuestion].scenario}
            </legend>
            <div className="onboarding-quiz-options">
              {quizQuestions[quizQuestion].options.map((answer) => (
                <button
                  key={answer}
                  type="button"
                  className={
                    quizAnswers[quizQuestion] === answer ? "selected" : ""
                  }
                  aria-pressed={quizAnswers[quizQuestion] === answer}
                  onClick={() => {
                    const answers = [...quizAnswers];
                    answers[quizQuestion] = answer;
                    patch({ quizAnswers: answers });
                  }}
                >
                  <span>{answer}</span>
                  {quizAnswers[quizQuestion] === answer && (
                    <Check size={17} aria-hidden="true" />
                  )}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <div className="onboarding-actions sticky-onboarding-actions">
          {step > 0 || quizQuestion !== null ? (
            <button
              className="text-button"
              type="button"
              onClick={goBack}
              disabled={busy}
            >
              <ArrowLeft size={15} /> Back
            </button>
          ) : (
            <span className="subtle">
              <Heart size={13} /> Your pace. Your path.
            </span>
          )}
          <button
            className="primary-button"
            type="submit"
            disabled={busy || !canContinue || (editing && !hasRequiredAnswers)}
          >
            {busy ? (
              <>
                <Loader2 size={17} className="spin" /> Finding your fit…
              </>
            ) : (
              <>
                {quizQuestion !== null
                  ? quizQuestion === quizQuestions.length - 1
                    ? "Use my answers"
                    : "Next scenario"
                  : editing ? "Save changes" : step === 4
                    ? "Find my paths"
                    : `Continue to Step ${step + 2}`}
                <ArrowRight size={17} />
              </>
            )}
          </button>
        </div>
        {quizQuestion !== null && (
          <button
            className="onboarding-skip-quiz"
            type="button"
            onClick={finish}
            disabled={busy || !hasRequiredAnswers}
          >
            Skip the quiz and finish setup
          </button>
        )}
      </form>
    </Modal>
  );
}

const interestKeywords: Record<Interest, string[]> = {
  ai: [
    "ai",
    "automation",
    "machine learning",
    "artificial intelligence",
    "app",
    "software",
  ],
  software: ["software", "app", "coding", "code", "developer", "programming"],
  design: ["design", "website", "web", "visual", "ui", "ux", "interface"],
  data: ["data", "number", "analytics", "analysis", "pattern"],
  cybersecurity: ["security", "cyber", "protect", "privacy"],
  games: ["game", "interactive", "play", "animation"],
  robotics: ["robot", "hardware", "device", "embedded", "engineering", "maker"],
  business: [
    "business",
    "product",
    "customer",
    "market",
    "money",
    "finance",
    "accounting",
  ],
  health: ["health", "science", "medical", "biology", "research"],
  "social-impact": [
    "community",
    "people",
    "social",
    "impact",
    "help",
    "education",
    "public service",
  ],
  media: [
    "content",
    "media",
    "creator",
    "video",
    "film",
    "writing",
    "journalism",
    "story",
  ],
  teaching: [
    "teach",
    "teacher",
    "learning",
    "education",
    "help",
    "community",
    "people",
  ],
  science: [
    "science",
    "research",
    "biology",
    "chemistry",
    "physics",
    "climate",
    "laboratory",
  ],
  law: [
    "law",
    "legal",
    "policy",
    "public service",
    "rights",
    "civic",
    "government",
  ],
  arts: [
    "arts",
    "visual arts",
    "performance",
    "perform",
    "music",
    "theatre",
    "creative",
    "animation",
  ],
  unsure: [],
};

function containsInterestKeyword(text: string, keyword: string): boolean {
  return keyword.length <= 3
    ? new RegExp(`\\b${keyword}\\b`, "i").test(text)
    : text.includes(keyword);
}

function fitSignal(path: CareerPath, profile: Profile) {
  const text = [path.title, path.subtitle, path.fit, ...path.tags]
    .join(" ")
    .toLowerCase();
  const interests = profile.interests?.length
    ? profile.interests
    : [profile.interest];
  const interestOverlaps = interests.filter((interest) =>
    interestKeywords[interest].some((keyword) =>
      containsInterestKeyword(text, keyword),
    ),
  ).length;
  const extraClues = [
    ...(profile.subjects ?? []),
    ...(profile.strengths ?? []),
    ...(profile.quizAnswers ?? []),
  ].filter(
    (clue) =>
      clue.trim().length > 2 && text.includes(clue.trim().toLowerCase()),
  ).length;
  const overlaps = interestOverlaps + extraClues;
  if (overlaps > 1) return { label: "Several interest echoes", width: "82%" };
  if (overlaps === 1) return { label: "An interest echo", width: "62%" };
  return { label: "An open possibility", width: "42%" };
}

export function PathChoices({
  paths,
  profile,
  onPick,
  onClose,
  busy,
  onExploreMore,
}: {
  paths: CareerPath[];
  profile: Profile;
  onPick: (path: CareerPath) => void;
  onClose: () => void;
  busy: boolean;
  onExploreMore?: () => void;
}) {
  return (
    <Modal onClose={onClose} label="Choose your career path" wide>
      <span className="eyebrow coral-text">
        <Sparkles size={14} /> POSSIBILITIES, NOT PRESSURE
      </span>
      <h2>Three directions. One starting point.</h2>
      <p className="modal-intro">
        {profile.name}, these are ideas to explore based on what you shared.
        Choose one to begin; it is not a promise or a permanent decision.
      </p>
      <div className="path-choices">
        {paths.slice(0, 3).map((path, index) => {
          const signal = fitSignal(path, profile);
          return (
            <article className="path-card coral" key={path.id}>
              <div className="path-card-top">
                <span className="option-icon coral">
                  {index === 0 ? (
                    <Code2 size={25} />
                  ) : index === 1 ? (
                    <Palette size={25} />
                  ) : (
                    <BarChart3 size={25} />
                  )}
                </span>
                {index === 0 && (
                  <span className="path-match">A PLACE TO START</span>
                )}
              </div>
              <h3>{path.title}</h3>
              <p>{path.subtitle}</p>
              <div className="tags">
                {path.tags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
              <div className="path-fit-hypothesis">
                <div className="path-fit-label">
                  <span>Interest fit · early hunch</span>
                  <strong>{signal.label}</strong>
                </div>
                <div className="path-fit-track" aria-hidden="true">
                  <span style={{ width: signal.width }} />
                </div>
                <small>
                  Only a conversation starter, not a measured score.
                </small>
              </div>
              <div className="path-reason">
                <span>
                  <Heart size={14} /> Why this might fit
                </span>
                <p>{path.fit}</p>
              </div>
              <div className="path-quick-facts">
                <h4>A possible first step</h4>
                <dl>
                  <div>
                    <dt>Time to start</dt>
                    <dd>
                      A tiny try-out this week; allow about 2–4 focused hours.
                    </dd>
                  </div>
                  <div>
                    <dt>Difficulty</dt>
                    <dd>Beginner-sized if you start with a guided example.</dd>
                  </div>
                  <div>
                    <dt>Growth outlook</dt>
                    <dd>
                      Some skills can transfer across roles; opportunities vary.
                    </dd>
                  </div>
                </dl>
                <small>
                  These are planning ideas, not guarantees or job-market
                  measurements.
                </small>
              </div>
              <details className="path-details">
                <summary>Explore details</summary>
                <div className="path-details-content">
                  <p>
                    <strong>One way to test this path:</strong> pick a small
                    project connected to “{path.title}” and notice which part
                    you enjoy doing.
                  </p>
                  <p>
                    <strong>A trade-off to keep in mind:</strong>{" "}
                    {path.tradeoff}
                  </p>
                  {(profile.level === "Class 10" ||
                    profile.level === "Class 11-12") && (
                    <p>
                      <strong>Study routes to explore:</strong> After Class 10,
                      compare MPC (maths/physics), BiPC (biology), Commerce,
                      Arts/Humanities, and vocational or diploma courses based
                      on what you enjoy. In Class 11–12, check relevant degree
                      and diploma options and entrance requirements. Subject
                      combinations and eligibility vary by institution and
                      exam—verify current rules on official sources and with a
                      teacher or counsellor before deciding.
                    </p>
                  )}
                </div>
              </details>
              <button
                type="button"
                className={index === 0 ? "primary-button" : "secondary-button"}
                disabled={busy}
                onClick={() => onPick(path)}
              >
                {busy ? (
                  <Loader2 className="spin" size={16} />
                ) : (
                  <>
                    Pick This Path <ArrowRight size={16} />
                  </>
                )}
              </button>
            </article>
          );
        })}
      </div>
      <div className="path-choices-actions">
        <button
          type="button"
          className="secondary-button"
          onClick={() => onExploreMore?.()}
          disabled={busy || !onExploreMore}
        >
          Show more paths <ArrowRight size={16} />
        </button>
      </div>
      <div className="privacy-note">
        <CompassNote /> Your first choice isn’t forever. It’s just a way to
        begin.
      </div>
    </Modal>
  );
}

function CompassNote() {
  return <Sparkles size={15} />;
}
