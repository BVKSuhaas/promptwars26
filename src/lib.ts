import { workspaceStorage } from "./account/storage";
import type {
  CareerState,
  AIContext,
  MapNode,
  Task,
  ChatMessage,
  Profile,
  CareerPath,
} from "../shared/types";
import {
  generatePaths,
  generateMap,
  generateProject,
} from "../shared/generators";
import { buddyContext, unavailableBuddy } from "./buddy-client";
import { liveJson, validLiveResult, LOCAL_NOTICE } from "./live-api";
export const STORAGE_KEY = "careeros.v1";
export const emptyState: CareerState = {
  profile: null,
  path: null,
  nodes: [],
  tasks: [],
  chat: [],
  sound: false,
  view: "overview",
};
const colors = [
  "coral",
  "emerald",
  "amber",
  "violet",
  "cyan",
  "pink",
  "lime",
  "sky",
  "magenta",
];
const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);
const textFields = (value: Record<string, unknown>, fields: string[]) =>
  fields.every((field) => typeof value[field] === "string");
export const validTask = (value: unknown): value is Task =>
  isObject(value) &&
  textFields(value, ["id", "title", "description"]) &&
  typeof value.done === "boolean" &&
  typeof value.minutes === "number" &&
  Number.isFinite(value.minutes) &&
  value.minutes >= 0 &&
  colors.includes(String(value.color));
export const validNode = (value: unknown): value is MapNode =>
  isObject(value) &&
  textFields(value, ["id", "title", "description", "why"]) &&
  [
    "student",
    "path",
    "skill",
    "project",
    "opportunity",
    "identity",
    "milestone",
  ].includes(String(value.kind)) &&
  colors.includes(String(value.color)) &&
  typeof value.done === "boolean" &&
  [value.x, value.y, value.minutes].every(
    (number) => typeof number === "number" && Number.isFinite(number),
  ) &&
  (value.parent === null || typeof value.parent === "string");
const validProfile = (value: unknown): value is Profile =>
  isObject(value) &&
  textFields(value, ["name", "level", "confusion"]) &&
  [
    "ai",
    "design",
    "data",
    "unsure",
    "software",
    "cybersecurity",
    "games",
    "robotics",
    "business",
    "health",
    "social-impact",
    "media",
    "teaching",
    "science",
    "law",
    "arts",
  ].includes(String(value.interest)) &&
  ["interests", "subjects", "strengths", "confusions", "quizAnswers"].every(
    (key) =>
      value[key] === undefined ||
      (Array.isArray(value[key]) &&
        (value[key] as unknown[]).every((item) => typeof item === "string")),
  ) &&
  ["stream", "streamOther", "branch", "branchOther"].every(
    (key) => value[key] === undefined || typeof value[key] === "string",
  ) &&
  (value.interests === undefined ||
    (value.interests as string[]).every((interest) =>
      [
        "ai",
        "design",
        "data",
        "unsure",
        "software",
        "cybersecurity",
        "games",
        "robotics",
        "business",
        "health",
        "social-impact",
        "media",
        "teaching",
        "science",
        "law",
        "arts",
      ].includes(interest),
    )) &&
  typeof value.hours === "number" &&
  Number.isFinite(value.hours) &&
  value.hours > 0;
const validPath = (value: unknown): value is CareerPath =>
  isObject(value) &&
  textFields(value, ["id", "title", "subtitle", "fit", "tradeoff"]) &&
  Array.isArray(value.tags) &&
  value.tags.every((tag) => typeof tag === "string") &&
  colors.includes(String(value.color));
const validChat = (value: unknown): value is ChatMessage =>
  isObject(value) &&
  textFields(value, ["id", "text"]) &&
  ["user", "assistant"].includes(String(value.role)) &&
  (value.tasks === undefined ||
    (Array.isArray(value.tasks) && value.tasks.every(validTask)));
export function loadState(): CareerState {
  try {
    const saved: unknown = JSON.parse(
      workspaceStorage.getItem(STORAGE_KEY) || "null",
    );
    if (
      !isObject(saved) ||
      !Array.isArray(saved.nodes) ||
      !saved.nodes.every(validNode) ||
      !Array.isArray(saved.tasks) ||
      !saved.tasks.every(validTask) ||
      !Array.isArray(saved.chat) ||
      !saved.chat.every(validChat)
    )
      return emptyState;
    const profile = validProfile(saved.profile) ? saved.profile : null;
    const path = validPath(saved.path) ? saved.path : null;
    if (!profile || !path)
      return { ...emptyState, sound: saved.sound === true };
    return {
      profile,
      path,
      nodes: saved.nodes,
      tasks: saved.tasks,
      chat: saved.chat,
      sound: saved.sound === true,
      view: [
        "overview",
        "map",
        "week",
        "buddy",
        "library",
        "learn",
        "build",
        "radar",
        "identity",
        "jobs",
        "simulator",
        "career-profile",
        "account-profile",
      ].includes(String(saved.view))
        ? (saved.view as CareerState["view"])
        : "overview",
    };
  } catch {
    return emptyState;
  }
}
export function localResult(action: string, context: AIContext): unknown {
  if (action === "paths") return { paths: generatePaths(context.profile) };
  if (action === "map") return generateMap(context.profile, context.path!);
  if (action === "project")
    return generateProject(context.profile, context.path!, context.node!);
  return unavailableBuddy(context, "Nox couldn’t be reached. Try your message again when the connection is back.").data;
}
export async function requestAI<T>(
  action: string,
  context: AIContext,
): Promise<{ data: T; source: string; notice?: string }> {
  try {
    const result = await liveJson(action === "chat" ? "/api/guest/agent" : "/api/guest/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, context: action === "chat" ? buddyContext(context) : context }),
    }, action === "chat" ? 35000 : 12000);
    const data = result.data;
    const correct =
      action === "paths"
        ? Array.isArray(data?.paths) &&
          data.paths.length === 3 &&
          data.paths.every(validPath)
        : action === "map"
          ? Array.isArray(data?.nodes) &&
            data.nodes.every(validNode) &&
            Array.isArray(data.tasks) &&
            data.tasks.every(validTask)
          : action === "project"
            ? typeof data?.title === "string" &&
              Array.isArray(data.steps) &&
              data.steps.length >= 4 &&
              data.steps.length <= 6 &&
              data.steps.every((step: unknown) => typeof step === "string") &&
              Number.isFinite(data.minutes)
            : typeof data?.text === "string" &&
              Array.isArray(data.tasks) &&
              data.tasks.every(validTask);
    if (!correct) throw new Error("Invalid response");
    if (action === "chat") {
      if (result.source === "notice") return unavailableBuddy(context, data.text) as { source: string; data: T };
      if (result.source !== "gemini" || !data.text.trim()) throw new Error("Invalid chat result");
    }
    else if (!validLiveResult(result)) throw new Error("Invalid response source");
    return result;
  } catch (error) {
    if (action === "chat") return unavailableBuddy(context, `Nox couldn’t be reached. ${error instanceof Error ? error.message : "Check your connection and retry your message."} The built-in starters also work offline.`) as { source: string; data: T };
    return {
      data: localResult(action, context) as T,
      source: "local",
      notice: LOCAL_NOTICE,
    };
  }
}
let audio: AudioContext | undefined;
export function playSound(
  enabled: boolean,
  kind: "pop" | "done" | "celebrate" = "pop",
) {
  if (!enabled) return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const notes =
      kind === "celebrate"
        ? [523.25, 659.25, 783.99]
        : kind === "done"
          ? [659.25, 880]
          : [420];
    notes.forEach((frequency, index) => {
      const oscillator = audio!.createOscillator();
      const gain = audio!.createGain();
      const start =
        audio!.currentTime + (kind === "celebrate" ? 0 : index * 0.1);
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      if (kind === "pop")
        oscillator.frequency.exponentialRampToValueAtTime(180, start + 0.08);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.07, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
      oscillator.connect(gain);
      gain.connect(audio!.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.26);
    });
  } catch {
    /* Audio is optional and never blocks a student action. */
  }
}
export const formatTime = (minutes: number) =>
  minutes < 60
    ? `${minutes} min`
    : `${Math.round((minutes / 60) * 10) / 10} hr`;
export function readiness(state: CareerState) {
  const total = state.nodes.length + state.tasks.length;
  const done =
    state.nodes.filter((node) => node.done).length +
    state.tasks.filter((task) => task.done).length;
  return total ? Math.round((done / total) * 100) : 0;
}
