import { workspaceStorage } from "../account/storage";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  GraduationCap,
  Linkedin,
  Lightbulb,
  Plus,
  Save,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import type {
  CareerPath,
  Color,
  Interest,
  MapNode,
  Profile,
} from "../../shared/types";
import { PALETTE } from "../experience";
import { resultLabel, type LiveResult } from "../live-api";
import LiveStatus from "./LiveStatus";

const colorValues = PALETTE;

const paletteStyle = {
  "--identity-accent": colorValues.pink,
  "--jobs-color-coral": colorValues.coral,
  "--jobs-color-emerald": colorValues.emerald,
  "--jobs-color-amber": colorValues.amber,
  "--jobs-color-violet": colorValues.violet,
  "--jobs-color-cyan": colorValues.cyan,
  "--jobs-color-pink": colorValues.pink,
  "--jobs-color-lime": colorValues.lime,
  "--jobs-color-sky": colorValues.sky,
  "--jobs-color-magenta": colorValues.magenta,
} as CSSProperties;

const interestNames: Record<Interest, string> = {
  ai: "AI",
  design: "design",
  data: "data",
  unsure: "different areas",
  software: "software",
  cybersecurity: "cybersecurity",
  games: "games",
  robotics: "robotics",
  business: "business",
  health: "health",
  "social-impact": "social impact",
  media: "content and media",
  teaching: "teaching",
  science: "science and research",
  law: "law and public service",
  arts: "arts and performance",
};

function storageKey(
  area: "identity-studio" | "internship-tracker",
  name: string,
) {
  const studentKey = name.trim().toLocaleLowerCase().slice(0, 80) || "student";
  return `careeros:${area}:v1:${encodeURIComponent(studentKey)}`;
}

function readLocal<T>(
  key: string,
  fallback: T,
  isValid: (value: unknown) => value is T,
): T {
  if (typeof window === "undefined") return fallback;
  try {
    const saved = workspaceStorage.getItem(key);
    if (!saved) return fallback;
    const parsed: unknown = JSON.parse(saved);
    return isValid(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function saveLocal<T>(key: string, value: T): boolean {
  if (typeof window === "undefined") return false;
  try {
    workspaceStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** Keep saved work bound to a student, not to a path/profile snapshot. */
function useLocalValue<T>(
  key: string,
  fallback: T,
  isValid: (value: unknown) => value is T,
) {
  const [record, setRecord] = useState<{ key: string; value: T }>(() => ({
    key,
    value: readLocal(key, fallback, isValid),
  }));
  const value = record.key === key ? record.value : fallback;

  useEffect(() => {
    if (record.key !== key)
      setRecord({ key, value: readLocal(key, fallback, isValid) });
  }, [fallback, isValid, key, record.key]);

  useEffect(() => {
    if (record.key === key) saveLocal(key, record.value);
  }, [key, record]);

  const setValue = useCallback(
    (update: T | ((previous: T) => T)) => {
      setRecord((previous) => {
        const current = previous.key === key ? previous.value : fallback;
        const next =
          typeof update === "function"
            ? (update as (value: T) => T)(current)
            : update;
        return { key, value: next };
      });
    },
    [fallback, key],
  );
  return [value, setValue] as const;
}

interface IdentityDraft {
  focus: string;
  education: string;
  skills: string;
  experience: string;
  summary: string;
  headline: string;
  about: string;
  /** Null means: keep displaying the parent-provided, real project list. */
  projectOverride: string | null;
  portfolio: Record<string, boolean>;
  interviewIndex: number;
  interviewAnswer: string;
  interviewFeedback: string;
}

const portfolioSteps = [
  { id: "choose", text: "Choose one project you are comfortable sharing." },
  {
    id: "explain",
    text: "Write what you did, what you learned, and what you would improve.",
  },
  {
    id: "organize",
    text: "Put your project notes and files somewhere you can find them.",
  },
  {
    id: "review",
    text: "Ask someone you trust to review the project description.",
  },
];

function isIdentityDraft(value: unknown): value is IdentityDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Partial<IdentityDraft>;
  return (
    typeof draft.focus === "string" &&
    typeof draft.education === "string" &&
    typeof draft.skills === "string" &&
    typeof draft.experience === "string" &&
    typeof draft.summary === "string" &&
    typeof draft.headline === "string" &&
    typeof draft.about === "string" &&
    (typeof draft.projectOverride === "string" ||
      draft.projectOverride === null) &&
    !!draft.portfolio &&
    typeof draft.portfolio === "object" &&
    typeof draft.interviewIndex === "number" &&
    typeof draft.interviewAnswer === "string" &&
    typeof draft.interviewFeedback === "string"
  );
}

function interestCopy(profile: Profile) {
  const interests = profile.interests?.length
    ? profile.interests
    : [profile.interest];
  return Array.from(new Set(interests.map((item) => interestNames[item]))).join(
    ", ",
  );
}

function makeIdentityDraft(profile: Profile, path: CareerPath): IdentityDraft {
  const interests = interestCopy(profile);
  const study = profile.level.trim() || "student";
  const firstFocus = path.tags[0] || interests || "learning new skills";
  return {
    focus: path.title,
    education: [
      profile.level,
      profile.streamOther || profile.stream,
      profile.branchOther || profile.branch,
    ]
      .filter(Boolean)
      .join(" · "),
    skills: profile.strengths?.join(", ") ?? "",
    experience: "",
    summary: `I’m a ${study} exploring ${path.title}. I’m curious about ${interests || firstFocus} and would like to learn through small, practical projects. Edit this draft so it sounds like you.`,
    headline: `Student exploring ${path.title} | Interested in ${firstFocus}`,
    about: `I’m a ${study} exploring ${path.title}. I’m curious about ${interests || firstFocus}. I’m learning one step at a time and would like to practise through small, practical projects. Please edit anything that does not reflect what you want to share.`,
    projectOverride: null,
    portfolio: Object.fromEntries(
      portfolioSteps.map((step) => [step.id, false]),
    ),
    interviewIndex: 0,
    interviewAnswer: "",
    interviewFeedback: "",
  };
}

function interviewQuestion(index: number, path: CareerPath) {
  const questions = [
    {
      kind: "project",
      prompt: `Tell me about a project or task you have worked on. What part did you choose to do?`,
    },
    {
      kind: "learning",
      prompt: `What is one skill related to ${path.title} that you are learning, and how are you practising it?`,
    },
    {
      kind: "challenge",
      prompt:
        "Think of a time something did not go as planned. What did you try next?",
    },
    {
      kind: "interest",
      prompt: `What interests you about exploring ${path.title}?`,
    },
  ];
  return questions[index % questions.length];
}

function localInterviewFeedback(answer: string, kind: string) {
  const words = answer.trim().split(/\s+/).filter(Boolean).length;
  const nextStep: Record<string, string> = {
    project:
      "For a project answer, add what you personally did and one choice you made.",
    learning:
      "For a learning answer, mention how you practise and one thing you want to try next.",
    challenge:
      "For a challenge answer, explain the next step you took and what you would try now.",
    interest:
      "For an interest answer, connect what you like to one kind of task or problem you want to explore.",
  };
  const encouragement =
    words < 12
      ? "You have made a start. A little more detail can help the other person understand your thinking."
      : "You took time to put your thinking into words. That is useful practice; there is no score here.";
  return `${encouragement} ${nextStep[kind] || "Add one detail from your own experience."}`;
}

function studentResumeText(draft: IdentityDraft, projects: string[]) {
  return [
    "RESUME OUTLINE — DRAFT",
    "",
    "ROLE I’M EXPLORING",
    draft.focus,
    "",
    "EDUCATION",
    draft.education,
    "",
    "SKILLS I CAN DISCUSS",
    draft.skills,
    "",
    "PROJECTS",
    projects.length
      ? projects.map((project) => `• ${project}`).join("\n")
      : "Add a project you have actually worked on.",
    "",
    "EXPERIENCE / NOTES",
    draft.experience,
    "",
    "SUMMARY DRAFT",
    draft.summary,
  ].join("\n");
}

function validIdentityStorage(value: unknown): value is IdentityDraft {
  return isIdentityDraft(value);
}

async function copyText(text: string) {
  try {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText)
      return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export interface ProfessionalIdentityStudioProps {
  profile: Profile;
  path: CareerPath;
  finishedProjects: string[] | undefined;
  onSaveProjects?: (projects: string[]) => void;
  onInterview?: (question: string, answer: string) => Promise<LiveResult<{ text: string }>>;
}

export function ProfessionalIdentityStudio({
  profile,
  path,
  finishedProjects,
  onSaveProjects,
  onInterview,
}: ProfessionalIdentityStudioProps) {
  const ids = useId();
  const key = storageKey("identity-studio", profile.name);
  const fallback = useMemo(
    () => makeIdentityDraft(profile, path),
    [
      path,
      profile.branch,
      profile.confusion,
      profile.interest,
      profile.interests,
      profile.level,
      profile.name,
      profile.stream,
      profile.strengths,
      profile.subjects,
    ],
  );
  const [draft, setDraft] = useLocalValue(key, fallback, validIdentityStorage);
  const [studioTab, setStudioTab] = useState("resume");
  const studioTabs = ["resume", "linkedin", "portfolio", "interview"];
  const handleStudioTabKeys = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const current = studioTabs.indexOf(studioTab);
    let next = current;
    if (event.key === "ArrowRight") next = (current + 1) % studioTabs.length;
    else if (event.key === "ArrowLeft") next = (current - 1 + studioTabs.length) % studioTabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = studioTabs.length - 1;
    else return;
    event.preventDefault();
    const nextTab = studioTabs[next];
    setStudioTab(nextTab);
    document.getElementById(`${ids}-tab-${nextTab}`)?.focus();
  };
  const [notice, setNotice] = useState("");
  const [interviewBusy, setInterviewBusy] = useState(false);
  const projects =
    draft.projectOverride === null
      ? (finishedProjects ?? [])
      : draft.projectOverride
          .split("\n")
          .map((item) => item.trim())
          .filter(Boolean);
  const question = interviewQuestion(draft.interviewIndex, path);
  const completedPortfolio = portfolioSteps.filter(
    (step) => draft.portfolio[step.id],
  ).length;

  const patchDraft = (patch: Partial<IdentityDraft>) => {
    setDraft((previous) => ({ ...previous, ...patch }));
    setNotice("");
  };
  const saveDraft = () => {
    setNotice(
      saveLocal(key, draft)
        ? "Drafts saved to your signed-in account."
        : "Could not save your drafts. Check your connection and storage settings, then try again.",
    );
  };
  const saveProjectList = () => {
    const cleanProjects = projects.map((item) => item.trim()).filter(Boolean);
    onSaveProjects?.(cleanProjects);
    setDraft((previous) => ({
      ...previous,
      projectOverride: cleanProjects.join("\n"),
    }));
    setNotice(
      onSaveProjects
        ? "Project list saved."
        : "Project list saved to your signed-in account.",
    );
  };
  const copyResume = async () => {
    const copied = await copyText(studentResumeText(draft, projects));
    setNotice(
      copied
        ? "Resume outline copied."
        : "Copy is not available in this browser. You can still edit and save your draft here.",
    );
  };
  const copyLinkedIn = async () => {
    const copied = await copyText(
      `HEADLINE\n${draft.headline}\n\nABOUT\n${draft.about}`,
    );
    setNotice(
      copied
        ? "LinkedIn drafts copied."
        : "Copy is not available in this browser. You can still edit and save your draft here.",
    );
  };

  const submitAnswer = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const answer = draft.interviewAnswer.trim();
    if (!answer || interviewBusy) return;
    patchDraft({ interviewFeedback: "" });
    setInterviewBusy(true);
    if (onInterview) {
      try {
        const result = await onInterview(question.prompt, answer);
        const feedback = result.data.text;
        patchDraft({
          interviewFeedback:
            feedback.trim() || localInterviewFeedback(answer, question.kind),
        });
        setNotice(
          feedback.trim()
            ? resultLabel(result)
            : "Using local practice feedback.",
        );
      } catch (error) {
        patchDraft({
          interviewFeedback: localInterviewFeedback(answer, question.kind),
        });
        setNotice(
          `${error instanceof Error ? error.message : "Live interview coach unavailable."} Built-in practice feedback · not live AI. Submit the same answer again to retry.`,
        );
      }
    } else {
      patchDraft({
        interviewFeedback: localInterviewFeedback(answer, question.kind),
      });
      setNotice("Practice feedback generated locally; your answer and feedback are saved to your signed-in account.");
    }
    setInterviewBusy(false);
  };

  return (
    <section
      className="identity-studio"
      style={paletteStyle}
      aria-labelledby={`${ids}-title`}
    >
      <header className="identity-header">
        <div className="identity-heading-copy">
          <div className="identity-eyebrow">
            <Sparkles size={15} aria-hidden="true" /> YOUR STORY, IN YOUR WORDS
          </div>
          <h2 id={`${ids}-title`}>Professional identity studio</h2>
          <p>
            Shape a clear first draft. Keep only the details that feel true to
            you.
          </p>
        </div>
        <div className="identity-header-actions">
          <button
            className="identity-button identity-button-secondary"
            type="button"
            onClick={saveDraft}
          >
            <Save size={16} aria-hidden="true" /> Save drafts
          </button>
        </div>
      </header>

      <div className="identity-tabs" role="tablist" aria-label="Identity tools" onKeyDown={handleStudioTabKeys}>
        {studioTabs.map((tab) => (
          <button
            type="button"
            role="tab"
            id={`${ids}-tab-${tab}`}
            aria-selected={studioTab === tab}
            aria-controls={`${ids}-panel-${tab}`}
            tabIndex={studioTab === tab ? 0 : -1}
            onClick={() => setStudioTab(tab)}
            key={tab}
          >
            {tab === "resume"
              ? "Resume"
              : tab === "linkedin"
                ? "LinkedIn"
                : tab === "portfolio"
                  ? "Portfolio"
                  : "Interview"}
          </button>
        ))}
      </div>
      <div className="identity-layout">
        <section
          className="identity-card identity-resume-card"
          hidden={studioTab !== "resume"}
          id={`${ids}-panel-resume`}
          role="tabpanel"
          tabIndex={0}
          aria-labelledby={`${ids}-tab-resume`}
        >
          <div className="identity-card-heading">
            <span className="identity-icon">
              <ClipboardList size={19} aria-hidden="true" />
            </span>
            <div>
              <h3 id={`${ids}-resume-title`}>Resume outline</h3>
              <p>
                A simple structure to make your experience easier to explain.
              </p>
            </div>
          </div>
          <div className="identity-form-grid">
            <label className="identity-field">
              <span>Role I’m exploring</span>
              <input
                value={draft.focus}
                onChange={(event) => patchDraft({ focus: event.target.value })}
                maxLength={120}
              />
            </label>
            <label className="identity-field">
              <span>Education or study stage</span>
              <input
                value={draft.education}
                onChange={(event) =>
                  patchDraft({ education: event.target.value })
                }
                maxLength={160}
              />
            </label>
            <label className="identity-field identity-field-wide">
              <span>Skills I can discuss</span>
              <textarea
                value={draft.skills}
                onChange={(event) => patchDraft({ skills: event.target.value })}
                rows={2}
                maxLength={600}
                placeholder="Add skills you have practised or can talk about."
              />
            </label>
            <label className="identity-field identity-field-wide">
              <span>Experience or notes (optional)</span>
              <textarea
                value={draft.experience}
                onChange={(event) =>
                  patchDraft({ experience: event.target.value })
                }
                rows={3}
                maxLength={1000}
                placeholder="A class activity, volunteer role, responsibility, or other real experience."
              />
            </label>
            <label className="identity-field identity-field-wide">
              <span>Short introduction</span>
              <textarea
                value={draft.summary}
                onChange={(event) =>
                  patchDraft({ summary: event.target.value })
                }
                rows={4}
                maxLength={1000}
              />
            </label>
            <label className="identity-field identity-field-wide">
              <span>Projects you have finished</span>
              <small className="identity-field-help">
                Use one project per line. This list starts from projects already
                saved in your profile.
              </small>
              <textarea
                value={
                  draft.projectOverride ?? (finishedProjects ?? []).join("\n")
                }
                onChange={(event) =>
                  patchDraft({ projectOverride: event.target.value })
                }
                rows={Math.max(2, Math.min(5, projects.length + 1))}
                maxLength={2000}
                placeholder="No finished projects have been added yet."
              />
            </label>
          </div>
          <div className="identity-card-actions">
            <button
              className="identity-button identity-button-primary"
              type="button"
              onClick={saveProjectList}
            >
              <Save size={15} aria-hidden="true" /> Save project list
            </button>
            <button
              className="identity-button identity-button-secondary"
              type="button"
              onClick={() => void copyResume()}
            >
              <Copy size={15} aria-hidden="true" /> Copy resume outline
            </button>
          </div>
          <p className="identity-privacy-note">
            Your drafts are saved to your signed-in account. Save your project
            list to also update the finished projects in your profile.
          </p>
        </section>

        <section
          className="identity-card identity-linkedin-card"
          hidden={studioTab !== "linkedin"}
          id={`${ids}-panel-linkedin`}
          role="tabpanel"
          tabIndex={0}
          aria-labelledby={`${ids}-tab-linkedin`}
        >
          <div className="identity-card-heading">
            <span className="identity-icon">
              <Linkedin size={19} aria-hidden="true" />
            </span>
            <div>
              <h3 id={`${ids}-linkedin-title`}>LinkedIn drafts</h3>
              <p>Starting words only. Review every line before sharing it.</p>
            </div>
          </div>
          <label className="identity-field">
            <span>Headline</span>
            <input
              value={draft.headline}
              onChange={(event) => patchDraft({ headline: event.target.value })}
              maxLength={220}
            />
          </label>
          <label className="identity-field">
            <span>About</span>
            <textarea
              value={draft.about}
              onChange={(event) => patchDraft({ about: event.target.value })}
              rows={7}
              maxLength={1800}
            />
          </label>
          <button
            className="identity-button identity-button-secondary"
            type="button"
            onClick={() => void copyLinkedIn()}
          >
            <Copy size={15} aria-hidden="true" /> Copy LinkedIn drafts
          </button>
          <p className="identity-privacy-note">
            No work history, links, or achievements are added for you.
          </p>
        </section>

        <section
          className="identity-card identity-portfolio-card"
          hidden={studioTab !== "portfolio"}
          id={`${ids}-panel-portfolio`}
          role="tabpanel"
          tabIndex={0}
          aria-labelledby={`${ids}-tab-portfolio`}
        >
          <div className="identity-card-heading">
            <span className="identity-icon">
              <Target size={19} aria-hidden="true" />
            </span>
            <div>
              <h3 id={`${ids}-portfolio-title`}>Portfolio checklist</h3>
              <p>
                {completedPortfolio} of {portfolioSteps.length} small
                preparation steps checked.
              </p>
            </div>
          </div>
          <ul className="identity-checklist">
            {portfolioSteps.map((step) => (
              <li key={step.id}>
                <label
                  className={`identity-check-row ${draft.portfolio[step.id] ? "is-complete" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(draft.portfolio[step.id])}
                    onChange={(event) =>
                      patchDraft({
                        portfolio: {
                          ...draft.portfolio,
                          [step.id]: event.target.checked,
                        },
                      })
                    }
                  />
                  <span className="identity-checkmark" aria-hidden="true">
                    {draft.portfolio[step.id] ? <Check size={14} /> : null}
                  </span>
                  <span>{step.text}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        <section
          className="identity-card identity-interview-card"
          hidden={studioTab !== "interview"}
          id={`${ids}-panel-interview`}
          role="tabpanel"
          tabIndex={0}
          aria-labelledby={`${ids}-tab-interview`}
        >
          <div className="identity-card-heading">
            <span className="identity-icon">
              <Lightbulb size={19} aria-hidden="true" />
            </span>
            <div>
              <h3 id={`${ids}-interview-title`}>Mock interview practice</h3>
              <p>Try one question at a time. This is practice, not a score.</p>
            </div>
          </div>
          <div className="identity-question" aria-live="polite">
            <span className="identity-question-count">
              QUESTION {(draft.interviewIndex % 4) + 1} OF 4
            </span>
            <p>{question.prompt}</p>
          </div>
          <form className="identity-interview-form" onSubmit={submitAnswer}>
            <label className="identity-field" htmlFor={`${ids}-answer`}>
              <span>Your response</span>
              <textarea
                id={`${ids}-answer`}
                value={draft.interviewAnswer}
                onChange={(event) =>
                  patchDraft({
                    interviewAnswer: event.target.value,
                    interviewFeedback: "",
                  })
                }
                rows={5}
                maxLength={1800}
                placeholder="Write what you would say. Share only what you are comfortable sharing."
              />
            </label>
            <div className="identity-interview-actions">
              <button
                className="identity-button identity-button-primary"
                type="submit"
                disabled={!draft.interviewAnswer.trim() || interviewBusy}
              >
                <Sparkles size={15} aria-hidden="true" />{" "}
                {interviewBusy ? "Preparing feedback…" : "Get kind feedback"}
              </button>
              <button
                className="identity-button identity-button-secondary"
                type="button"
                onClick={() => {
                  patchDraft({
                    interviewIndex: (draft.interviewIndex + 1) % 4,
                    interviewAnswer: "",
                    interviewFeedback: "",
                  });
                }}
              >
                Next question <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          </form>
          {draft.interviewFeedback && (
            <div className="identity-feedback" role="status" aria-live="polite">
              <CheckCircle2 size={17} aria-hidden="true" />
              <div>
                <strong>One gentle suggestion</strong>
                <p>{draft.interviewFeedback}</p>
              </div>
            </div>
          )}
          <p className="identity-local-note">
            {onInterview
              ? "Feedback is requested only when you submit an answer; local practice feedback is used if the coach is unavailable."
              : "Feedback is generated locally from your answer length and the question topic, without an AI request. Your answer and feedback are saved to your signed-in account."}
          </p>
          {onInterview && <LiveStatus />}
        </section>
      </div>
      <p className="identity-status" role="status" aria-live="polite">
        {notice}
      </p>
    </section>
  );
}

export type ApplicationStage =
  | "Interested"
  | "Applied"
  | "Interview"
  | "Result";

interface ApplicationEntry {
  id: string;
  organization: string;
  role: string;
  deadline?: string;
  stage: ApplicationStage;
}

const applicationStages: {
  name: ApplicationStage;
  color: Color;
  icon: typeof Lightbulb;
}[] = [
  { name: "Interested", color: "sky", icon: Lightbulb },
  { name: "Applied", color: "violet", icon: ClipboardList },
  { name: "Interview", color: "amber", icon: Briefcase },
  { name: "Result", color: "lime", icon: CheckCircle2 },
];

function isApplicationList(value: unknown): value is ApplicationEntry[] {
  return (
    Array.isArray(value) &&
    value.every((entry) => {
      if (!entry || typeof entry !== "object") return false;
      const item = entry as Partial<ApplicationEntry>;
      return (
        typeof item.id === "string" &&
        typeof item.organization === "string" &&
        typeof item.role === "string" &&
        (item.deadline === undefined || typeof item.deadline === "string") &&
        applicationStages.some((stage) => stage.name === item.stage)
      );
    })
  );
}

function dateParts(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  )
    return null;
  return date;
}

function deadlineCopy(value: string) {
  const date = dateParts(value);
  if (!date) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((date.getTime() - today.getTime()) / 86_400_000);
  const countdown =
    days < 0
      ? `Passed ${Math.abs(days)} ${Math.abs(days) === 1 ? "day" : "days"} ago`
      : days === 0
        ? "Due today"
        : `${days} ${days === 1 ? "day" : "days"} left`;
  return {
    date: new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(date),
    countdown,
  };
}

function newApplicationId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `application-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function profileInterestLine(profile: Profile) {
  const summary = interestCopy(profile);
  return summary
    ? `You said you are interested in ${summary}.`
    : "You have not added an interest area yet.";
}

export interface InternshipJobTrackerProps {
  profile: Profile;
  path: CareerPath;
  nodes: MapNode[];
  readiness: number;
}

export function InternshipJobTracker({
  profile,
  path,
  nodes,
  readiness,
}: InternshipJobTrackerProps) {
  const ids = useId();
  const key = storageKey("internship-tracker", profile.name);
  const fallback: ApplicationEntry[] = useMemo(() => [], []);
  const [applications, setApplications] = useLocalValue(
    key,
    fallback,
    isApplicationList,
  );
  const [adding, setAdding] = useState(false);
  const [organization, setOrganization] = useState("");
  const [role, setRole] = useState("");
  const [deadline, setDeadline] = useState("");
  const [notice, setNotice] = useState("");
  const [showReadiness, setShowReadiness] = useState(false);
  const score = Number.isFinite(readiness)
    ? Math.max(0, Math.min(100, Math.round(readiness)))
    : 0;
  const skillNodes = nodes.filter((node) => node.kind === "skill");
  const projectNodes = nodes.filter((node) => node.kind === "project");

  const moveApplication = (id: string, stage: ApplicationStage) => {
    setApplications((previous) =>
      previous.map((application) =>
        application.id === id ? { ...application, stage } : application,
      ),
    );
  };
  const removeApplication = (application: ApplicationEntry) => {
    setApplications((previous) =>
      previous.filter((item) => item.id !== application.id),
    );
    setNotice(
      `${application.role} at ${application.organization} removed from your tracker.`,
    );
  };
  const addApplication = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanOrganization = organization.trim();
    const cleanRole = role.trim();
    if (!cleanOrganization || !cleanRole) return;
    const entry: ApplicationEntry = {
      id: newApplicationId(),
      organization: cleanOrganization,
      role: cleanRole,
      stage: "Interested",
      ...(deadline ? { deadline } : {}),
    };
    setApplications((previous) => [...previous, entry]);
    setOrganization("");
    setRole("");
    setDeadline("");
    setAdding(false);
    setNotice(`${cleanRole} at ${cleanOrganization} added under Interested.`);
  };

  return (
    <section
      className="jobs-tracker"
      style={paletteStyle}
      aria-labelledby={`${ids}-title`}
    >
      <header className="jobs-header">
        <div className="jobs-heading-copy">
          <div className="jobs-eyebrow">
            <Briefcase size={15} aria-hidden="true" /> YOUR OPPORTUNITIES, YOUR
            PACE
          </div>
          <h2 id={`${ids}-title`}>Internship &amp; job tracker</h2>
          <p>
            Add only opportunities you have actually found, then move them when
            you choose.
          </p>
        </div>
        <div className="jobs-header-actions">
          <button
            className="jobs-button jobs-button-primary"
            type="button"
            onClick={() => setAdding((current) => !current)}
            aria-expanded={adding}
            aria-controls={`${ids}-add-form`}
          >
            <Plus size={16} aria-hidden="true" />{" "}
            {adding ? "Close form" : "Add application"}
          </button>
        </div>
      </header>

      {adding && (
        <form
          className="jobs-add-form"
          id={`${ids}-add-form`}
          onSubmit={addApplication}
        >
          <div className="jobs-form-intro">
            <h3>Add an opportunity</h3>
            <p>
              Enter its real details from the listing. The deadline is optional.
            </p>
          </div>
          <label className="jobs-field" htmlFor={`${ids}-organization`}>
            <span>Organization</span>
            <input
              id={`${ids}-organization`}
              value={organization}
              onChange={(event) => setOrganization(event.target.value)}
              maxLength={140}
              required
              autoComplete="organization"
              placeholder="Enter the organization name"
            />
          </label>
          <label className="jobs-field" htmlFor={`${ids}-role`}>
            <span>Role or programme</span>
            <input
              id={`${ids}-role`}
              value={role}
              onChange={(event) => setRole(event.target.value)}
              maxLength={160}
              required
              placeholder="Enter the role or programme title"
            />
          </label>
          <label className="jobs-field" htmlFor={`${ids}-deadline`}>
            <span>
              Real deadline <span className="jobs-optional">(optional)</span>
            </span>
            <input
              id={`${ids}-deadline`}
              type="date"
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
            />
          </label>
          <button
            className="jobs-button jobs-button-primary jobs-submit"
            type="submit"
            disabled={!organization.trim() || !role.trim()}
          >
            <Plus size={15} aria-hidden="true" /> Add to Interested
          </button>
        </form>
      )}

      <div className="jobs-board" aria-label="Application stages">
        {applicationStages.map((stage, stageIndex) => {
          const StageIcon = stage.icon;
          const stageItems = applications.filter(
            (application) => application.stage === stage.name,
          );
          return (
            <section
              className={`jobs-stage jobs-stage-${stage.name.toLowerCase()} jobs-color-${stage.color}`}
              key={stage.name}
              aria-labelledby={`${ids}-stage-${stage.name.toLowerCase()}`}
            >
              <header className="jobs-stage-header">
                <span className="jobs-stage-icon">
                  <StageIcon size={16} aria-hidden="true" />
                </span>
                <h3 id={`${ids}-stage-${stage.name.toLowerCase()}`}>
                  {stage.name}
                </h3>
                <span
                  className="jobs-stage-count"
                  aria-label={`${stageItems.length} applications`}
                >
                  {stageItems.length}
                </span>
              </header>
              <div className="jobs-stage-list">
                {stageItems.length === 0 ? (
                  <p className="jobs-empty-stage">No applications here yet.</p>
                ) : (
                  stageItems.map((application) => {
                    const date = application.deadline
                      ? deadlineCopy(application.deadline)
                      : null;
                    return (
                      <article className="jobs-card" key={application.id}>
                        <div className="jobs-card-heading">
                          <div className="jobs-card-copy">
                            <h4>{application.organization}</h4>
                            <p>{application.role}</p>
                          </div>
                          <button
                            className="jobs-icon-button jobs-delete"
                            type="button"
                            aria-label={`Delete ${application.role} at ${application.organization}`}
                            onClick={() => removeApplication(application)}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </div>
                        {date && (
                          <div className="jobs-deadline">
                            <CalendarDays size={14} aria-hidden="true" />
                            <time dateTime={application.deadline}>
                              {date.date}
                            </time>
                            <span className="jobs-countdown">
                              {date.countdown}
                            </span>
                          </div>
                        )}
                        <div className="jobs-card-actions">
                          {stageIndex > 0 && (
                            <button
                              className="jobs-move-button jobs-move-back"
                              type="button"
                              onClick={() =>
                                moveApplication(
                                  application.id,
                                  applicationStages[stageIndex - 1].name,
                                )
                              }
                            >
                              <ArrowLeft size={14} aria-hidden="true" /> Move
                              back to {applicationStages[stageIndex - 1].name}
                            </button>
                          )}
                          {stageIndex < applicationStages.length - 1 && (
                            <button
                              className="jobs-move-button jobs-move-forward"
                              type="button"
                              onClick={() =>
                                moveApplication(
                                  application.id,
                                  applicationStages[stageIndex + 1].name,
                                )
                              }
                            >
                              Move to {applicationStages[stageIndex + 1].name}{" "}
                              <ArrowRight size={14} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>

      <section
        className="jobs-readiness"
        aria-labelledby={`${ids}-readiness-title`}
      >
        <div className="jobs-readiness-summary">
          <span className="jobs-readiness-icon">
            <GraduationCap size={21} aria-hidden="true" />
          </span>
          <div className="jobs-readiness-copy">
            <span className="jobs-readiness-kicker">
              A PLANNING SNAPSHOT, NOT A HIRING SCORE
            </span>
            <h3 id={`${ids}-readiness-title`}>Am I ready for {path.title}?</h3>
            <p>
              Use your career map to choose a next step. You stay in control of
              when to apply.
            </p>
          </div>
          <button
            className="jobs-button jobs-button-secondary"
            type="button"
            aria-expanded={showReadiness}
            aria-controls={`${ids}-readiness-detail`}
            onClick={() => setShowReadiness((current) => !current)}
          >
            {showReadiness ? "Hide details" : "See my readiness"}
          </button>
          <div
            className="jobs-readiness-score"
            aria-label={`Career plan readiness ${score} percent`}
          >
            <strong>{score}%</strong>
            <span>plan progress</span>
            <div
              className="jobs-progress-track"
              role="progressbar"
              aria-label="Career plan progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={score}
            >
              <span style={{ width: `${score}%` }} />
            </div>
          </div>
        </div>
        {showReadiness && (
          <div className="jobs-readiness-detail" id={`${ids}-readiness-detail`}>
            <div className="jobs-breakdown-grid">
              <section
                className="jobs-breakdown-card"
                aria-labelledby={`${ids}-skills-title`}
              >
                <h4 id={`${ids}-skills-title`}>
                  <Target size={16} aria-hidden="true" /> Skill practice from
                  your map
                </h4>
                {skillNodes.length ? (
                  <ul className="jobs-node-list">
                    {skillNodes.map((node) => (
                      <li
                        key={node.id}
                        className={
                          node.done ? "is-marked-done" : "is-next-step"
                        }
                      >
                        <span className="jobs-node-status" aria-hidden="true">
                          {node.done ? <CheckCircle2 size={15} /> : <span />}
                        </span>
                        <span>
                          <strong>{node.title}</strong>
                          <small>
                            {node.done
                              ? "Marked done in your map"
                              : "Not marked done yet"}
                          </small>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="jobs-breakdown-note">
                    Your map does not have skill steps yet. The focus areas for
                    this path are{" "}
                    {path.tags.length ? path.tags.join(", ") : path.title}; use
                    them as topics to explore, not skills already completed.
                  </p>
                )}
                {projectNodes.length > 0 && (
                  <p className="jobs-map-evidence">
                    <CheckCircle2 size={14} aria-hidden="true" />{" "}
                    {projectNodes.filter((node) => node.done).length} of{" "}
                    {projectNodes.length} project steps marked done on your map.
                  </p>
                )}
              </section>

              <section
                className="jobs-breakdown-card"
                aria-labelledby={`${ids}-eligibility-title`}
              >
                <h4 id={`${ids}-eligibility-title`}>
                  <GraduationCap size={16} aria-hidden="true" /> Study and
                  eligibility
                </h4>
                <p className="jobs-profile-fact">
                  <strong>Your profile:</strong>{" "}
                  {profile.level || "Study stage not added"}
                  {profile.stream ? ` · ${profile.stream}` : ""}
                  {profile.branch ? ` · ${profile.branch}` : ""}
                </p>
                <p className="jobs-breakdown-note">
                  {profileInterestLine(profile)}
                  {profile.subjects?.length
                    ? ` Subjects you added: ${profile.subjects.join(", ")}.`
                    : ""}
                </p>
                <p className="jobs-eligibility-note">
                  <strong>Check the exact listing.</strong> Study, age,
                  location, and experience requirements differ. This tool cannot
                  confirm eligibility for a particular opportunity.
                </p>
              </section>
            </div>
            <aside className="jobs-role-note">
              <Sparkles size={16} aria-hidden="true" />
              <p>
                <strong>General role education:</strong> use this path’s focus
                areas ({path.tags.length ? path.tags.join(", ") : path.title})
                to decide what to learn and what to look for in a listing.
                Requirements vary. These are general notes, not facts about any
                named company.
              </p>
            </aside>
          </div>
        )}
      </section>

      <p className="jobs-storage-note">
        <Save size={13} aria-hidden="true" /> Your applications are saved to
        your signed-in account. Deadlines are in-app countdowns, not notifications.
        Moving or deleting an item happens only when you choose that action.
      </p>
      <p className="jobs-status" role="status" aria-live="polite">
        {notice}
      </p>
    </section>
  );
}
