import type { AIContext } from "../shared/types";
import { futureChat, futureLetter, futureTimeline } from "../shared/future-model";
import { liveJson, validLiveResult, LOCAL_NOTICE, type LiveResult } from "./live-api";
export async function requestFuture(
  action: "timeline" | "futureChat" | "letter",
  context: AIContext & { jump: number; message?: string },
): Promise<LiveResult<any>> {
  const fallback = () => action === "timeline" ? futureTimeline(context)
    : action === "letter" ? futureLetter(context) : futureChat(context);
  try {
    const result = await liveJson("/api/guest/future", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, context }),
    });
    const data = result?.data;
    const text = (value: unknown) => typeof value === "string" && !!value.trim();
    const valid = action === "timeline"
      ? Array.isArray(data?.events) && data.events.length >= 4 && data.events.length <= 6 && data.events.every((item: any) => item && [item.phase, item.title, item.description].every(text))
      : text(data?.text) && (action !== "letter" || (Array.isArray(data.tasks) && data.tasks.length === 3));
    if (!validLiveResult(result) || !valid) throw new Error("Live AI returned an unreadable reflection. Retry shortly.");
    return result;
  } catch (error) {
    return { data: fallback(), source: "local", notice: `${error instanceof Error ? error.message : LOCAL_NOTICE} Built-in reflection is shown; the rest of your workspace remains available.` };
  }
}
