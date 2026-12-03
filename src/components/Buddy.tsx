import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowUp, BookOpen, Check, ChevronRight, Copy, Heart, Map,
  MoreHorizontal, PenLine, Plus, RotateCcw, ShieldCheck, Sparkles,
  Trash2, WandSparkles, Compass, Info,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ChatMessage, Task } from "../../shared/types";
import { formatTime } from "../lib";
import { BUDDY_STARTERS, isBuddyServiceNotice, noxMessageText } from "../buddy-client";
import { setupLabel, useLiveSetup } from "./LiveStatus";

// Imported by src/main.tsx so Node-based SSR tests can load this component.
interface Props {
  messages: ChatMessage[];
  busy: boolean;
  onSend: (message: string) => void;
  onAdd: (tasks: Task[]) => void;
  tasks: Task[];
  name: string;
  compact?: boolean;
  preview?: boolean;
  onRegenerate?: () => void;
  onClear?: () => void;
  onSaveIdea?: (text: string) => void;
  onAddMap?: (task: Task) => void;
  onFuture?: () => void;
  savedIdeas?: string[];
}

const starters = [
  {
    title: "Find the right words", category: "Writing", icon: PenLine,
    description: "An email, a first draft, or a clearer sentence.",
    prompt: BUDDY_STARTERS.write,
  },
  {
    title: "Make it click", category: "Study & everyday questions", icon: BookOpen,
    description: "Break down a topic. Get a fresh perspective.",
    prompt: BUDDY_STARTERS.learn,
  },
  {
    title: "Explore a next step", category: "Career & projects", icon: Compass,
    description: "Compare possibilities without deciding your whole future.",
    prompt: BUDDY_STARTERS.career,
  },
];

// Both seed IDs occur in older persisted data. They are not actual conversation.
function isSeed(message: ChatMessage) {
  return message.role === "assistant" && /^welcome(?:-|$)/i.test(message.id);
}
function isNotice(message: ChatMessage) {
  return message.role === "assistant" && (message.source === "notice" || isBuddyServiceNotice(message.text));
}
function attribution(message: ChatMessage) {
  if (isNotice(message)) return { author: "Service notice", detail: "Not an AI reply" };
  if (message.source === "claude") return { author: "Nox · earlier reply", detail: "Historical AI reply" };
  if (message.source === "local") return { author: "Nox · offline", detail: "On-device example · not AI" };
  if (message.source === "gemini") return { author: "Nox", detail: "AI reply" };
  return { author: "Previous reply", detail: "Source not recorded" };
}

/** Original Nox crescent with a quiet eclipse orbit; no provider star or logo. */
function NoxMark({ large = false }: { large?: boolean }) {
  return <svg className={`bstudio-spark${large ? " bstudio-spark--large" : ""}`} data-nox-mark="eclipse" viewBox="0 0 100 100" fill="none" aria-hidden="true">
    <circle cx="50" cy="50" r="42" stroke="currentColor" strokeWidth="2" opacity=".3" />
    <path d="M64 17A35 35 0 1 0 81 69A31 31 0 0 1 64 17Z" fill="currentColor" />
    <circle cx="83" cy="26" r="4" fill="currentColor" />
  </svg>;
}

export default function Buddy({
  messages, busy, onSend, onAdd, tasks, name, compact = false, preview = false,
  onRegenerate, onClear, onSaveIdea, onAddMap, onFuture, savedIdeas = [],
}: Props) {
  const [input, setInput] = useState("");
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState("");
  const [clearConfirm, setClearConfirm] = useState(false);
  const { configured, loading: statusLoading, retry: retryStatus } = useLiveSetup();
  const [showLatest, setShowLatest] = useState(false);
  const id = useId();
  const conversation = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const pinned = useRef(true);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const thread = messages.filter((message) => !isSeed(message));
  const firstName = name.trim().split(/\s+/)[0] || "friend";
  const returning = thread.some((message) => message.role === "user" || message.source !== "notice");
  const lastUser = thread.filter((message) => message.role === "user").at(-1);
  const lastReply = thread.filter((message) => message.role === "assistant" && !isNotice(message)).at(-1);
  const Greeting = compact || preview ? "h2" : "h1";

  useEffect(() => {
    const box = conversation.current;
    if (box && pinned.current) box.scrollTop = box.scrollHeight;
  }, [messages, busy]);
  useEffect(() => {
    const area = composer.current;
    if (area) {
      area.style.height = "auto";
      area.style.height = `${Math.min(area.scrollHeight, 160)}px`;
    }
  }, [input]);
  useEffect(() => () => { if (copyTimer.current) clearTimeout(copyTimer.current); }, []);

  function send(text: string) {
    const message = text.trim();
    if (!message || busy || message.length > 8000) return;
    pinned.current = true;
    setShowLatest(false);
    setClearConfirm(false);
    onSend(message);
    setInput("");
    composer.current?.focus();
  }
  async function copy(message: ChatMessage) {
    try {
      await navigator.clipboard.writeText(noxMessageText(message));
      setCopied(message.id);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(""), 2000);
    } catch { setCopied("unavailable"); }
  }
  function retry() {
    if (!lastUser || busy) return;
    pinned.current = true;
    setClearConfirm(false);
    if (onRegenerate) onRegenerate();
    else onSend(lastUser.text);
  }

  return (
    <section className={`buddy-studio${compact ? " buddy-studio--compact" : ""}${preview ? " buddy-studio--preview" : ""}${returning ? " buddy-studio--active" : ""}`} aria-labelledby={`${id}-title`}>
      <header className="bstudio-header">
        <div className="bstudio-mark" aria-hidden="true"><NoxMark /></div>
        <div className="bstudio-brand"><h2 id={`${id}-title`}>Nox</h2><p>A little clarity, one conversation at a time.</p></div>
        <span className="bstudio-studio-label">THINKING STUDIO</span>
        <div className="bstudio-menu" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setMenu(false); }} onKeyDown={(event) => { if (event.key === "Escape") { setMenu(false); event.currentTarget.querySelector<HTMLButtonElement>(".bstudio-icon")?.focus(); } }}>
          <button type="button" className="bstudio-icon" aria-label="Nox tools" aria-expanded={menu} aria-controls={`${id}-tools`} onClick={() => setMenu(!menu)}><MoreHorizontal size={21} /></button>
          {menu && <div className="bstudio-tools" id={`${id}-tools`}>
            {onFuture && <button type="button" onClick={() => { onFuture(); setMenu(false); }}><Sparkles size={17} />Meet Your Future Self</button>}
            <button type="button" disabled={busy || !onRegenerate || !lastUser} onClick={() => { onRegenerate?.(); pinned.current = true; setMenu(false); }}><RotateCcw size={17} />Regenerate last reply</button>
            <button type="button" disabled={busy || !onClear} onClick={() => { setClearConfirm(true); setMenu(false); }}><Trash2 size={17} />Clear conversation</button>
          </div>}
        </div>
      </header>
      <div className="bstudio-welcome">
        <div className="bstudio-invitation">
          <span className="bstudio-eyebrow">YOUR SPACE TO THINK</span>
          <Greeting><span className="bstudio-greeting">Hi, {firstName}.</span> What’s on your mind?</Greeting>
          <p>{returning ? "Pick up where you left off, or start with something new." : "Bring a question, a rough draft, or an ‘I’m not sure.’ We can start there."}</p>
        </div>
        <div className="bstudio-aurora" aria-hidden="true"><span className="bstudio-aurora-orbit" /><NoxMark large /><span className="bstudio-aurora-caption">A little room for possibility.</span></div>
      </div>
      <div className={`bstudio-status${configured === false ? " bstudio-status--local" : ""}`} role="status">
        <Info size={15} aria-hidden="true" />
        <p>{setupLabel(configured, statusLoading)}</p>
        <button type="button" className="bstudio-action" disabled={statusLoading} onClick={retryStatus}>Recheck AI setup</button>
      </div>
      {clearConfirm && <div className="bstudio-confirm" role="group" aria-label="Confirm clearing conversation">
        <p>Clear this conversation? Your profile, map and saved ideas stay.</p>
        <div><button type="button" onClick={() => setClearConfirm(false)}>Keep it</button><button type="button" className="bstudio-danger" disabled={busy} onClick={() => { if (busy) return; onClear?.(); setClearConfirm(false); pinned.current = true; composer.current?.focus(); }}>Clear chat</button></div>
      </div>}
      {returning && <div className="bstudio-thread-heading"><span>Your conversation</span><span>Room to explore. Nothing to commit to.</span></div>}
      <div className="bstudio-conversation" ref={conversation} role="log" aria-live="polite" aria-relevant="additions text" aria-label="Conversation with Nox" tabIndex={0} onScroll={(event) => {
        const box = event.currentTarget;
        pinned.current = box.scrollHeight - box.scrollTop - box.clientHeight < 70;
        setShowLatest(!pinned.current);
      }}>
        {!returning && <div className="bstudio-empty">
          <div className="bstudio-empty-label"><span>Start anywhere</span><span>No perfect question needed</span></div>
          <div className="bstudio-starters">{starters.map(({ title, category, icon: Icon, description, prompt }) => <button type="button" key={title} disabled={busy} onClick={() => send(prompt)} className="bstudio-starter">
            <span className="bstudio-starter-icon"><Icon size={20} /></span><span className="bstudio-category">{category}</span><strong>{title}</strong><span className="bstudio-starter-description">{description}</span><span className="bstudio-try">Try this <ChevronRight size={15} /></span>
          </button>)}</div>
          <button type="button" className="bstudio-creative" disabled={busy} onClick={() => send(BUDDY_STARTERS.create)}><WandSparkles size={15} />Or try a six-word story<ChevronRight size={14} /></button>
          <p className="bstudio-empty-note">Not just career questions. Writing, study, projects and everyday thinking belong here too.</p>
        </div>}
        {thread.map((message) => {
          const user = message.role === "user";
          const notice = isNotice(message);
          const label = attribution(message);
          const text = noxMessageText(message);
          return <article key={message.id} className={`bstudio-message${user ? " bstudio-message--user" : ""}${notice ? " bstudio-message--notice" : ""}`} aria-label={user ? `${firstName}’s message` : label.author}>
            <div className="bstudio-message-heading"><span className="bstudio-avatar" aria-hidden="true">{user ? firstName.slice(0, 1).toUpperCase() : notice ? <Info size={16} /> : <NoxMark />}</span><strong>{user ? "You" : label.author}</strong>{!user && <span className={`bstudio-source${message.source === "gemini" ? " bstudio-source--gemini" : ""}`}>{label.detail}</span>}</div>
            <div className="bstudio-message-content">{user || notice ? <p>{text}</p> : <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: ({ children, href }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> }}>{text}</ReactMarkdown>}</div>
            {notice ? (message.id === thread.at(-1)?.id && lastUser && <button type="button" className="bstudio-action bstudio-retry" disabled={busy} onClick={retry}><RotateCcw size={15} />Retry message</button>) : !user && <>
              <div className="bstudio-message-actions">
                <button type="button" className="bstudio-action" aria-label="Copy reply" onClick={() => void copy(message)}>{copied === message.id ? <Check size={15} /> : <Copy size={15} />}{copied === message.id ? "Copied" : "Copy"}</button>
                {onSaveIdea && <button type="button" className="bstudio-action" disabled={savedIdeas.includes(text) || savedIdeas.includes(message.text)} onClick={() => onSaveIdea(text)}><Heart size={15} />{savedIdeas.includes(text) || savedIdeas.includes(message.text) ? "Saved" : "Save Idea"}</button>}
                {message === lastReply && !message.tasks?.length && onAddMap && <button type="button" className="bstudio-action" onClick={() => onAddMap({ id: `idea-${message.id}`, title: "Explore Nox’s suggestion", description: text.slice(0, 500), minutes: 20, done: false, color: "lime", category: "learn" })}><Map size={15} />Add this idea to Map</button>}
              </div>
              {!!message.tasks?.length && <div className="bstudio-tasks">{message.tasks.slice(0, 3).map((task) => {
                const added = tasks.some((item) => item.id === task.id || item.title === task.title);
                return <div className="bstudio-task" key={task.id}><strong>{task.title}</strong><p>{formatTime(task.minutes)} · Suggested only. You choose what happens.</p><div className="bstudio-message-actions">
                  <button type="button" className="bstudio-action" disabled={added} onClick={() => onAdd([task])}>{added ? <Check size={15} /> : <Plus size={15} />}{added ? "Added" : "Add to My Week"}</button>
                  {onAddMap && <button type="button" className="bstudio-action" onClick={() => onAddMap(task)}><Map size={15} />Add to Map</button>}
                  {onSaveIdea && <button type="button" className="bstudio-action" disabled={savedIdeas.includes(task.title)} onClick={() => onSaveIdea(task.title)}><Heart size={15} />{savedIdeas.includes(task.title) ? "Saved" : "Save Idea"}</button>}
                </div></div>;
              })}</div>}
            </>}
          </article>;
        })}
        {busy && <div className="bstudio-thinking" role="status"><span className="bstudio-pulse" aria-hidden="true" />Preparing a reply…</div>}
      </div>
      {showLatest && <button type="button" className="bstudio-latest" onClick={() => { const box = conversation.current; if (box) box.scrollTop = box.scrollHeight; pinned.current = true; setShowLatest(false); }}>Back to latest <ArrowUp size={14} /></button>}
      {lastReply && <div className="bstudio-followups" aria-label={lastReply.source === "local" ? "Try another starter" : "Follow-up ideas"}>
        {lastReply.source === "local" ? <>
          <span className="bstudio-followup-label">Try another starter</span>
          {([{ label: "Writing", prompt: BUDDY_STARTERS.write }, { label: "Study & general", prompt: BUDDY_STARTERS.learn }, { label: "Career", prompt: BUDDY_STARTERS.career }, { label: "Creative", prompt: BUDDY_STARTERS.create }]).map(({ label, prompt }) => <button type="button" key={label} disabled={busy} onClick={() => send(prompt)}>{label}<ChevronRight size={14} /></button>)}
        </> : <>
          {["Make it shorter", "Give me an example"].map((prompt) => <button type="button" key={prompt} disabled={busy} onClick={() => send(prompt)}>{prompt}<ChevronRight size={14} /></button>)}
          <button type="button" disabled={busy} onClick={() => send("Surprise me with a useful idea or a creative twist on what we’re discussing.")}><WandSparkles size={14} />Surprise me</button>
        </>}
      </div>}
      <div className="bstudio-compose-area">
        <form className={`bstudio-composer${input.trim() ? " bstudio-composer--filled" : ""}`} onSubmit={(event) => { event.preventDefault(); send(input); }}>
          <label className="sr-only" htmlFor={`${id}-input`}>Message Nox</label>
          <textarea ref={composer} id={`${id}-input`} value={input} onChange={(event) => setInput(event.target.value)} rows={2} maxLength={8000} placeholder="Ask a question, paste a draft, or think out loud…" aria-describedby={`${id}-composer-help`} onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(input); }
          }} />
          <div className="bstudio-composer-bottom"><span id={`${id}-composer-help`}>Enter to send · Shift + Enter for a new line</span><span className="bstudio-count" aria-label={`${input.length} of 8000 characters`}>{input.length > 7000 ? `${input.length.toLocaleString()} / 8,000` : ""}</span><button type="submit" className="bstudio-send" aria-label="Send message to Nox" disabled={!input.trim() || busy}><ArrowUp size={20} /><span>Send</span></button></div>
        </form>
        <p className="bstudio-privacy"><ShieldCheck size={14} aria-hidden="true" /><span>When using live AI, the AI service provider receives your messages and relevant conversation and career context. Conversation and saved ideas are saved to your signed-in account. Avoid sensitive information. Verify important advice.</span></p>
        {copied === "unavailable" && <p className="bstudio-clipboard" role="status">Clipboard unavailable. Select the reply text to copy it.</p>}
      </div>
    </section>
  );
}
