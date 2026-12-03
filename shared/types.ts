export type Color =
  | "coral"
  | "emerald"
  | "amber"
  | "violet"
  | "cyan"
  | "pink"
  | "lime"
  | "sky"
  | "magenta";
export type Interest =
  | "ai"
  | "design"
  | "data"
  | "unsure"
  | "software"
  | "cybersecurity"
  | "games"
  | "robotics"
  | "business"
  | "health"
  | "social-impact"
  | "media"
  | "teaching"
  | "science"
  | "law"
  | "arts";
export interface Profile {
  name: string;
  level: string;
  /** Legacy single-interest field retained for current generators and callers. */
  interest: Interest;
  hours: number;
  /** Legacy single-confusion field retained for current generators and callers. */
  confusion: string;
  interests?: Interest[];
  subjects?: string[];
  strengths?: string[];
  confusions?: string[];
  stream?: string;
  streamOther?: string;
  branch?: string;
  branchOther?: string;
  quizAnswers?: string[];
}
export interface CareerPath {
  id: string;
  title: string;
  subtitle: string;
  fit: string;
  tradeoff: string;
  tags: string[];
  color: Color;
}
export interface MapNode {
  id: string;
  title: string;
  description: string;
  why: string;
  kind:
    | "student"
    | "path"
    | "skill"
    | "project"
    | "opportunity"
    | "identity"
    | "milestone";
  color: Color;
  x: number;
  y: number;
  done: boolean;
  minutes: number;
  parent: string | null;
}
export interface Task {
  id: string;
  title: string;
  description: string;
  minutes: number;
  done: boolean;
  color: Color;
  nodeId?: string;
  category?: "learn" | "build" | "apply" | "identity";
}
export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  tasks?: Task[];
  source?: string;
}
export interface MiniProject {
  title: string;
  steps: string[];
  minutes: number;
}
export interface CareerState {
  profile: Profile | null;
  path: CareerPath | null;
  nodes: MapNode[];
  tasks: Task[];
  chat: ChatMessage[];
  sound: boolean;
  view:
    | "overview"
    | "map"
    | "week"
    | "buddy"
    | "library"
    | "learn"
    | "build"
    | "radar"
    | "identity"
    | "jobs"
    | "simulator"
    | "career-profile"
    | "account-profile";
}
export interface AIContext {
  profile: Profile;
  path?: CareerPath | null;
  nodes?: MapNode[];
  tasks?: Task[];
  message?: string;
  node?: MapNode;
  history?: ChatMessage[];
  savedIdeas?: string[];
  lastViewedNode?: MapNode | null;
  streak?: number;
}
