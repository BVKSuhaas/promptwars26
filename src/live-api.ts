import type { AIContext } from "../shared/types";

export interface LiveResult<T> { data: T; source: "gemini" | "local"; notice?: string }
export const LOCAL_NOTICE = "Live AI is unavailable. You can retry; your saved work is unchanged.";

// Bound headers AND body parsing. Abort alone does not settle a stalled mock or
// every transport; the race guarantees that loading controls are always released.
export async function liveJson(url: string, init: RequestInit = {}, timeoutMs = 12000): Promise<any> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      (async () => {
        const response = await fetch(url, { ...init, signal: controller.signal });
        if (!response.ok) throw new Error(response.status === 429
          ? "Too many requests. Wait a minute and retry."
          : response.status === 401 ? "Live AI access is unavailable. Refresh and retry shortly."
          : "Live AI could not be reached. Retry shortly.");
        return await response.json();
      })(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(new Error("Live AI timed out. Retry shortly.")); }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}
export function validLiveResult(value: any): boolean {
  return !!value && (value.source === "gemini" || value.source === "local") && !!value.data;
}
export function resultLabel(result: { source: string; notice?: string }): string {
  return result.source === "gemini" ? "Live AI result · verify important details."
    : `Built-in result · not live AI. ${result.notice || LOCAL_NOTICE}`;
}
export async function requestAgent(action: "interview" | "opportunities", context: AIContext): Promise<LiveResult<any>> {
  const result = await liveJson("/api/guest/agent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, context }) });
  if (!validLiveResult(result) || (action === "interview"
    ? typeof result.data.text !== "string" || !result.data.text.trim()
    : !Array.isArray(result.data.types) || result.data.types.length !== 3 || !result.data.types.every((item: any) => item && [item.title, item.description, item.who].every((text) => typeof text === "string" && text.trim())))) {
    throw new Error("Live AI returned an unreadable result. Retry shortly.");
  }
  return result;
}
