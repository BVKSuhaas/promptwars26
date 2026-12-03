import { workspaceStorage } from "./account/storage";
import type { CareerPath, MapNode, Profile, Task } from "../shared/types";
import type { PortfolioProject } from "../shared/careers";
import { validNode, validTask } from "./lib";
export const PALETTE = {
  coral: "#C6A76B",
  emerald: "#C6A76B",
  amber: "#C6A76B",
  violet: "#C6A76B",
  cyan: "#C6A76B",
  pink: "#C6A76B",
  lime: "#C6A76B",
  sky: "#C6A76B",
  magenta: "#C6A76B",
};
export const LEGEND = [
  ["coral", "Career paths"],
  ["emerald", "Completed & strengths"],
  ["amber", "Next steps & gaps"],
  ["violet", "Projects"],
  ["cyan", "Opportunities"],
  ["pink", "Professional identity"],
  ["lime", "Learning practice"],
  ["sky", "Roadmap milestones"],
  ["magenta", "Nox & Future Self"],
] as const;
export interface PathSnapshot {
  nodes: MapNode[];
  tasks: Task[];
}
export interface Extras {
  savedIdeas: string[];
  portfolio: PortfolioProject[];
  activeWeeks: string[];
  reducedMotion: boolean;
  pathSnapshots: Record<string, PathSnapshot>;
  lastViewedNode: string | null;
  remindersEnabled: boolean;
  reminderIntervalMin: number;
}
export const EXTRAS_KEY = "careeros.extras.v2";
export const EMPTY_EXTRAS: Extras = {
  savedIdeas: [],
  portfolio: [],
  activeWeeks: [],
  reducedMotion: false,
  pathSnapshots: {},
  lastViewedNode: null,
  remindersEnabled: true,
  reminderIntervalMin: 15,
};
export function loadExtras(): Extras {
  try {
    const value = JSON.parse(workspaceStorage.getItem(EXTRAS_KEY) || "null");
    if (!value || typeof value !== "object") return EMPTY_EXTRAS;
    const portfolio = Array.isArray(value.portfolio)
      ? value.portfolio.filter(
          (item: any) =>
            item &&
            typeof item.id === "string" &&
            typeof item.title === "string" &&
            typeof item.description === "string" &&
            typeof item.readme === "string" &&
            Array.isArray(item.skills) &&
            item.skills.every((skill: any) => typeof skill === "string"),
        )
      : [];
    const snapshots =
      value.pathSnapshots && typeof value.pathSnapshots === "object"
        ? Object.fromEntries(
            Object.entries(value.pathSnapshots).filter(
              ([, item]: [string, any]) =>
                item &&
                Array.isArray(item.nodes) &&
                item.nodes.every(validNode) &&
                item.nodes.some((node: MapNode) => node.kind === "student") &&
                Array.isArray(item.tasks) &&
                item.tasks.every(validTask),
            ),
          )
        : {};
    return {
      ...EMPTY_EXTRAS,
      savedIdeas: Array.isArray(value.savedIdeas)
        ? value.savedIdeas
            .filter((item: any) => typeof item === "string")
            .slice(-50)
        : [],
      portfolio,
      activeWeeks: Array.isArray(value.activeWeeks)
        ? value.activeWeeks.filter(
            (item: any) =>
              typeof item === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item),
          )
        : [],
      pathSnapshots: snapshots as Record<string, PathSnapshot>,
      lastViewedNode:
        typeof value.lastViewedNode === "string" ? value.lastViewedNode : null,
      reducedMotion: value.reducedMotion === true,
      remindersEnabled: value.remindersEnabled !== false,
      reminderIntervalMin:
        typeof value.reminderIntervalMin === "number" &&
        [1, 15, 30, 60].includes(value.reminderIntervalMin)
          ? value.reminderIntervalMin
          : 15,
    };
  } catch {
    return EMPTY_EXTRAS;
  }
}
export function weekKey(date = new Date()): string {
  const start = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  const day = start.getUTCDay();
  start.setUTCDate(start.getUTCDate() - ((day + 6) % 7));
  return start.toISOString().slice(0, 10);
}
export function streakFrom(weeks: string[]): number {
  const distinct = new Set(weeks);
  const date = new Date(`${weekKey()}T12:00:00Z`);
  let count = 0;
  if (!distinct.has(weekKey(date))) date.setUTCDate(date.getUTCDate() - 7);
  while (distinct.has(weekKey(date))) {
    count++;
    date.setUTCDate(date.getUTCDate() - 7);
  }
  return count;
}
export function enrichMap(
  nodes: MapNode[],
  profile: Profile,
  path: CareerPath,
  resetLayout = false,
): MapNode[] {
  const positions: Record<string, [number, number]> = {
    student: [500, 360],
    "chosen-path": [500, 100],
    "skill-foundations": [230, 210],
    "skill-discovery": [150, 360],
    "skill-craft": [230, 510],
    "skill-practice": [500, 570],
    "skill-communication": [760, 510],
    "first-project": [850, 360],
    "first-opportunity": [760, 210],
  };
  const skillPositions: Array<[number, number]> = [
    [230, 210],
    [150, 360],
    [230, 510],
    [500, 570],
    [760, 510],
  ];
  let skillIndex = 0;
  const mapped = nodes.map((node) => {
    const fallback: [number, number] =
      node.kind === "student"
        ? [500, 360]
        : node.kind === "path"
          ? [500, 100]
          : node.kind === "skill"
            ? skillPositions[skillIndex++] || [node.x, node.y]
            : node.kind === "project"
              ? [850, 360]
              : node.kind === "opportunity"
                ? [760, 210]
                : [node.x, node.y];
    const pos = resetLayout ? positions[node.id] || fallback : [node.x, node.y];
    return {
      ...node,
      x: pos[0],
      y: pos[1],
      color: node.done
        ? "emerald"
        : node.kind === "skill"
          ? node.id === "skill-foundations"
            ? "lime"
            : "amber"
          : node.kind === "path"
            ? "coral"
            : node.color,
    } as MapNode;
  });
  const student = mapped.find((node) => node.kind === "student");
  if (!mapped.some((node) => node.kind === "identity"))
    mapped.push({
      id: "identity-first-story",
      title: "Tell your project story",
      description:
        "A short, honest description of what you built and learned. Your first portfolio starts small.",
      why: `For ${path.title}, clear examples help others see your thinking. School students can begin with a project story, not a formal job application.`,
      kind: "identity",
      color: "pink",
      x: 850,
      y: 635,
      done: false,
      minutes: 30,
      parent: student?.id || null,
    } as MapNode);
  if (!mapped.some((node) => node.kind === "milestone"))
    mapped.push({
      id: "milestone-next-month",
      title: "Your next 30 days",
      description: `Build a small learning habit that fits ${profile.hours} weekly hours. One finished example is enough to begin.`,
      why: "A short milestone gives you direction without needing your whole life planned.",
      kind: "milestone",
      color: "sky",
      x: 500,
      y: 665,
      done: false,
      minutes: 20,
      parent: student?.id || null,
    } as MapNode);
  return mapped;
}
export function simpleNodes(nodes: MapNode[]): MapNode[] {
  const core = nodes.filter(
    (node) => node.kind === "student" || node.kind === "path",
  );
  const nextSkills = nodes
    .filter((node) => node.kind === "skill" && !node.done)
    .slice(0, 1);
  const fallbackSkill =
    nextSkills.length > 0
      ? nextSkills
      : nodes.filter((node) => node.kind === "skill").slice(0, 1);
  const branches = ["project", "opportunity", "identity"].flatMap(
    (kind) => nodes.filter((node) => node.kind === kind).slice(0, 1),
  );
  const chosen = [...core, ...fallbackSkill, ...branches].slice(0, 6);
  const studentId = core.find((item) => item.kind === "student")?.id || null;
  const pathId = core.find((item) => item.kind === "path")?.id || studentId;
  const skillId = fallbackSkill[0]?.id || pathId;
  const projectId = branches.find((item) => item.kind === "project")?.id || skillId;
  const oppId = branches.find((item) => item.kind === "opportunity")?.id || projectId;
  const cleanPositions: Record<string, [number, number]> = {
    student: [130, 355],
    path: [375, 195],
    skill: [375, 515],
    project: [655, 225],
    opportunity: [655, 490],
    identity: [885, 355],
  };
  const cleanParent = (node: MapNode): string | null => {
    if (node.kind === "student") return null;
    if (node.kind === "path") return studentId;
    if (node.kind === "skill") return pathId;
    if (node.kind === "project") return skillId;
    if (node.kind === "opportunity") return projectId;
    if (node.kind === "identity") return oppId;
    return studentId;
  };
  return chosen.map((node) => {
    const pos = cleanPositions[node.kind];
    return {
      ...node,
      x: pos ? pos[0] : node.x,
      y: pos ? pos[1] : node.y,
      parent: cleanParent(node),
    };
  });
}

export function linkedNodeDone(
  tasks: Task[],
  taskId: string,
  done: boolean,
): boolean {
  const task = tasks.find((item) => item.id === taskId);
  return (
    done ||
    Boolean(
      task?.nodeId &&
        tasks.some(
          (other) =>
            other.id !== taskId && other.nodeId === task.nodeId && other.done,
        ),
    )
  );
}
