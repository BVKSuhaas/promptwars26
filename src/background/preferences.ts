export const BACKGROUND_KEY = "careeros.background.v1";
export const BACKGROUND_MOTION_KEY = "careeros.background.pause.v1";
export const BACKGROUNDS = [
  { id: "still", name: "Plain black", description: "Just the essentials" },
  { id: "water", name: "Water", description: "Slow ripples in a quiet pool" },
  { id: "snow", name: "Snowfall", description: "Gentle snowfall on black" },
  { id: "starfield", name: "Starfield", description: "A quiet constellation" },
  { id: "aurora", name: "Aurora", description: "Soft ribbons of golden light" },
] as const;
export type BackgroundKind = typeof BACKGROUNDS[number]["id"];
export function parseBackground(value: unknown): BackgroundKind {
  return BACKGROUNDS.some(({ id }) => id === value) ? value as BackgroundKind : "still";
}
export function readBackground(storage?: Pick<Storage, "getItem">): BackgroundKind {
  try { return parseBackground(storage?.getItem(BACKGROUND_KEY)); } catch { return "still"; }
}
export function readMotionPaused(storage?: Pick<Storage, "getItem">): boolean {
  try { return storage?.getItem(BACKGROUND_MOTION_KEY) === "true"; } catch { return false; }
}
export function writePreference(storage: Pick<Storage, "setItem"> | undefined, key: string, value: string): boolean {
  try { if (!storage) return false; storage.setItem(key, value); return true; } catch { return false; }
}
export function canAnimateBackground(kind: BackgroundKind, reduced: boolean, paused: boolean, visible: boolean): boolean {
  return kind !== "still" && !reduced && !paused && visible;
}
/** Stable decoration: no randomness on render, resize loops, timers or canvas. */
export const PARTICLES = Array.from({ length: 64 }, (_, index) => ({
  x: ((index * 47 + 13) % 101),
  y: ((index * 31 + 7) % 101),
  size: 1.4 + (index % 5) * 0.45,
  opacity: 0.24 + (index % 4) * 0.1,
  duration: 28 + (index % 9) * 3,
  delay: -((index * 17) % 53),
}));
