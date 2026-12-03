import type {
  AIContext,
  CareerPath,
  CareerState,
  Color,
  MapNode,
  MiniProject,
  Profile,
  Task,
} from "./types";
import { CAREER_ENTRIES, careerToPath } from "./careers";

export const SAMPLE_PROFILE: Profile = {
  name: "Maya",
  level: "Class 10",
  interest: "design",
  interests: ["design", "ai", "teaching"],
  hours: 4,
  confusion: "Choosing a direction",
  confusions: ["Choosing a direction", "What to learn first"],
  subjects: ["Art & design", "Math", "English & writing"],
  strengths: ["Being creative", "Explaining ideas"],
};

let taskSequence = 0;
function newTaskId(label: string): string {
  taskSequence += 1;
  return `task-${label}-${Date.now().toString(36)}-${taskSequence.toString(36)}`;
}

function safeHours(hours: number): number {
  return Number.isFinite(hours) ? Math.max(0, Math.min(168, hours)) : 0;
}

export function firstName(name?: string): string {
  const cleaned = (name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  return cleaned.split(" ")[0] || "there";
}

function isSchoolStage(level: string): boolean {
  return /\b(class|grade|standard|std\.?|year)\s*(10|11|12)\b|\b(10th|11th|12th)\b|high school|secondary school/i.test(
    level,
  );
}

const interestSignals: Record<Profile["interest"], string[]> = {
  ai: [
    "ai",
    "artificial intelligence",
    "automation",
    "machine learning",
    "software",
    "app",
  ],
  design: [
    "design",
    "visual",
    "ux",
    "user experience",
    "interface",
    "website",
    "web",
  ],
  data: ["data", "number", "analytics", "analysis", "statistics", "pattern"],
  unsure: [],
  software: ["software", "app", "coding", "code", "developer", "programming"],
  cybersecurity: ["security", "cyber", "privacy", "protect", "risk"],
  games: ["game", "interactive", "play", "animation"],
  robotics: ["robot", "hardware", "device", "embedded", "engineering", "maker"],
  business: ["business", "product", "customer", "market", "money", "finance"],
  health: ["health", "medical", "biology", "wellbeing", "public health"],
  "social-impact": [
    "community",
    "people",
    "social",
    "impact",
    "help",
    "service",
  ],
  media: ["content", "media", "creator", "video", "film", "writing", "story"],
  teaching: ["teach", "teacher", "education", "help", "community"],
  science: [
    "science",
    "research",
    "biology",
    "chemistry",
    "physics",
    "climate",
  ],
  law: ["law", "legal", "policy", "public service", "rights", "civic"],
  arts: [
    "creative",
    "arts",
    "visual arts",
    "performance",
    "perform",
    "music",
    "theatre",
    "animation",
  ],
};

function includesAny(text: string, terms: string[]): boolean {
  return terms.some((term) =>
    term.length <= 3
      ? new RegExp(
          `\\b${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
          "i",
        ).test(text)
      : text.includes(term),
  );
}

function subjectTerms(subject: string): string[] {
  const value = subject.toLowerCase();
  if (/math|number/.test(value))
    return ["math", "number", "data", "statistics", "finance", "engineering"];
  if (/physics/.test(value))
    return ["physics", "engineering", "energy", "hardware", "robot"];
  if (/computer/.test(value))
    return ["software", "programming", "ai", "cyber", "app", "technology"];
  if (/biology|health/.test(value))
    return ["biology", "health", "science", "research", "medical"];
  if (/business|economics/.test(value))
    return ["business", "finance", "market", "product", "operations"];
  if (/art|design/.test(value))
    return [
      "design",
      "visual",
      "creative",
      "illustration",
      "media",
      "animation",
      "artwork",
    ];
  if (/english|writing/.test(value))
    return ["writing", "content", "communication", "law", "teaching", "media"];
  return value.split(/[^a-z0-9]+/).filter((word) => word.length > 2);
}

function strengthTerms(strength: string): string[] {
  const value = strength.toLowerCase();
  if (/creativ|mak/.test(value))
    return [
      "design",
      "visual",
      "creative",
      "art",
      "maker",
      "prototype",
      "build",
    ];
  if (/explain|communicat/.test(value))
    return [
      "writing",
      "communication",
      "teaching",
      "learning",
      "content",
      "public",
    ];
  if (/detail|puzzle|problem|challenge/.test(value))
    return ["research", "analysis", "data", "legal", "engineering", "testing"];
  if (/people|team|listen/.test(value))
    return ["community", "teaching", "health", "service", "product", "user"];
  return value.split(/[^a-z0-9]+/).filter((word) => word.length > 2);
}

function quizTerms(answer: string): string[] {
  const value = answer.toLowerCase();
  const terms = [
    "design",
    "visual",
    "code",
    "technology",
    "data",
    "pattern",
    "people",
    "community",
    "protect",
    "security",
    "science",
    "health",
    "business",
    "product",
    "story",
    "build",
    "idea",
  ];
  const inferred = [
    {
      pattern: /page|screen|clear|visual|sketch|beautiful/,
      terms: ["design", "visual", "interface", "user"],
    },
    {
      pattern: /code|built|tool|feature|app|organize|automate/,
      terms: ["software", "programming", "technology", "automation"],
    },
    {
      pattern: /people|friend|community|feedback|need/,
      terms: ["people", "community", "user", "teaching"],
    },
    {
      pattern: /pattern|trend|sort|survey|answer|chart/,
      terms: ["data", "analysis", "research"],
    },
    {
      pattern: /science|health|biology|device|robot|sensor/,
      terms: ["science", "health", "hardware", "robot"],
    },
    {
      pattern: /security|protect|risk|privacy/,
      terms: ["security", "privacy", "law"],
    },
    {
      pattern: /business|market|coordinate|plan|money/,
      terms: ["business", "product", "market"],
    },
    {
      pattern: /story|tell|playful|perform|creative/,
      terms: ["content", "media", "creative", "arts"],
    },
  ].flatMap(({ pattern, terms: matches }) =>
    pattern.test(value) ? matches : [],
  );
  return [
    ...new Set([...terms.filter((term) => value.includes(term)), ...inferred]),
  ];
}

function profileEvidence(profile: Profile): string[] {
  const interestNames: Partial<Record<Profile["interest"], string>> = {
    ai: "apps and AI",
    design: "websites and design",
    data: "data and numbers",
    media: "content and media",
    teaching: "teaching and helping people",
    business: "business and money",
    science: "science and research",
    robotics: "hardware and robots",
    law: "law and public service",
    arts: "arts and performance",
    software: "software",
    cybersecurity: "cybersecurity",
    games: "games",
    health: "health",
    "social-impact": "community impact",
    unsure: "exploring different areas",
  };
  const interests = profile.interests?.length
    ? profile.interests
    : [profile.interest];
  return [
    ...interests
      .filter((interest) => interest !== "unsure")
      .map((interest) => interestNames[interest] ?? interest),
    ...(profile.subjects ?? []).slice(0, 2),
    ...(profile.strengths ?? []).slice(0, 2),
    ...(profile.quizAnswers ?? []).slice(0, 1),
    profile.streamOther || profile.stream || "",
    profile.branchOther || profile.branch || "",
  ]
    .map((value) => value.trim().slice(0, 55))
    .filter(
      (value, index, values) =>
        Boolean(value) && values.indexOf(value) === index,
    )
    .slice(0, 4);
}

export function generatePaths(profile: Profile): CareerPath[] {
  const interests = profile.interests?.length
    ? profile.interests
    : [profile.interest];
  const subjectClues = profile.subjects ?? [];
  const strengthClues = profile.strengths ?? [];
  const quizClues = profile.quizAnswers ?? [];
  const studyClues = [
    profile.stream,
    profile.streamOther,
    profile.branch,
    profile.branchOther,
  ].filter(Boolean) as string[];
  const level = profile.level.trim() || "your current stage";
  const schoolStage = isSchoolStage(level);
  const evidence = profileEvidence(profile);
  const ranked = CAREER_ENTRIES.map((entry, order) => {
    const path = careerToPath(entry);
    const searchable = [
      entry.title,
      entry.summary,
      entry.category,
      entry.fitFor,
      entry.dayInLife,
      ...entry.firstSkills,
      entry.starterProject,
      ...entry.opportunityTypes,
    ]
      .join(" ")
      .toLowerCase();
    let score = 0;
    for (const interest of interests) {
      if (interest !== "unsure") {
        const signals = interestSignals[interest];
        const direct = signals[0] && includesAny(searchable, [signals[0]]);
        const related = includesAny(searchable, signals.slice(1));
        if (direct) score += related ? 14 : 12;
        else if (related) score += 5;
      }
    }
    for (const subject of subjectClues) {
      if (includesAny(searchable, subjectTerms(subject))) score += 2;
    }
    for (const strength of strengthClues) {
      if (includesAny(searchable, strengthTerms(strength))) score += 1.25;
    }
    for (const answer of quizClues) {
      if (includesAny(searchable, quizTerms(answer))) score += 0.75;
    }
    for (const studyClue of studyClues) {
      if (includesAny(searchable, subjectTerms(studyClue))) score += 2;
    }
    if (schoolStage) {
      score +=
        entry.difficulty === "Beginner-friendly"
          ? 2
          : entry.difficulty === "Some foundations"
            ? 1
            : -1;
    }
    const pathWithContext: CareerPath = {
      ...path,
      color: "coral",
      fit: evidence.length
        ? `Your ${evidence.join(", ")} are useful clues for exploring this direction. ${entry.fitFor} At ${level}, treat it as a small experiment, not a final decision.`
        : `${entry.fitFor} Since you are at ${level}, treat this as a small experiment rather than a final decision.`,
    };
    return { path: pathWithContext, score, order };
  });
  ranked.sort((a, b) => b.score - a.score || a.order - b.order);
  if (ranked[0]?.score === 0) {
    const fallbackOrder = [
      "ux-product-designer",
      "software-developer",
      "data-analyst",
    ];
    ranked.sort((a, b) => {
      const left = fallbackOrder.indexOf(a.path.id);
      const right = fallbackOrder.indexOf(b.path.id);
      const leftRank = left < 0 ? fallbackOrder.length + a.order : left;
      const rightRank = right < 0 ? fallbackOrder.length + b.order : right;
      return leftRank - rightRank;
    });
  }
  return ranked.slice(0, 3).map(({ path }) => path);
}

function weeklyMinutes(hours: number): number {
  const available = Math.floor(safeHours(hours) * 60);
  // Three map tasks can cover up to 4.5 hours, with a small buffer for the rest of the week.
  return available < 45 ? 0 : Math.min(270, available);
}

function splitMinutes(total: number): [number, number, number] {
  if (total <= 0) return [0, 0, 0];
  const first = Math.floor(total / 3);
  const second = Math.floor(total / 3);
  return [first, second, total - first - second];
}

function task(
  label: string,
  title: string,
  description: string,
  minutes: number,
  color: Color,
  nodeId?: string,
  category?: Task["category"],
): Task {
  return {
    id: newTaskId(label),
    title,
    description,
    minutes,
    done: false,
    color,
    category:
      category ??
      (color === "violet" ? "build" : color === "cyan" ? "apply" : "learn"),
    ...(nodeId ? { nodeId } : {}),
  };
}

type MapFocus =
  | "design"
  | "data"
  | "creative"
  | "teaching"
  | "business"
  | "science"
  | "hardware"
  | "law"
  | "tech";

function resolveFocus(profile: Profile, path: CareerPath): MapFocus {
  const pathText = [path.title, path.subtitle, ...path.tags]
    .join(" ")
    .toLowerCase();
  if (/legal|lawyer|policy|public service|civic/.test(pathText)) return "law";
  if (
    /business|finance|account|market|product manager|entrepreneur|operations/.test(
      pathText,
    )
  )
    return "business";
  if (
    /\bux\b|\bui\b|product designer|graphic designer|web designer|interior designer|industrial designer|fashion designer|architect/.test(
      path.title.toLowerCase(),
    )
  )
    return "design";
  if (
    /research|science|health|biomed|climate|environment|nutrition|medical/.test(
      pathText,
    )
  )
    return "science";
  if (
    /teacher|educat|learning|community|social impact|counsel|psycholog/.test(
      pathText,
    )
  )
    return "teaching";
  if (
    /robot|hardware|engineer|maker|electronic|mechanical|civil infrastructure|prototype/.test(
      pathText,
    )
  )
    return "hardware";
  if (
    /content|creator|video|film|motion|writer|journal|media|performance|animat|visual communication/.test(
      pathText,
    )
  )
    return "creative";
  if (/data|analyst|statistic|analytics|chart/.test(pathText)) return "data";
  if (/design|ux|visual|interface|website|web/.test(pathText)) return "design";
  if (/software|developer|ai|cyber|cloud|program/.test(pathText)) return "tech";

  const clues = [
    ...(profile.interests ?? [profile.interest]),
    ...(profile.subjects ?? []),
    ...(profile.strengths ?? []),
    ...(profile.quizAnswers ?? []),
    profile.branch ?? "",
    profile.branchOther ?? "",
    profile.stream ?? "",
    profile.streamOther ?? "",
  ]
    .join(" ")
    .toLowerCase();
  if (/law|legal|policy|civic|public service/.test(clues)) return "law";
  if (/teach|teacher|help|community|people|education/.test(clues))
    return "teaching";
  if (/business|money|commerce|finance/.test(clues)) return "business";
  if (/science|research|biology|health|physics|chemistry/.test(clues))
    return "science";
  if (/robot|hardware|engineering|maker/.test(clues)) return "hardware";
  if (/content|media|arts|performance|video|creative|writing/.test(clues))
    return "creative";
  if (/data|number|math|analytics/.test(clues)) return "data";
  if (/design|visual|art/.test(clues)) return "design";
  return "tech";
}

function focusSkills(
  focus: MapFocus,
): Array<{ title: string; description: string; why: string }> {
  const sets: Record<
    MapFocus,
    Array<{ title: string; description: string; why: string }>
  > = {
    design: [
      {
        title: "Notice a design problem",
        description:
          "Pick one confusing page or everyday task and note what makes it hard to use.",
        why: "Good design starts with a real person and a real need.",
      },
      {
        title: "Sketch a clearer flow",
        description:
          "Draw a few simple steps or screens before opening a design tool.",
        why: "A quick sketch lets you explore choices without pressure.",
      },
      {
        title: "Make an accessible prototype",
        description:
          "Use readable type, clear contrast, and labels in a tiny screen or paper prototype.",
        why: "Accessible basics help more people use what you make.",
      },
      {
        title: "Try it with a learner",
        description:
          "Ask one person to try your sketch and notice where they pause.",
        why: "Feedback helps you improve the experience, not just its appearance.",
      },
      {
        title: "Explain one design choice",
        description:
          "Write why one choice makes the task clearer for its user.",
        why: "Explaining your thinking is part of thoughtful design work.",
      },
    ],
    data: [
      {
        title: "Ask one answerable question",
        description:
          "Turn a curiosity about school, sport, or a hobby into one small data question.",
        why: "A clear question keeps analysis focused.",
      },
      {
        title: "Find safe, small data",
        description:
          "Use a public dataset or made-up examples; do not collect private information.",
        why: "Responsible data work protects people and improves trust.",
      },
      {
        title: "Check a simple pattern",
        description:
          "Sort or count a few values in a spreadsheet and check for mistakes.",
        why: "Careful checking matters more than fancy tools.",
      },
      {
        title: "Make one clear chart",
        description:
          "Choose a simple chart with a title and labels that explain what it shows.",
        why: "A readable chart can make a useful pattern easier to see.",
      },
      {
        title: "Tell the evidence story",
        description:
          "Write what the data suggests and one thing it cannot tell you.",
        why: "Honest limits make a finding more useful.",
      },
    ],
    creative: [
      {
        title: "Choose a story to share",
        description:
          "Pick one small idea, performance, or topic you care about.",
        why: "A clear idea gives creative work a welcoming starting point.",
      },
      {
        title: "Plan a short piece",
        description:
          "Sketch a beginning, middle, and end for a post, scene, clip, or performance.",
        why: "A simple plan makes a big creative idea manageable.",
      },
      {
        title: "Learn one making tool",
        description:
          "Try one beginner feature in a drawing, audio, video, or writing tool.",
        why: "One useful tool is enough to make a first draft.",
      },
      {
        title: "Create a first draft",
        description:
          "Make a small original piece and check that any sources or materials are okay to use.",
        why: "A finished draft gives you something concrete to improve.",
      },
      {
        title: "Share and reflect",
        description:
          "Ask a trusted person what was clear or memorable, then note one next edit.",
        why: "Thoughtful feedback helps your craft grow.",
      },
    ],
    teaching: [
      {
        title: "Choose one idea to explain",
        description:
          "Pick a small topic you know or are learning and name one clear goal.",
        why: "A focused goal helps another person know what they can learn.",
      },
      {
        title: "Notice where learners get stuck",
        description:
          "Ask a friend what part feels confusing, without testing or judging them.",
        why: "Listening helps you make support more welcoming.",
      },
      {
        title: "Plan a five-minute lesson",
        description:
          "Use one example, one short activity, and one check for understanding.",
        why: "Small lessons are easier to prepare and improve.",
      },
      {
        title: "Try a peer explanation",
        description:
          "Share your mini-lesson with someone who wants to learn and invite questions.",
        why: "A safe practice run builds clear communication.",
      },
      {
        title: "Reflect on what helped",
        description:
          "Write down one explanation that worked and one thing to change next time.",
        why: "Reflection turns helping into a skill you can strengthen.",
      },
    ],
    business: [
      {
        title: "Spot a practical problem",
        description:
          "Notice one small everyday hassle at school, home, or a club.",
        why: "Useful business ideas begin with a real need.",
      },
      {
        title: "Listen before proposing",
        description:
          "Ask one or two people what they need; avoid collecting private details.",
        why: "Understanding people is better than guessing what they want.",
      },
      {
        title: "Map a simple process or budget",
        description:
          "List the steps or use fictional numbers to estimate what an idea needs.",
        why: "A simple model helps reveal effort, costs, and trade-offs.",
      },
      {
        title: "Test a tiny idea",
        description:
          "Make a paper mock-up or small no-cost trial and ask for feedback.",
        why: "A small test can teach you before you invest more time or money.",
      },
      {
        title: "Explain what changed",
        description:
          "Summarize who it could help, what you learned, and what still needs checking.",
        why: "Clear assumptions support better decisions.",
      },
    ],
    science: [
      {
        title: "Ask a careful question",
        description:
          "Choose a science or research question you can explore safely at your stage.",
        why: "A focused question makes investigation easier to plan.",
      },
      {
        title: "Find trustworthy evidence",
        description:
          "Compare two reliable sources and note who created them and when.",
        why: "Source checks help separate evidence from guesswork.",
      },
      {
        title: "Plan a safe method",
        description:
          "Write what you would observe or compare; ask a teacher before any experiment.",
        why: "Safety and fair tests come before results.",
      },
      {
        title: "Record what you notice",
        description:
          "Use a table, sketch, or notes to capture observations without changing them.",
        why: "Careful records make findings easier to review.",
      },
      {
        title: "Explain limits and findings",
        description:
          "Share what the evidence suggests and what you still cannot conclude.",
        why: "Good research is honest about uncertainty.",
      },
    ],
    hardware: [
      {
        title: "Sketch how parts fit",
        description:
          "Draw a simple device or robot and label what each part should do.",
        why: "A sketch helps connect the idea to how it might work.",
      },
      {
        title: "Learn one safe component",
        description:
          "Explore a basic sensor, circuit, or mechanism using a simulation or adult-supervised kit.",
        why: "Safe foundations matter when code meets physical objects.",
      },
      {
        title: "Test one small mechanism",
        description:
          "Try one movement or response in a simulator, paper model, or supervised build.",
        why: "Small tests make troubleshooting less overwhelming.",
      },
      {
        title: "Record what changes",
        description:
          "Write what you expected, what happened, and one thing to try next.",
        why: "Build notes make experiments easier to repeat.",
      },
      {
        title: "Explain your prototype",
        description:
          "Show the sketch or model and describe what you would improve.",
        why: "Clear communication helps others understand a build.",
      },
    ],
    law: [
      {
        title: "Pick a civic question",
        description:
          "Choose a public-information question about a service, right, or process.",
        why: "A specific question keeps legal and civic exploration grounded.",
      },
      {
        title: "Compare reliable sources",
        description:
          "Read official guidance and one trusted explainer; note their dates and scope.",
        why: "Rules vary by place and can change over time.",
      },
      {
        title: "Summarize a process fairly",
        description:
          "Write the steps in plain language without presenting it as personal legal advice.",
        why: "Careful summaries help people find the right next question.",
      },
      {
        title: "Make a clear explainer",
        description:
          "Create a short checklist or flow that links to official sources you checked.",
        why: "Accessible information can make public services easier to navigate.",
      },
      {
        title: "Check who is affected",
        description:
          "Ask what is unclear and note where someone should verify current eligibility.",
        why: "Fairness includes checking whose needs may have been missed.",
      },
    ],
    tech: [
      {
        title: "Learn one foundation tool",
        description:
          "Try a small coding, app, or AI example and write what each part does.",
        why: "A focused foundation helps you move from curiosity to a working idea.",
      },
      {
        title: "Break a task into steps",
        description:
          "Write a simple plan for one helpful feature before you build it.",
        why: "Clear steps make technical work easier to test.",
      },
      {
        title: "Build a tiny example",
        description:
          "Make one small feature with a safe sample input and a clear result.",
        why: "A working example teaches more than a long list of tutorials.",
      },
      {
        title: "Test with someone",
        description:
          "Ask a friend to try it and note what they expect versus what happens.",
        why: "Testing reveals how the work feels to another person.",
      },
      {
        title: "Explain your choices",
        description:
          "Write what problem it solves, what you used, and what you would improve.",
        why: "Good notes make a small project easier to share and continue.",
      },
    ],
  };
  return sets[focus];
}

export function generateMap(
  profile: Profile,
  path: CareerPath,
): { nodes: MapNode[]; tasks: Task[] } {
  const isSchool = isSchoolStage(profile.level);
  const focus = resolveFocus(profile, path);
  const skills = focusSkills(focus);
  const studentCue = (
    profile.subjects?.[0] ||
    profile.strengths?.[0] ||
    profile.quizAnswers?.[0] ||
    "something you are curious about"
  ).slice(0, 70);
  const projectTitles: Record<MapFocus, string> = {
    design: "A clearer school information page",
    data: "A small data story",
    creative: "A short original story piece",
    teaching: "A five-minute peer lesson",
    business: "A small problem-solving idea",
    science: "A source-checked science explainer",
    hardware: "A paper prototype for a useful device",
    law: "A clear civic information guide",
    tech: "A one-feature study helper",
  };
  const nodeIds = [
    "skill-foundations",
    "skill-discovery",
    "skill-craft",
    "skill-practice",
    "skill-communication",
  ];
  const positions: Array<[number, number]> = [
    [360, 100],
    [360, 420],
    [580, 100],
    [580, 420],
    [580, 260],
  ];
  const nodes: MapNode[] = [
    {
      id: "student",
      title: firstName(profile.name),
      description: `You are exploring ${path.title}.`,
      why: "This map turns a big career question into small next steps.",
      kind: "student",
      color: "emerald",
      x: 110,
      y: 260,
      done: false,
      minutes: 0,
      parent: null,
    },
    {
      id: "chosen-path",
      title: path.title,
      description: path.subtitle,
      why: path.fit,
      kind: "path",
      color: "coral",
      x: 360,
      y: 260,
      done: false,
      minutes: 0,
      parent: "student",
    },
    ...skills.map(
      (item, index): MapNode => ({
        id: nodeIds[index],
        title: item.title,
        description: item.description,
        why: item.why,
        kind: "skill",
        color: "amber",
        x: positions[index][0],
        y: positions[index][1],
        done: false,
        minutes: [45, 35, 50, 35, 30][index],
        parent:
          index === 3 ? nodeIds[0] : index === 4 ? nodeIds[2] : "chosen-path",
      }),
    ),
    {
      id: "first-project",
      title: projectTitles[focus],
      description: isSchool
        ? `Make a small, safe project that connects ${studentCue} with ${path.title}.`
        : `Use your new ${path.title} skills to make something one person can try, starting with ${studentCue}.`,
      why: "A finished mini-project is a practical way to discover what you enjoy.",
      kind: "project",
      color: "violet",
      x: 785,
      y: 260,
      done: false,
      minutes: 60,
      parent: "skill-practice",
    },
    {
      id: "first-opportunity",
      title: isSchool
        ? "Share & ask for feedback"
        : "Find a beginner-friendly opportunity",
      description: isSchool
        ? "Show your project to a teacher, friend, or family member."
        : "Look for a campus club, beginner event, or mentor who welcomes learners.",
      why: "A small conversation can lead to useful feedback and your next step.",
      kind: "opportunity",
      color: "cyan",
      x: 880,
      y: 420,
      done: false,
      minutes: 25,
      parent: "first-project",
    },
  ];

  const budget = Math.floor(safeHours(profile.hours) * 60);
  const scale = budget >= 480 ? 1.5 : budget >= 360 ? 1.25 : 1;
  const fitMin = (base: number) =>
    Math.min(90, Math.max(15, Math.round((base * scale) / 5) * 5));
  const candidateTasks: Task[] = [
    task(
      "foundation",
      `Learn: ${skills[0].title}`,
      `${skills[0].description} Use ${studentCue} as your starting example.`,
      fitMin(25),
      "lime",
      "skill-foundations",
      "learn",
    ),
    task(
      "discover",
      `Explore: ${skills[1].title}`,
      skills[1].description,
      fitMin(20),
      "lime",
      "skill-discovery",
      "learn",
    ),
    task(
      "practice",
      `Practice: ${skills[2].title}`,
      skills[2].description,
      fitMin(30),
      "lime",
      "skill-craft",
      "learn",
    ),
    task(
      "project",
      `Build: ${projectTitles[focus]}`,
      `Spend a focused session on the project node for ${path.title}, then save or share what you made.`,
      fitMin(40),
      "violet",
      "first-project",
      "build",
    ),
    task(
      "opportunity",
      isSchool
        ? `Share your ${path.title} idea for feedback`
        : `Explore 1 beginner ${path.title} opportunity`,
      isSchool
        ? "Show your sketch or notes to a teacher, friend, or senior and note one suggestion."
        : "Look up one beginner workshop, hackathon, or club related to this path and verify eligibility.",
      fitMin(20),
      "cyan",
      "first-opportunity",
      "apply",
    ),
    task(
      "identity",
      `Write your 3-line ${path.title} story`,
      `Draft a short note explaining why ${path.title} caught your eye and what small thing you are trying first.`,
      fitMin(20),
      "pink",
      "identity-first-story",
      "identity",
    ),
  ];
  let room = budget;
  const tasks: Task[] = [];
  for (const item of candidateTasks) {
    if (room < 15) break;
    const mins = Math.min(90, room, Math.max(15, item.minutes));
    tasks.push({ ...item, minutes: mins });
    room -= mins;
  }
  return { nodes, tasks };
}

export function generateMoreTasks(
  profile: Profile,
  path: CareerPath,
  existing: Task[],
): Task[] {
  const focus = resolveFocus(profile, path);
  const skills = focusSkills(focus);
  const isSchool = isSchoolStage(profile.level);
  const pool: Task[] = [
    task(
      "deep-dive",
      `Practice: ${skills[3].title}`,
      skills[3].description,
      25,
      "lime",
      "skill-practice",
      "learn",
    ),
    task(
      "explain",
      `Explain: ${skills[4].title}`,
      skills[4].description,
      20,
      "pink",
      "skill-communication",
      "identity",
    ),
    task(
      "readme",
      `Draft a README for your ${path.title} mini-project`,
      "Write what problem it solves, how you built it, and one thing you would improve next.",
      25,
      "violet",
      "first-project",
      "build",
    ),
    task(
      "roadmap-check",
      isSchool
        ? `Check subjects & streams for ${path.title}`
        : `Check 2 beginner role skills for ${path.title}`,
      isSchool
        ? "Write down which school subjects connect to this path and ask a teacher or counsellor about prerequisites."
        : "Read two beginner descriptions for this field and list the top 3 recurring skills.",
      20,
      "cyan",
      "chosen-path",
      "apply",
    ),
    task(
      "mock-q",
      `Practice 1 mock interview question for ${path.title}`,
      "Open Pro Identity and answer one friendly question out loud or in writing.",
      15,
      "pink",
      "identity-first-story",
      "identity",
    ),
    task(
      "sprint-20",
      `20-minute ${path.title} curiosity sprint`,
      "Watch or read one beginner example, then build or sketch a tiny version of your own.",
      20,
      "lime",
      "skill-foundations",
      "learn",
    ),
  ];
  const titles = new Set(existing.map((item) => item.title.toLowerCase()));
  const used = existing.reduce((sum, item) => sum + item.minutes, 0);
  let room = Math.max(0, Math.floor(safeHours(profile.hours) * 60) - used);
  const picked: Task[] = [];
  for (const item of pool) {
    if (picked.length >= 3 || room < 15) break;
    if (titles.has(item.title.toLowerCase())) continue;
    const mins = Math.min(90, room, Math.max(15, item.minutes));
    picked.push({ ...item, minutes: mins });
    titles.add(item.title.toLowerCase());
    room -= mins;
  }
  return picked;
}

export function generateProject(
  profile: Profile,
  path: CareerPath,
  node: MapNode,
): MiniProject {
  const forSchool = isSchoolStage(profile.level);
  const focus = resolveFocus(profile, path);
  const clue = (
    profile.subjects?.[0] ||
    profile.strengths?.[0] ||
    "a topic you care about"
  ).slice(0, 60);
  const minutes = Math.min(
    90,
    Math.max(30, Math.round(safeHours(profile.hours) * 15)),
  );
  const project: MiniProject = {
    title: (
      {
        design: "A clearer school information page",
        data: "A small data story",
        creative: "A short original story piece",
        teaching: "A five-minute peer lesson",
        business: "A small problem-solving idea",
        science: "A source-checked science explainer",
        hardware: "A paper prototype for a useful device",
        law: "A clear civic information guide",
        tech: "A one-feature study helper",
      } satisfies Record<MapFocus, string>
    )[focus],
    steps: [],
    minutes,
  };
  if (focus === "design") {
    project.steps = [
      `Choose a school or community task connected to ${clue} that feels confusing to complete.`,
      "Notice what information a person needs; ask permission before getting feedback and avoid collecting private details.",
      `Sketch a clearer sequence of screens or steps for ${path.title}, using labels and readable contrast.`,
      `Make a simple paper or digital prototype and use ${node.title} to add one helpful detail.`,
      "Ask one person to try it, make one improvement, and write what you learned about the user.",
    ];
  } else if (focus === "data") {
    project.steps = [
      `Choose one small question about ${clue} that a few rows of data could help explore.`,
      "Use a small public dataset or made-up examples only; do not collect personal information.",
      `Sort or count the values in a spreadsheet, then check the totals and labels carefully.`,
      "Make one simple chart with a clear title and labels that say what the values mean.",
      `Explain one pattern, one limitation, and how ${node.title} helped you present the result honestly.`,
    ];
  } else if (focus === "creative") {
    project.steps = [
      `Pick one idea from ${clue} that could become a short story, visual, performance, or media piece.`,
      "Plan a beginning, middle, and end with a few notes or a storyboard.",
      `Create a small original first draft using a tool or format that suits ${path.title}.`,
      "Check that any sources, music, images, or materials are original, permitted, or credited appropriately.",
      "Share it with a trusted person, ask what stayed with them, and make one thoughtful revision.",
    ];
  } else if (focus === "teaching") {
    project.steps = [
      `Choose one small idea connected to ${clue} that you can explain in five minutes.`,
      "Write one learning goal in plain language: what should a learner be able to do afterward?",
      `Plan an example, a short practice activity, and one quick check for understanding.`,
      "Offer the mini-lesson to a willing peer or family member and invite questions without pressure.",
      `Ask what helped, adjust one step, and note how ${node.title} supported the learner.`,
    ];
  } else if (focus === "business") {
    project.steps = [
      `Choose a small everyday problem related to ${clue}; describe who experiences it.`,
      "Ask one or two people what they need, with permission and without recording private information.",
      `Sketch a simple solution for ${path.title} and list the steps or fictional costs it might involve.`,
      "Make a paper mock-up or no-cost test; do not spend money or promise results.",
      "Collect feedback, write your assumptions, and name one practical improvement.",
    ];
  } else if (focus === "science") {
    project.steps = [
      `Turn your curiosity about ${clue} into one focused science or research question.`,
      "Find two trustworthy, dated sources and note what evidence each one uses.",
      "Plan a safe observation or comparison; ask a teacher before doing any experiment or handling materials.",
      `Make a simple diagram, table, or explainer showing what you found about ${path.title}.`,
      "State what the evidence supports, what remains uncertain, and what source or expert could help next.",
    ];
  } else if (focus === "hardware") {
    project.steps = [
      `Choose one small everyday need related to ${clue} for a device or robot to address.`,
      "Draw a paper design and label the parts, inputs, and expected output.",
      "Use a simulator or an adult-supervised beginner kit; do not handle tools or wiring without supervision.",
      `Test one safe response and record what happened when you changed ${node.title.toLowerCase()}.`,
      "Show the sketch or model, describe one limitation, and note the next safe improvement.",
    ];
  } else if (focus === "law") {
    project.steps = [
      `Choose a public-information question about a service or process connected to ${clue}.`,
      "Find the current official source and one trusted explainer; note the place and date they cover.",
      `Summarize the steps in plain language without presenting your work as legal advice.`,
      `Make a short checklist or flow for ${path.title}, with a note to check current eligibility on official pages.`,
      "Ask a teacher or trusted adult what is unclear, revise the guide, and list what still needs verification.",
    ];
  } else {
    project.steps = [
      `Choose one small study or everyday problem connected to ${clue} that a simple tool could help with.`,
      `Write the user story and sketch the steps for one feature in ${path.title}.`,
      `Build one small example using a beginner-friendly tool; use sample data, not private information.`,
      `Test it once and use ${node.title} to fix one confusing or unreliable detail.`,
      "Show the result to a friend, write what you learned, and choose one next improvement.",
    ];
  }
  if (forSchool)
    project.steps[0] = `As a ${profile.level} student, choose a safe, small topic connected to ${clue} and ${path.title}.`;
  return project;
}

export function generateChat(context: AIContext): {
  text: string;
  tasks: Task[];
} {
  const profile = context.profile;
  const name = firstName(profile.name);
  const pathName = context.path?.title ?? "your next career step";
  const doneNodes = (context.nodes ?? []).filter((node) => node.done);
  const nextSkill = context.nodes?.find(
    (node) => node.kind === "skill" && !node.done,
  );
  const pendingTasks = (context.tasks ?? []).reduce(
    (sum, item) => sum + Math.max(0, item.minutes),
    0,
  );
  const remaining = Math.max(
    0,
    Math.floor(safeHours(profile.hours) * 60) - pendingTasks,
  );
  const progress = doneNodes.length
    ? ` You have already completed ${doneNodes.length} map ${doneNodes.length === 1 ? "step" : "steps"}${doneNodes[0]?.title ? `, including ${doneNodes[0].title}` : ""}.`
    : " You do not need to have everything figured out before you begin.";
  const message = (context.message ?? "").trim().toLowerCase();
  let text: string;
  let drafts: Array<{
    title: string;
    description: string;
    color: Color;
    nodeId?: string;
  }> = [];

  if (/project|build|idea|make something|portfolio/.test(message)) {
    const projectNode = context.nodes?.find((node) => node.kind === "project");
    const idea =
      context.path && projectNode
        ? generateProject(profile, context.path, projectNode)
        : null;
    text = `${name}, try ${idea?.title ?? "a tiny study habit tracker"} for your ${pathName} path.${progress}\n\n${idea ? idea.steps.map((step, index) => `${index + 1}. ${step}`).join("\n") : "1. Sketch one study goal and seven day checkboxes.\n2. Make it as a simple webpage or prototype.\n3. Ask a classmate to try it and improve one detail."}\n\nKeep it small — your ${profile.hours} weekly hours are enough to begin.`;
    drafts = [
      {
        title: idea?.title ?? "A tiny study habit tracker",
        description:
          idea?.steps.join(" ") ??
          "Sketch a goal, build a simple tracker, and ask a classmate for feedback.",
        color: "violet",
      },
    ];
  } else if (/stuck|basic|beginner|overwhelm|confus|lost/.test(message)) {
    text = `You are not behind, ${name}. Let’s make ${pathName} feel smaller: pick one foundation skill, practise it briefly, then use it in a tiny example.${progress} Your ${safeHours(profile.hours)} weekly hours are a limit to respect, not a test you have to pass.`;
    drafts = [
      {
        title: "Choose one foundation skill",
        description:
          "Spend a short session on the first skill in your map; stop when your focus fades.",
        color: "amber",
        nodeId: nextSkill?.id,
      },
      {
        title: "Try one tiny practice",
        description:
          "Use the skill to make a small example and note one question to explore next.",
        color: "amber",
        nodeId: "skill-craft",
      },
    ];
  } else if (/first|next|start|what should/.test(message)) {
    text = `Start with one small, visible step, ${name}: ${context.nodes?.find((node) => node.kind === "skill" && !node.done)?.title ?? "pick a foundation skill"} for ${pathName}.${progress} A focused session is enough to get moving.`;
    drafts = [
      {
        title: "Take your first small step",
        description: `Work on the first unfinished skill for ${pathName}, then save what you learned.`,
        color: "amber",
        nodeId: nextSkill?.id,
      },
    ];
  } else if (/choose|career|path|fit|which/.test(message)) {
    text = `It is okay to explore before deciding, ${name}. For ${pathName}, try one short activity and notice whether you enjoy the process as well as the result.${progress} Your interest in ${profile.interest === "unsure" ? "trying things out" : profile.interest} is a useful clue, not a box you have to stay inside.`;
    drafts = [
      {
        title: "Run a quick fit check",
        description:
          "Try one beginner activity on this path and write down what felt energising or frustrating.",
        color: "coral",
      },
    ];
  } else {
    text = `I’m here to help you make ${pathName} manageable, ${name}. You have ${safeHours(profile.hours)} hours a week, so we can focus on a few small steps rather than doing everything at once.${progress}`;
    drafts = [
      {
        title: "Pick one doable step",
        description:
          "Choose a short task from your map and focus on finishing just that.",
        color: "amber",
      },
    ];
  }

  if (!/project|build|idea|make something|portfolio/.test(message)) {
    text += `\n\n1. ${drafts[0]?.description ?? "Pick one small skill to practise."}\n2. Spend 25 minutes trying it, then save one example.\n3. Check your step off and write down one question for next time.`;
  }
  const tasks: Task[] = [];
  let budget = remaining;
  for (const draft of drafts) {
    if (budget <= 0) break;
    if (budget < 15) break;
    const minutes = Math.min(drafts.length === 1 ? 45 : 35, 90, budget);
    if (minutes < 15) break;
    tasks.push(
      task(
        "buddy",
        draft.title,
        draft.description,
        minutes,
        draft.color,
        draft.nodeId,
      ),
    );
    budget -= minutes;
  }
  if (remaining <= 0) {
    text +=
      " Your planned week is already full, so I have not added another task. You can swap one in or save this idea for next week.";
  }
  return { text, tasks };
}

export function generateSample(): CareerState {
  const sampleCareer = CAREER_ENTRIES.find(
    (entry) => entry.id === "ux-product-designer",
  );
  if (!sampleCareer)
    throw new Error(
      "The sample UX career path is missing from the offline catalog.",
    );
  const path: CareerPath = {
    ...careerToPath(sampleCareer),
    color: "coral",
    fit: "Maya is curious about websites and design, likes creative work and explaining ideas, and wants to make digital experiences easier for people.",
  };
  const { nodes, tasks } = generateMap(SAMPLE_PROFILE, path);
  const firstSkill = nodes.find((node) => node.id === "skill-foundations");
  if (firstSkill) firstSkill.done = true;
  if (tasks[0]) tasks[0].done = true;
  return {
    profile: SAMPLE_PROFILE,
    path,
    nodes,
    tasks,
    chat: [],
    sound: true,
    view: "overview",
  };
}
