import { useEffect, useState } from "react";
import { liveJson } from "../live-api";

export function useLiveSetup(scope: "nox" | "tools" = "nox") {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setConfigured(null);
    void liveJson(scope === "nox" ? "/api/guest/status" : "/api/guest/status?scope=tools", { cache: "no-store" }, 5000)
      .then((result) => {
        if (typeof result?.configured !== "boolean") throw new Error("Invalid setup status");
        if (active) setConfigured(result.configured);
      })
      .catch(() => { /* Setup failure must never block the workspace. */ })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt, scope]);
  return { configured, loading, retry: () => setAttempt((value) => value + 1) };
}
export function setupLabel(configured: boolean | null, loading: boolean): string {
  return loading ? "Checking live AI setup… You can keep working."
    : configured === true ? "Live AI is set up. Availability is checked when you send a request."
    : configured === false ? "Live AI isn’t connected. Your saved work and built-in suggestions are still available."
    : "Live AI status is unavailable. Recheck or try a request; you can keep working.";
}
export default function LiveStatus() {
  const status = useLiveSetup("tools");
  return <div className="explore-live-message" role="status" style={{ fontSize: 12, margin: "12px 0", lineHeight: 1.6 }}>
    <p>{setupLabel(status.configured, status.loading)}</p>
    <button type="button" disabled={status.loading} onClick={status.retry}>Recheck AI setup</button>
  </div>;
}
