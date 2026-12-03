import type { AIContext, ChatMessage, Task } from "../shared/types";
import { buddyResponse } from "../shared/future-model";

/** Recognize app-generated legacy notices, not mentions in real user/model writing. */
export function isBuddyServiceNotice(text: string): boolean {
  return /^(?:The AI guide is not connected|I could not reach the AI guide|Your local career guide is here while|(?:Claude|Gemini|Nox) (?:is not connected|isn’t configured|could not|couldn’t|did not|returned|is temporarily|blocked)|The (?:Buddy|Nox) service (?:is|could|did))/.test(text.trim());
}

export function noxServiceCopy(text: string): string {
  return text.replace(/\bMy Buddy\b|\b(?:Buddy|Gemini|Claude)\b/g, "Nox")
    .replace(/\bGoogle API key\b/g, "service credentials")
    .replace(/\bGoogle key\b/g, "service credentials");
}

/** Rebrand controlled notices/examples at display time; keep saved replies intact. */
export function noxMessageText(message: ChatMessage): string {
  if (message.role !== "assistant") return message.text;
  if (message.source === "notice" || isBuddyServiceNotice(message.text)) return noxServiceCopy(message.text);
  return message.text.replace(/^(\*Offline (?:example|planner) · )not a Gemini reply(\.\*)/, "$1not a live AI reply$2");
}

export const BUDDY_STARTERS = {
  write: "Write a warm thank-you email to a teacher who helped me through a tough week.",
  learn: "Why does the sky look blue? Explain it with a simple example.",
  career: "What should I work on next in my career plan?",
  create: "Write a six-word story about starting over.",
};

/** Keep the newest complete exchanges, not stored cards, failed replies or seeded welcomes. */
export function buddyContext(input: AIContext): AIContext {
  const previous = (input.history || []).filter((m) =>
    !/^welcome(?:-|$)/.test(m.id) && m.source !== "notice" && m.text.trim() &&
    !(m.role === "assistant" && isBuddyServiceNotice(m.text)),
  );
  const history: ChatMessage[] = [];
  let room = 12000;
  for (const message of previous.slice(-12).reverse()) {
    if (room < 1) break;
    const text = message.text.slice(0, Math.min(8000, room));
    room -= text.length;
    history.unshift({ id: message.id, role: message.role, text, source: message.source });
  }
  while (history.length && history[0].role !== "user") history.shift();
  const bounded: AIContext = {
    ...input, history,
    nodes: (input.nodes || []).slice(-36).map(n => ({ ...n, description: n.description.slice(0, 180), why: n.why.slice(0, 100) })),
    tasks: (input.tasks || []).slice(-40).map(t => ({ ...t, description: t.description.slice(0, 140) })),
    savedIdeas: (input.savedIdeas || []).slice(-12).map(s => s.slice(0, 200)),
  };
  // Leave headroom under the Express request limit, even for long non-ASCII drafts.
  const bytes = () => new TextEncoder().encode(JSON.stringify(bounded)).length;
  while (bytes() > 89000) {
    if (bounded.history?.length) bounded.history.shift();
    else if (bounded.tasks?.length) bounded.tasks.shift();
    else if (bounded.nodes?.length) bounded.nodes.shift();
    else break;
  }
  return bounded;
}

type BuddyResult = { data: { text: string; tasks: Task[] }; source: "local" | "notice" };

/** A tiny offline demo, not a second AI provider. Never answer an unrelated request with career advice. */
export function unavailableBuddy(context: AIContext, reason: string): BuddyResult {
  const question = context.message?.trim() || "";
  let text: string | undefined;
  let label = "example";
  let tasks: Task[] = [];
  if (question === BUDDY_STARTERS.write) {
    text = `**Subject: Thank you for last week**\n\nDear [Teacher’s name],\n\nThank you for checking in on me last week. I was finding it hard to keep up, and you made it easier to say so. Breaking the work into smaller pieces helped me start again instead of staring at a blank page.\n\nI especially appreciated that you asked how I was doing before asking about the assignment. That meant a lot.\n\nBest,\n${context.profile.name.trim() || "[Your name]"}`;
  } else if (question === BUDDY_STARTERS.learn) {
    text = "Sunlight looks white, but it contains many colors. Air molecules scatter shorter wavelengths, including blue, more strongly than longer wavelengths like red. So when you look away from the Sun, blue light still reaches your eyes from across the sky.\n\nThink about sunset: sunlight travels through more air before reaching you. Much of the blue light scatters out of the direct path, leaving warmer reds and oranges.";
  } else if (question === BUDDY_STARTERS.create) {
    text = "House gone. Seeds in her pocket.";
  } else if (question === BUDDY_STARTERS.career || /^(?:help me )?(?:plan my (?:career )?week|what should i do first)\s*[?.!]*$/i.test(question)) {
    const plan = buddyResponse({ ...context, message: "Plan my week" });
    label = "planner";
    text = plan.text;
    tasks = plan.tasks;
  }
  return text
    ? { source: "local", data: { text: `*Offline ${label} · not a live AI reply.*\n\n${text}`, tasks } }
    : { source: "notice", data: { text: noxServiceCopy(reason), tasks: [] } };
}
