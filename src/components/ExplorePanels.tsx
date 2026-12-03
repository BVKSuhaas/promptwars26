import { useEffect, useMemo, useRef, useState } from "react";
import { useExit } from "./SetupFrame";
import { isTopDialog, lockDialogScroll } from "./dialog-stack";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Clipboard,
  Clock3,
  Code2,
  Compass,
  ExternalLink,
  GraduationCap,
  Lightbulb,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  CAREER_CATEGORIES,
  CAREER_ENTRIES,
  careerToPath,
  type CareerCategory,
  type CareerEntry,
  type PortfolioProject,
} from "../../shared/careers";
import type { CareerPath, MapNode, Profile, Task } from "../../shared/types";
import { PALETTE } from "../experience";
import { resultLabel, type LiveResult } from "../live-api";
import LiveStatus from "./LiveStatus";
import {
  loadRadarReminders as loadReminders,
  saveRadarReminders as saveReminders,
  loadRadarTypes,
  saveRadarTypes,
  stableOpportunityId,
  validCalendarDate,
  loadLegacyRadarReminders,
  type ReminderRecord,
} from "../radar-storage";

export type { PortfolioProject } from "../../shared/careers";

const accentColors: Record<string, string> = PALETTE;

const panelStyle: React.CSSProperties = {
  padding: "clamp(16px, 3vw, 26px)",
  marginBottom: 18,
  background: "linear-gradient(135deg, #171719, #0B0B0C 74%)",
  border: "1px solid #414040",
  borderRadius: 14,
  color: "#F5F1E8",
};
const mutedStyle: React.CSSProperties = {
  color: "#BBB8B2",
  fontSize: 13,
  lineHeight: 1.65,
};
const chipBase: React.CSSProperties = {
  border: "1px solid #414040",
  borderRadius: 999,
  background: "#171719",
  color: "#F5F1E8",
  padding: "8px 12px",
  fontSize: 12,
  whiteSpace: "nowrap",
};
const cardStyle: React.CSSProperties = {
  minWidth: 0,
  border: "1px solid #414040",
  borderRadius: 12,
  padding: 16,
  background: "linear-gradient(145deg, #171719, #171719)",
};
const inputStyle: React.CSSProperties = {
  width: "100%",
  minWidth: 0,
  padding: "10px 12px",
  color: "#F5F1E8",
  background: "#0B0B0C",
  border: "1px solid #414040",
  borderRadius: 8,
};
const primaryStyle: React.CSSProperties = {
  minHeight: 40,
  padding: "9px 13px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  color: "#0B0B0C",
  fontWeight: 750,
  fontSize: 12,
  border: "1px solid #C6A76B",
  borderRadius: 8,
  background: "linear-gradient(120deg, #C6A76B, #C6A76B)",
};
const secondaryStyle: React.CSSProperties = {
  minHeight: 38,
  padding: "8px 11px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  color: "#F5F1E8",
  fontSize: 12,
  border: "1px solid #414040",
  borderRadius: 8,
  background: "#171719",
};

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
function makeTask(
  title: string,
  description: string,
  minutes: number,
  color: Task["color"],
  nodeId?: string,
): Task {
  const category: Task["category"] =
    color === "amber" || color === "lime"
      ? "learn"
      : color === "violet"
        ? "build"
        : color === "cyan"
          ? "apply"
          : undefined;
  return {
    id: newId("explore-task"),
    title,
    description,
    minutes,
    done: false,
    color,
    ...(category ? { category } : {}),
    ...(nodeId ? { nodeId } : {}),
  };
}
function isSchoolStage(level: string): boolean {
  return /\b(class|grade|standard|std\.?|year)\s*(10|11|12)\b|\b(10th|11th|12th)\b/i.test(
    level,
  );
}
function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || "there";
}
function palette(color: string): string {
  return accentColors[color] ?? accentColors.coral;
}
const categoryAccents: Record<CareerCategory, string> = {
  "Tech & Computing": "coral",
  "Design & Creative": "violet",
  "Business & Money": "emerald",
  "Science & Health": "cyan",
  "Engineering & Making": "amber",
  "People, Law & Public Service": "pink",
};
function dateTodayLocal(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function isValidFutureDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < dateTodayLocal())
    return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return (
    Number.isFinite(date.getTime()) &&
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}
function friendlyDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "full",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}
function daysUntil(value: string): number {
  const [year, month, day] = value.split("-").map(Number);
  const target = Date.UTC(year, month - 1, day);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.ceil((target - today) / 86_400_000));
}

export function CareerLibrary({
  profile,
  currentPath,
  onPick,
  onExplain,
}: {
  profile: Profile | null;
  currentPath: CareerPath | null;
  onPick: (path: CareerPath) => void;
  onExplain?: (path: CareerPath) => Promise<string>;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CareerCategory | "All">("All");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [comparedIds, setComparedIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const compareRef = useRef<HTMLElement>(null);
  const { leaving: compareLeaving, close: closeComparison } = useExit(() => setCompareOpen(false));
  useEffect(() => {
    if (!compareOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const dialog = compareRef.current;
    const unlockScroll = lockDialogScroll();
    const timer = window.setTimeout(
      () => { if (isTopDialog(compareRef.current)) compareRef.current?.querySelector<HTMLElement>("button")?.focus(); },
      0,
    );
    const handle = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !isTopDialog(compareRef.current)) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeComparison();
        return;
      }
      if (event.key !== "Tab" || !compareRef.current) return;
      const items = Array.from(
        compareRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]),a[href],input:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',
        ),
      ).filter((item) => item.getClientRects().length);
      const first = items[0],
        last = items[items.length - 1];
      if (!first) return;
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          !compareRef.current.contains(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !compareRef.current.contains(document.activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handle);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", handle);
      unlockScroll();
      if (previousFocus?.isConnected && (document.activeElement === document.body || dialog?.contains(document.activeElement))) {
        const parentDialog = previousFocus.closest<HTMLElement>('[role="dialog"], [role="alertdialog"], dialog[open]');
        if (parentDialog ? isTopDialog(parentDialog) : !Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"], dialog[open]')).some(isTopDialog)) previousFocus.focus();
      }
    };
  }, [compareOpen, closeComparison]);
  const [careerPage, setCareerPage] = useState(0);
  const [explanations, setExplanations] = useState<Record<string, string>>({});
  const [explaining, setExplaining] = useState<string | null>(null);
  const showDetails = (career: CareerEntry, expanded: boolean) => {
    setExpandedId(expanded ? null : career.id);
    if (!expanded && profile && onExplain && !explanations[career.id]) {
      setExplaining(career.id);
      void onExplain(careerToPath(career))
        .then((text) =>
          setExplanations((current) => ({ ...current, [career.id]: text })),
        )
        .catch(() => undefined)
        .finally(() =>
          setExplaining((current) => (current === career.id ? null : current)),
        );
    }
  };
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      CAREER_ENTRIES.filter((career) => {
        const categoryMatch =
          category === "All" || career.category === category;
        const haystack = [
          career.title,
          career.summary,
          career.category,
          career.fitFor,
          ...career.firstSkills,
          ...career.opportunityTypes,
        ]
          .join(" ")
          .toLowerCase();
        return (
          categoryMatch &&
          (!normalizedQuery || haystack.includes(normalizedQuery))
        );
      }),
    [category, normalizedQuery],
  );
  const careerPageSize = 4;
  const visibleCareers = filtered.slice(
    careerPage * careerPageSize,
    (careerPage + 1) * careerPageSize,
  );
  useEffect(() => setCareerPage(0), [category, normalizedQuery]);
  const compared = comparedIds
    .map((id) => CAREER_ENTRIES.find((career) => career.id === id))
    .filter((career): career is CareerEntry => Boolean(career));
  const schoolGuidance = profile ? isSchoolStage(profile.level) : false;

  function toggleCompare(career: CareerEntry) {
    setComparedIds((previous) => {
      if (previous.includes(career.id))
        return previous.filter((id) => id !== career.id);
      if (previous.length >= 2) return previous;
      return [...previous, career.id];
    });
  }

  const factStyle = (career: CareerEntry): React.CSSProperties => ({
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "6px 9px",
    borderRadius: 999,
    border: `1px solid ${palette("cyan")}35`,
    background: `${palette("cyan")}0d`,
    color: "#F5F1E8",
    fontSize: 11,
  });

  return (
    <section
      className="explore-panel explore-career-library panel"
      style={panelStyle}
      aria-labelledby="explore-library-title"
    >
      <div
        className="explore-panel-heading"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 14,
          flexWrap: "wrap",
          marginBottom: 18,
        }}
      >
        <div>
          <div
            className="explore-eyebrow"
            style={{
              color: "#C6A76B",
              fontSize: 11,
              letterSpacing: 1.3,
              fontWeight: 800,
              marginBottom: 8,
            }}
          >
            <Compass
              size={14}
              style={{ verticalAlign: "-3px", marginRight: 6 }}
            />
            EXPLORE BEFORE YOU DECIDE
          </div>
          <h2
            id="explore-library-title"
            style={{ fontSize: "clamp(22px, 3vw, 30px)", marginBottom: 6 }}
          >
            A career library with room to try.
          </h2>
          <p style={mutedStyle}>
            Browse realistic starting points. A first project is an
            experiment—not a promise or a commitment.
          </p>
        </div>
        <button
          type="button"
          className="explore-compare-open"
          style={{
            ...secondaryStyle,
            borderColor: compared.length === 2 ? "#C6A76B88" : undefined,
          }}
          disabled={compared.length !== 2}
          onClick={() => setCompareOpen(true)}
          aria-label="Compare the two selected career paths"
        >
          <CheckCircle2 size={15} /> Compare ({compared.length}/2)
        </button>
      </div>

      <div
        className="explore-filters"
        style={{ display: "grid", gap: 12, marginBottom: 15 }}
      >
        <label
          className="explore-search"
          style={{ position: "relative", display: "block" }}
        >
          <span
            className="explore-sr-only"
            style={{
              position: "absolute",
              width: 1,
              height: 1,
              overflow: "hidden",
              clip: "rect(0, 0, 0, 0)",
            }}
          >
            Search careers and skills
          </span>
          <Search
            size={16}
            aria-hidden="true"
            style={{
              position: "absolute",
              left: 12,
              top: 12,
              color: "#BBB8B2",
            }}
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search roles, skills, or interests"
            style={{ ...inputStyle, paddingLeft: 38 }}
          />
        </label>
        <div
          className="explore-category-chips"
          role="group"
          aria-label="Filter careers by category"
          style={{
            display: "flex",
            gap: 8,
            overflowX: "auto",
            paddingBottom: 3,
          }}
        >
          {(["All", ...CAREER_CATEGORIES] as const).map((item) => {
            const active = category === item;
            const accent =
              item === "All" ? "#C6A76B" : palette(categoryAccents[item]);
            return (
              <button
                type="button"
                key={item}
                className={`explore-filter-chip ${active ? "is-active" : ""}`}
                aria-pressed={active}
                onClick={() => setCategory(item as CareerCategory | "All")}
                style={{
                  ...chipBase,
                  borderColor: active ? `${accent}88` : `${accent}45`,
                  color: active ? accent : undefined,
                  background: active ? `${accent}18` : undefined,
                }}
              >
                {item}
              </button>
            );
          })}
        </div>
      </div>

      {schoolGuidance && (
        <aside
          className="explore-school-guidance"
          style={{
            padding: 15,
            margin: "0 0 17px",
            border: "1px solid #C6A76B45",
            borderRadius: 10,
            background: "linear-gradient(110deg, #C6A76B12, #C6A76B0A)",
          }}
        >
          <strong
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              color: "#C6A76B",
              fontSize: 13,
            }}
          >
            <GraduationCap size={17} /> A note for{" "}
            {profile?.level || "Class 10 or 12"}
          </strong>
          <p style={{ ...mutedStyle, marginTop: 7 }}>
            In Class 10, compare streams by the subjects you enjoy and the doors
            they keep open: science, commerce, and humanities can each lead to
            varied careers. In Class 12, check the subject prerequisites for
            courses and degrees you may want, then confirm any entrance-exam
            requirements directly with the relevant official institution.
            Requirements differ; no single stream guarantees a particular
            career.
          </p>
        </aside>
      )}

      {compared.length > 0 && (
        <div
          className="explore-compare-selection"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 8,
            marginBottom: 14,
            color: "#F5F1E8",
            fontSize: 12,
          }}
        >
          <span>Compare up to two:</span>
          {compared.map((career) => (
            <span
              key={career.id}
              style={{
                padding: "5px 9px",
                borderRadius: 999,
                color: "#C6A76B",
                background: "#C6A76B16",
                border: "1px solid #C6A76B3B",
              }}
            >
              {career.title}
            </span>
          ))}
          <button
            type="button"
            className="explore-clear-compare"
            style={{
              ...secondaryStyle,
              minHeight: 30,
              padding: "5px 8px",
              marginLeft: "auto",
            }}
            onClick={() => setComparedIds([])}
          >
            Clear
          </button>
        </div>
      )}

      <div
        className="explore-career-grid"
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 290px), 1fr))",
          gap: 12,
        }}
      >
        {visibleCareers.map((career) => {
          const accent = PALETTE.coral;
          const expanded = expandedId === career.id;
          const selected = currentPath?.id === career.id;
          const comparedSelected = comparedIds.includes(career.id);
          const canCompare = comparedSelected || comparedIds.length < 2;
          return (
            <article
              key={career.id}
              className={`explore-career-card ${expanded ? "is-expanded" : ""}`}
              style={{
                ...cardStyle,
                borderColor: expanded ? `${accent}80` : "#414040",
                boxShadow: expanded ? `0 0 0 1px ${accent}25 inset` : undefined,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <div>
                  <span
                    className="explore-category-label"
                    style={{
                      display: "inline-block",
                      marginBottom: 8,
                      color: accent,
                      background: `${accent}13`,
                      border: `1px solid ${accent}40`,
                      borderRadius: 999,
                      padding: "4px 8px",
                      fontSize: 10,
                      fontWeight: 750,
                    }}
                  >
                    {career.category}
                  </span>
                  <h3
                    style={{
                      fontSize: 18,
                      lineHeight: 1.3,
                      letterSpacing: "-0.3px",
                    }}
                  >
                    {career.title}
                  </h3>
                </div>
                {selected && (
                  <span
                    className="explore-current-path"
                    style={{
                      flexShrink: 0,
                      color: "#C6A76B",
                      border: "1px solid #C6A76B4D",
                      background: "#C6A76B10",
                      borderRadius: 999,
                      padding: "5px 8px",
                      fontSize: 10,
                    }}
                  >
                    Your path
                  </span>
                )}
              </div>
              <p style={{ ...mutedStyle, margin: "10px 0 13px" }}>
                {career.summary}
              </p>
              <div
                className="explore-career-facts"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 6,
                  marginBottom: 12,
                }}
              >
                <span style={factStyle(career)}>
                  <Clock3 size={12} />
                  {career.timeToStart}
                </span>
                <span
                  style={{
                    ...factStyle(career),
                    borderColor: `${accent}55`,
                    background: `${accent}10`,
                  }}
                >
                  <Lightbulb size={12} style={{ color: accent }} />
                  {career.difficulty}
                </span>
              </div>
              <p
                className="explore-outlook"
                style={{
                  color: "#C6A76B",
                  fontSize: 12,
                  lineHeight: 1.6,
                  padding: "9px 10px",
                  borderRadius: 8,
                  background: "#C6A76B0B",
                  borderLeft: "2px solid #C6A76B80",
                  marginBottom: 13,
                }}
              >
                <strong style={{ color: "#C6A76B" }}>Outlook:</strong>{" "}
                {career.outlook}
              </p>
              <div
                className="explore-card-actions"
                style={{ display: "flex", flexWrap: "wrap", gap: 8 }}
              >
                <button
                  type="button"
                  className="explore-detail-toggle"
                  aria-expanded={expanded}
                  onClick={() => showDetails(career, expanded)}
                  style={secondaryStyle}
                >
                  <BookOpen size={14} />{" "}
                  {expanded ? "Hide Details" : "Explore Details"}
                </button>
                <button
                  type="button"
                  className="explore-compare-toggle"
                  aria-pressed={comparedSelected}
                  disabled={!canCompare}
                  onClick={() => toggleCompare(career)}
                  style={{
                    ...secondaryStyle,
                    borderColor: comparedSelected ? "#C6A76B85" : undefined,
                    color: comparedSelected ? "#C6A76B" : undefined,
                  }}
                >
                  <CheckCircle2 size={14} />{" "}
                  {comparedSelected ? "Selected" : "Compare"}
                </button>
              </div>
              {expanded && (
                <div
                  className="explore-career-details"
                  style={{
                    borderTop: `1px solid ${accent}35`,
                    marginTop: 15,
                    paddingTop: 14,
                  }}
                >
                  {explaining === career.id ? (
                    <p role="status">Thinking about your interests…</p>
                  ) : (
                    explanations[career.id] && (
                      <DetailBlock
                        title={`A personal starting point for ${profile?.name || "you"}`}
                        text={explanations[career.id]}
                      />
                    )
                  )}
                  <DetailBlock
                    title="A day in the life"
                    text={career.dayInLife}
                  />
                  <DetailBlock title="Could fit if…" text={career.fitFor} />
                  <div style={{ marginTop: 12 }}>
                    <strong style={{ fontSize: 12, color: "#C6A76B" }}>
                      First skills to try
                    </strong>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 6,
                        marginTop: 7,
                      }}
                    >
                      {career.firstSkills.map((skill) => (
                        <span
                          key={skill}
                          style={{
                            ...chipBase,
                            padding: "5px 8px",
                            fontSize: 10,
                            borderColor: "#C6A76B44",
                          }}
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                  <DetailBlock
                    title="Starter project"
                    text={career.starterProject}
                  />
                  <div style={{ marginTop: 12 }}>
                    <strong style={{ fontSize: 12, color: "#C6A76B" }}>
                      Opportunity types to look for
                    </strong>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 6,
                        marginTop: 7,
                      }}
                    >
                      {career.opportunityTypes.map((type) => (
                        <span
                          key={type}
                          style={{
                            ...chipBase,
                            padding: "5px 8px",
                            fontSize: 10,
                            borderColor: "#C6A76B44",
                          }}
                        >
                          {type}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="explore-pick-path"
                    onClick={() => onPick(careerToPath(career))}
                    style={{ ...primaryStyle, width: "100%", marginTop: 16 }}
                  >
                    <ArrowRight size={15} /> Pick This Path
                  </button>
                  <p style={{ ...mutedStyle, fontSize: 10, marginTop: 7 }}>
                    Picking a path updates your direction; your saved progress
                    is managed separately.
                  </p>
                </div>
              )}
            </article>
          );
        })}
      </div>
      {filtered.length === 0 && (
        <p
          className="explore-no-results"
          style={{ ...mutedStyle, padding: 24, textAlign: "center" }}
        >
          No careers match those filters. Try a broader search or another
          category.
        </p>
      )}
      {filtered.length > careerPageSize && (
        <div
          className="explore-career-pagination"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            flexWrap: "wrap",
            marginTop: 13,
          }}
        >
          <span style={{ ...mutedStyle, fontSize: 11 }}>
            Showing {careerPage * careerPageSize + 1}–
            {Math.min((careerPage + 1) * careerPageSize, filtered.length)} of{" "}
            {filtered.length} matching careers
          </span>
          <div style={{ display: "flex", gap: 7 }}>
            <button
              type="button"
              className="explore-previous-careers"
              disabled={careerPage === 0}
              onClick={() => setCareerPage((page) => Math.max(0, page - 1))}
              style={secondaryStyle}
            >
              Previous
            </button>
            <button
              type="button"
              className="explore-more-careers"
              disabled={(careerPage + 1) * careerPageSize >= filtered.length}
              onClick={() => setCareerPage((page) => page + 1)}
              style={{
                ...secondaryStyle,
                color: "#C6A76B",
                borderColor: "#C6A76B66",
              }}
            >
              Show more careers <ArrowRight size={13} />
            </button>
          </div>
        </div>
      )}

      {compareOpen && compared.length === 2 && (
        <div
          className="explore-modal-backdrop"
          data-leaving={compareLeaving || undefined}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && isTopDialog(compareRef.current)) closeComparison();
          }}
          style={{
            position: "fixed",
            inset: 0,
            display: "grid",
            placeItems: "center",
            padding: 15,
            background: "#0B0B0CCC",
            backdropFilter: "blur(5px)",
          }}
        >
          <section
            className="explore-compare-modal"
            ref={compareRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="explore-compare-title"
            style={{
              width: "min(100%, 980px)",
              maxHeight: "90vh",
              overflow: "auto",
              padding: "clamp(16px, 3vw, 26px)",
              borderRadius: 15,
              border: "1px solid #414040",
              background: "#171719",
              boxShadow: "0 24px 80px #0B0B0C99",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: 12,
                marginBottom: 15,
              }}
            >
              <div>
                <span
                  style={{
                    color: "#C6A76B",
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: 1,
                  }}
                >
                  SIDE-BY-SIDE
                </span>
                <h2
                  id="explore-compare-title"
                  style={{ marginTop: 5, fontSize: 23 }}
                >
                  Compare your two explorations
                </h2>
                <p style={{ ...mutedStyle, marginTop: 4 }}>
                  Use this as a conversation starter, not a ranking.
                </p>
              </div>
              <button
                type="button"
                className="explore-modal-close"
                aria-label="Close comparison"
                onClick={closeComparison}
                style={{ ...secondaryStyle, padding: 8 }}
              >
                <X size={17} />
              </button>
            </div>
            <div
              className="explore-compare-table-wrap"
              style={{
                overflowX: "auto",
                border: "1px solid #414040",
                borderRadius: 9,
              }}
            >
              <table
                className="explore-compare-table"
                style={{
                  width: "100%",
                  minWidth: 640,
                  borderCollapse: "collapse",
                  textAlign: "left",
                }}
              >
                <thead>
                  <tr>
                    <th style={tableHeadStyle}>Explore</th>
                    {compared.map((career) => (
                      <th
                        key={career.id}
                        style={{
                          ...tableHeadStyle,
                          color: palette(careerToPath(career).color),
                        }}
                      >
                        {career.title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <CompareRow
                    label="Category"
                    values={compared.map((career) => career.category)}
                  />
                  <CompareRow
                    label="Why it may fit"
                    values={compared.map((career) => career.fitFor)}
                  />
                  <CompareRow
                    label="A typical day"
                    values={compared.map((career) => career.dayInLife)}
                  />
                  <CompareRow
                    label="First skills"
                    values={compared.map((career) =>
                      career.firstSkills.join(" · "),
                    )}
                  />
                  <CompareRow
                    label="Starter project"
                    values={compared.map((career) => career.starterProject)}
                  />
                  <CompareRow
                    label="Time to first try"
                    values={compared.map((career) => career.timeToStart)}
                  />
                  <CompareRow
                    label="Learning curve"
                    values={compared.map((career) => career.difficulty)}
                  />
                  <CompareRow
                    label="Outlook"
                    values={compared.map((career) => career.outlook)}
                  />
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}

const tableHeadStyle: React.CSSProperties = {
  position: "sticky",
  top: 0,
  background: "#171719",
  padding: 12,
  borderBottom: "1px solid #414040",
  fontSize: 12,
};
function CompareRow({ label, values }: { label: string; values: string[] }) {
  return (
    <tr>
      <th
        scope="row"
        style={{
          padding: 11,
          width: 145,
          verticalAlign: "top",
          borderBottom: "1px solid #414040",
          color: "#BBB8B2",
          fontSize: 11,
        }}
      >
        {label}
      </th>
      {values.map((value, index) => (
        <td
          key={`${label}-${index}`}
          style={{
            padding: 11,
            verticalAlign: "top",
            borderBottom: "1px solid #414040",
            color: "#F5F1E8",
            fontSize: 12,
            lineHeight: 1.6,
          }}
        >
          {value}
        </td>
      ))}
    </tr>
  );
}
function DetailBlock({ title, text }: { title: string; text: string }) {
  return (
    <div style={{ marginTop: 12 }}>
      <strong style={{ fontSize: 12, color: "#F5F1E8" }}>{title}</strong>
      <p style={{ ...mutedStyle, marginTop: 4, fontSize: 12 }}>{text}</p>
    </div>
  );
}

export function LearnUpskillPanel({
  profile,
  path,
  nodes,
  onAddTask,
}: {
  profile: Profile;
  path: CareerPath;
  nodes: MapNode[];
  onAddTask: (task: Task) => boolean | void;
}) {
  const skillNodes = nodes.filter((node) => node.kind === "skill");
  const incompleteSkills = skillNodes.filter((node) => !node.done);
  const completedSkills = skillNodes.length - incompleteSkills.length;
  const completion = skillNodes.length
    ? Math.round((completedSkills / skillNodes.length) * 100)
    : 0;
  const nextSkill = incompleteSkills[0];
  const [addedNotice, setAddedNotice] = useState("");

  function addDailyPlan() {
    const accepted = onAddTask(
      makeTask(
        `20-minute skill sprint: ${nextSkill?.title ?? path.title}`,
        `A gentle daily learning plan for ${path.title}: 5 minutes review what you know, 10 minutes practise ${nextSkill?.title ?? "one foundation skill"}, then 5 minutes note a question or example. Stop after 20 minutes.`,
        20,
        "lime",
        nextSkill?.id,
      ),
    );
    setAddedNotice(
      accepted === false
        ? "No task added. Your week may be full or this step is already planned."
        : "Your 20-minute learning plan was added to My Week.",
    );
  }
  function addChallenge() {
    const task: Task & { type: "learn" } = {
      id: newId("learn-challenge"),
      type: "learn",
      category: "learn",
      title: `Quick practice: ${nextSkill?.title ?? path.title}`,
      description: `Try one small, no-pressure practice for ${path.title}: ${nextSkill?.description ?? "write down one question about this path and find an example to investigate."} Note what you learned and one thing you want to ask next.`,
      minutes: 20,
      done: false,
      color: "lime",
      ...(nextSkill ? { nodeId: nextSkill.id } : {}),
    };
    const accepted = onAddTask(task);
    setAddedNotice(
      accepted === false
        ? "No task added. Make room in your week or choose a different step."
        : "Your quick practice challenge (learn) was added to My Week.",
    );
  }

  return (
    <section
      className="explore-panel explore-learn-panel panel"
      style={panelStyle}
      aria-labelledby="explore-learn-title"
    >
      <div
        className="explore-panel-heading"
        style={{
          display: "flex",
          gap: 14,
          alignItems: "flex-start",
          justifyContent: "space-between",
          flexWrap: "wrap",
          marginBottom: 18,
        }}
      >
        <div>
          <div
            className="explore-eyebrow"
            style={{
              color: "#C6A76B",
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 1.2,
              marginBottom: 7,
            }}
          >
            <BookOpen
              size={14}
              style={{ verticalAlign: "-3px", marginRight: 6 }}
            />
            LEARN & UPSKILL
          </div>
          <h2
            id="explore-learn-title"
            style={{ fontSize: "clamp(22px, 3vw, 29px)" }}
          >
            Small practice, steady progress.
          </h2>
          <p style={{ ...mutedStyle, marginTop: 5 }}>
            Build foundations for {path.title} at a pace that respects your
            week.
            {" "}Built-in practice plans, not live AI or a live course catalog.
          </p>
        </div>
        <span
          className="explore-hours-signal"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 7,
            padding: "8px 11px",
            borderRadius: 999,
            color: "#C6A76B",
            background: "#C6A76B12",
            border: "1px solid #C6A76B40",
            fontSize: 11,
          }}
        >
          <Clock3 size={14} />
          {profile.hours} hrs/week available
        </span>
      </div>
      <div
        className="explore-skill-gap"
        style={{
          padding: 16,
          borderRadius: 12,
          border: "1px solid #C6A76B40",
          background: "linear-gradient(110deg, #C6A76B13, #C6A76B09)",
          marginBottom: 15,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            marginBottom: 9,
          }}
        >
          <strong style={{ fontSize: 14 }}>Skill-gap snapshot</strong>
          <span style={{ color: "#C6A76B", fontWeight: 750, fontSize: 12 }}>
            {completedSkills}/{skillNodes.length} skills complete · {completion}
            %
          </span>
        </div>
        <div
          className="explore-progress-track"
          role="progressbar"
          aria-label="Completed map skills"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={completion}
          style={{
            height: 8,
            borderRadius: 999,
            overflow: "hidden",
            background: "#171719",
          }}
        >
          <span
            style={{
              display: "block",
              height: "100%",
              width: `${completion}%`,
              borderRadius: 999,
              background: "linear-gradient(90deg, #C6A76B, #C6A76B)",
              transition: "width .3s ease",
            }}
          />
        </div>
        <p style={{ ...mutedStyle, marginTop: 8, fontSize: 11 }}>
          {incompleteSkills.length
            ? `${incompleteSkills.length} map skill${incompleteSkills.length === 1 ? "" : "s"} still open. This is a planning snapshot—not a score.`
            : "Every mapped skill is marked complete. You can keep exploring at your own pace."}
        </p>
      </div>
      <div
        className="explore-learn-grid"
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 275px), 1fr))",
          gap: 12,
        }}
      >
        <article
          className="explore-daily-plan"
          style={{ ...cardStyle, borderColor: "#C6A76B45" }}
        >
          <span
            style={{
              color: "#C6A76B",
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: 1,
            }}
          >
            A DAILY 20-MINUTE PLAN
          </span>
          <h3 style={{ fontSize: 17, marginTop: 8 }}>
            One short loop is enough.
          </h3>
          <ol
            style={{
              paddingLeft: 19,
              margin: "12px 0 15px",
              color: "#F5F1E8",
              fontSize: 12,
              lineHeight: 1.8,
            }}
          >
            <li>
              <strong style={{ color: "#C6A76B" }}>5 min</strong> · Review a
              note or example.
            </li>
            <li>
              <strong style={{ color: "#C6A76B" }}>10 min</strong> · Practise{" "}
              {nextSkill?.title ?? "one foundation skill"}.
            </li>
            <li>
              <strong style={{ color: "#C6A76B" }}>5 min</strong> · Write one
              question or insight.
            </li>
          </ol>
          <button
            type="button"
            className="explore-add-plan"
            onClick={addDailyPlan}
            style={{
              ...primaryStyle,
              width: "100%",
              borderColor: "#C6A76B",
              background: "linear-gradient(120deg, #C6A76B, #C6A76B)",
            }}
          >
            <Plus size={15} /> Add 20-minute plan to My Week
          </button>
        </article>
        <article
          className="explore-practice-challenge"
          style={{
            ...cardStyle,
            borderColor: "#C6A76B45",
            background: "linear-gradient(145deg, #171719, #0B0B0C)",
          }}
        >
          <span
            style={{
              color: "#C6A76B",
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: 1,
            }}
          >
            QUICK PRACTICE CHALLENGE
          </span>
          <h3 style={{ fontSize: 17, marginTop: 8 }}>
            Make the idea tangible.
          </h3>
          <p style={{ ...mutedStyle, margin: "9px 0 14px", fontSize: 12 }}>
            {nextSkill
              ? nextSkill.description
              : `Choose a tiny example that helps you test your interest in ${path.title}.`}{" "}
            Keep it safe, small, and easy to stop or change.
          </p>
          <button
            type="button"
            className="explore-add-challenge"
            onClick={addChallenge}
            style={{
              ...secondaryStyle,
              width: "100%",
              color: "#C6A76B",
              borderColor: "#C6A76B70",
              background: "#C6A76B13",
            }}
          >
            <Sparkles size={15} /> Add practice challenge (learn)
          </button>
        </article>
      </div>
      <div
        className="explore-resource-labels"
        style={{
          marginTop: 15,
          padding: 14,
          borderRadius: 10,
          background: "#C6A76B0B",
          border: "1px solid #C6A76B2B",
        }}
      >
        <strong style={{ color: "#C6A76B", fontSize: 12 }}>
          Resource types to look for
        </strong>
        <div
          style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 9 }}
        >
          {[
            "Beginner course notes",
            "Practice exercises",
            "Official documentation",
            "Free peer communities",
            "Library or campus study groups",
          ].map((label) => (
            <span
              key={label}
              style={{
                ...chipBase,
                fontSize: 10,
                padding: "6px 9px",
                borderColor: "#C6A76B44",
              }}
            >
              {label}
            </span>
          ))}
        </div>
        <p style={{ ...mutedStyle, fontSize: 10, marginTop: 8 }}>
          These are resource labels, not endorsements or links. Check cost,
          level, accessibility, and privacy before joining or sharing
          information.
        </p>
      </div>
      {addedNotice && (
        <p
          className="explore-live-message"
          role="status"
          style={{ color: "#C6A76B", fontSize: 12, marginTop: 12 }}
        >
          <Check size={14} style={{ verticalAlign: "-3px", marginRight: 5 }} />
          {addedNotice}
        </p>
      )}
    </section>
  );
}

interface ProjectIdea {
  id: string;
  title: string;
  description: string;
  skills: string[];
  steps: string[];
}
function buildIdeas(path: CareerPath, profile: Profile): ProjectIdea[] {
  const coreSkill = path.tags[0] ?? "one foundation skill";
  const secondSkill = path.tags[1] ?? "clear communication";
  const firstTitle = `${path.title}: ${path.title.toLowerCase().includes("design") ? "one clearer student experience" : "a tiny useful demo"}`;
  return [
    {
      id: `${path.id}-starter`,
      title: firstTitle,
      description: `A small, portfolio-friendly first build for ${firstName(profile.name)} to test the ${path.title} path.`,
      skills: [coreSkill, secondSkill],
      steps: [
        "Choose one real, low-stakes need you can observe.",
        `Make a tiny version using ${coreSkill}; keep private or sensitive data out.`,
        "Ask one person for feedback, revise one detail, and note what you learned.",
      ],
    },
    {
      id: `${path.id}-field-notes`,
      title: `${path.title} field-notes mini study`,
      description: `A short research-and-explanation project that makes your thinking visible.`,
      skills: [secondSkill, "Research and explanation"],
      steps: [
        "Write one question connected to this career.",
        "Gather a few appropriate examples and record where they came from.",
        "Summarise one insight, one limitation, and one next question in a single page.",
      ],
    },
    {
      id: `${path.id}-remix`,
      title: `${path.title} feedback remix`,
      description:
        "Turn a first draft into a second version by learning from a real person's response.",
      skills: [coreSkill, "Feedback and iteration"],
      steps: [
        "Pick a small draft, sketch, model, or explanation.",
        "Ask a peer what was clear and what made them pause.",
        "Make one revision and include a short before/after reflection.",
      ],
    },
  ].map((idea) => ({
    ...idea,
    steps: [
      ...idea.steps.slice(0, 2),
      "Test one small part and note anything unclear.",
      idea.steps[2],
      "Save a privacy-safe example and two sentences about what you learned.",
    ],
  }));
}
function makeReadme(
  profile: Profile,
  path: CareerPath,
  idea: Pick<ProjectIdea, "title" | "description" | "skills" | "steps">,
): string {
  return `# ${idea.title}\n\n## Overview\n${idea.description}\n\n## Career exploration\nThis is a learning project exploring **${path.title}**. It is a student-made experiment, not a claim of professional expertise.\n\n## Skills practised\n${idea.skills.map((skill) => `- ${skill}`).join("\n")}\n\n## Process\n${idea.steps.map((step, index) => `${index + 1}. ${step}`).join("\n")}\n\n## What I learned\n- What worked: _Add your reflection._\n- What I would improve: _Add one next step._\n\n## Credits and privacy\nMade by ${firstName(profile.name)} as a learning exercise. Add credits for any assets or sources you use. Do not include private information.\n`;
}

export function BuildShowcasePanel({
  profile,
  path,
  projects,
  onSaveProject,
  onAddTask,
}: {
  profile: Profile;
  path: CareerPath;
  projects: PortfolioProject[];
  onSaveProject: (project: PortfolioProject) => void;
  onAddTask: (task: Task) => boolean | void;
}) {
  const ideas = useMemo(() => buildIdeas(path, profile), [path, profile]);
  const [copyMessage, setCopyMessage] = useState("");
  const [buildTab, setBuildTab] = useState<"ideas" | "saved" | "finished">(
    "ideas",
  );
  const [finishedPage, setFinishedPage] = useState(0);
  const [savedPage, setSavedPage] = useState(0);
  const finished = projects.filter((project) => project.finished);
  const saved = projects.filter((project) => !project.finished);
  const visibleFinished = finished.slice(
    finishedPage * 3,
    finishedPage * 3 + 3,
  );
  const visibleSaved = saved.slice(savedPage * 3, savedPage * 3 + 3);

  async function copyReadme(readme: string) {
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(readme);
      setCopyMessage(
        "README copied. Add your real work and reflections before sharing.",
      );
    } catch {
      setCopyMessage(
        "Clipboard access is unavailable here. Select and copy the README text from your project shelf instead.",
      );
    }
  }
  function saveIdea(idea: ProjectIdea) {
    const readme = makeReadme(profile, path, idea);
    const project: PortfolioProject = {
      id: newId("portfolio"),
      title: idea.title,
      description: idea.description,
      readme,
      skills: idea.skills,
      createdAt: new Date().toISOString(),
      finished: false,
    };
    onSaveProject(project);
    setCopyMessage(`“${idea.title}” was saved to your portfolio shelf.`);
  }
  function markFinished(project: PortfolioProject) {
    onSaveProject({ ...project, finished: true });
    setCopyMessage(`“${project.title}” was marked finished on your shelf.`);
  }
  function addBuildTask(idea: ProjectIdea) {
    const accepted = onAddTask(
      makeTask(
        `Build: ${idea.title}`,
        `${idea.description} Steps: ${idea.steps.join(" ")}`,
        45,
        "violet",
      ),
    );
    setCopyMessage(
      accepted === false
        ? "No task added. Your week may be full or this build is already planned."
        : `“${idea.title}” was added to My Week.`,
    );
  }

  return (
    <section
      className="explore-panel explore-build-panel panel"
      style={panelStyle}
      aria-labelledby="explore-build-title"
    >
      <div
        className="explore-panel-heading"
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 14,
          flexWrap: "wrap",
          marginBottom: 18,
        }}
      >
        <div>
          <div
            className="explore-eyebrow"
            style={{
              color: "#C6A76B",
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 1.2,
              marginBottom: 7,
            }}
          >
            <Code2
              size={14}
              style={{ verticalAlign: "-3px", marginRight: 6 }}
            />
            BUILD & SHOWCASE
          </div>
          <h2
            id="explore-build-title"
            style={{ fontSize: "clamp(22px, 3vw, 29px)" }}
          >
            Make your learning visible.
          </h2>
          <p style={{ ...mutedStyle, marginTop: 5 }}>
            Built-in project starters, not live AI, for{" "}
            <strong style={{ color: "#C6A76B" }}>{path.title}</strong>. Keep the
            scope kind and manageable.
          </p>
        </div>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 7,
            padding: "8px 11px",
            borderRadius: 999,
            color: "#C6A76B",
            background: "#C6A76B12",
            border: "1px solid #C6A76B40",
            fontSize: 11,
          }}
        >
          <Sparkles size={14} />3 starter ideas
        </span>
      </div>
      <div
        className="identity-tabs"
        role="group"
        aria-label="Project shelf view"
      >
        {(["ideas", "saved", "finished"] as const).map((item) => (
          <button
            type="button"
            key={item}
            aria-pressed={buildTab === item}
            onClick={() => setBuildTab(item)}
          >
            {item === "ideas"
              ? "Ideas"
              : item === "saved"
                ? `Saved (${saved.length})`
                : `Finished (${finished.length})`}
          </button>
        ))}
      </div>
      <div
        className="explore-project-ideas"
        hidden={buildTab !== "ideas"}
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 275px), 1fr))",
          gap: 12,
        }}
      >
        {ideas.map((idea, index) => {
          const readme = makeReadme(profile, path, idea);
          const alreadySaved = projects.some(
            (project) => project.title === idea.title,
          );
          return (
            <article
              key={idea.id}
              className="explore-project-idea"
              style={{
                ...cardStyle,
                borderColor: index === 0 ? "#C6A76B58" : "#414040",
                background:
                  index === 0
                    ? "linear-gradient(145deg, #171719, #0B0B0C)"
                    : cardStyle.background,
              }}
            >
              <span
                style={{
                  color: "#C6A76B",
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: 1,
                }}
              >
                PROJECT STARTER {String(index + 1).padStart(2, "0")}
              </span>
              <h3 style={{ fontSize: 17, lineHeight: 1.4, marginTop: 8 }}>
                {idea.title}
              </h3>
              <p style={{ ...mutedStyle, fontSize: 12, marginTop: 7 }}>
                {idea.description}
              </p>
              <ol
                style={{
                  paddingLeft: 19,
                  margin: "12px 0",
                  color: "#F5F1E8",
                  fontSize: 11,
                  lineHeight: 1.7,
                }}
              >
                {idea.steps.map((step) => (
                  <li key={step} style={{ marginBottom: 4 }}>
                    {step}
                  </li>
                ))}
              </ol>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 6,
                  marginBottom: 13,
                }}
              >
                {idea.skills.map((skill) => (
                  <span
                    key={skill}
                    style={{
                      ...chipBase,
                      fontSize: 10,
                      padding: "5px 8px",
                      borderColor: "#C6A76B3D",
                    }}
                  >
                    {skill}
                  </span>
                ))}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                <button
                  type="button"
                  className="explore-save-project"
                  data-primary={index === 0}
                  disabled={alreadySaved}
                  onClick={() => saveIdea(idea)}
                  style={{
                    ...primaryStyle,
                    flex: "1 1 145px",
                    opacity: alreadySaved ? 0.65 : undefined,
                  }}
                >
                  <Check size={14} />
                  {alreadySaved ? "On your shelf" : "Save project"}
                </button>
                <button
                  type="button"
                  className="explore-add-build-task"
                  onClick={() => addBuildTask(idea)}
                  style={{
                    ...secondaryStyle,
                    flex: "1 1 145px",
                    color: "#C6A76B",
                    borderColor: "#C6A76B52",
                  }}
                >
                  <Plus size={14} />
                  Add to My Week
                </button>
              </div>
              <button
                type="button"
                className="explore-copy-readme"
                onClick={() => copyReadme(readme)}
                style={{ ...secondaryStyle, width: "100%", marginTop: 8 }}
              >
                <Clipboard size={14} />
                Generate & copy README
              </button>
            </article>
          );
        })}
      </div>
      <div
        className="explore-portfolio-shelf"
        hidden={buildTab === "ideas"}
        style={{
          marginTop: 21,
          borderTop: "1px solid #414040",
          paddingTop: 18,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
            marginBottom: 12,
          }}
        >
          <div>
            <h3 style={{ fontSize: 17 }}>Your portfolio shelf</h3>
            <p style={{ ...mutedStyle, fontSize: 11, marginTop: 3 }}>
              Saved ideas and finished work stay distinct—only mark a project
              finished when you have completed it.
            </p>
          </div>
          <span style={{ color: "#C6A76B", fontSize: 11 }}>
            {projects.length} saved
          </span>
        </div>
        {projects.length === 0 ? (
          <div
            className="explore-shelf-empty"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 11,
              padding: 16,
              border: "1px dashed #414040",
              borderRadius: 10,
              color: "#BBB8B2",
            }}
          >
            <Lightbulb size={19} style={{ color: "#C6A76B" }} />
            <p style={{ fontSize: 12 }}>
              Your shelf is ready. Save a starter in Ideas, then add your own
              screenshots, notes, and finished tasks as you go.
            </p>
          </div>
        ) : (
          <>
            <div hidden={buildTab !== "finished"}>
              <h4
                className="explore-shelf-finished-heading"
                style={{ color: "#C6A76B", fontSize: 12, margin: "12px 0 8px" }}
              >
                Finished work · {finished.length}
              </h4>
              {finished.length === 0 ? (
                <p style={{ ...mutedStyle, fontSize: 11, marginBottom: 12 }}>
                  No finished projects yet. That is completely fine—save an idea
                  and build it at your pace.
                </p>
              ) : (
                <>
                  <div
                    className="explore-shelf-finished"
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
                      gap: 9,
                      marginBottom: 12,
                    }}
                  >
                    {visibleFinished.map((project) => (
                      <article
                        key={project.id}
                        style={{
                          ...cardStyle,
                          padding: 12,
                          borderColor: "#C6A76B4C",
                          background: "#C6A76B0A",
                        }}
                      >
                        <strong style={{ fontSize: 13 }}>
                          {project.title}
                        </strong>
                        <p
                          style={{ ...mutedStyle, fontSize: 11, marginTop: 5 }}
                        >
                          {project.description}
                        </p>
                        <span
                          style={{
                            color: "#C6A76B",
                            fontSize: 10,
                            display: "block",
                            marginTop: 8,
                          }}
                        >
                          <CheckCircle2
                            size={12}
                            style={{ verticalAlign: "-2px", marginRight: 5 }}
                          />
                          Finished work
                        </span>
                        <button
                          type="button"
                          className="explore-copy-shelf-readme"
                          onClick={() => copyReadme(project.readme)}
                          style={{ ...secondaryStyle, marginTop: 9 }}
                        >
                          <Clipboard size={13} />
                          Copy README
                        </button>
                      </article>
                    ))}
                  </div>
                  {finished.length > 3 && (
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 12,
                      }}
                    >
                      <span style={{ ...mutedStyle, fontSize: 10 }}>
                        Showing {finishedPage * 3 + 1}–
                        {Math.min(finishedPage * 3 + 3, finished.length)} of{" "}
                        {finished.length}
                      </span>
                      <button
                        type="button"
                        className="explore-more-finished"
                        onClick={() =>
                          setFinishedPage(
                            (page) =>
                              (page + 1) % Math.ceil(finished.length / 3),
                          )
                        }
                        style={secondaryStyle}
                      >
                        Show more finished work <ArrowRight size={13} />
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
            {buildTab === "saved" && !saved.length && (
              <p>Your saved shelf is ready. Choose an idea to begin.</p>
            )}
            {buildTab === "saved" && saved.length > 0 && (
              <>
                <h4
                  className="explore-shelf-saved-heading"
                  style={{
                    color: "#C6A76B",
                    fontSize: 12,
                    margin: "12px 0 8px",
                  }}
                >
                  Saved / underway · {saved.length}
                </h4>
                <div
                  className="explore-shelf-saved"
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
                    gap: 9,
                  }}
                >
                  {visibleSaved.map((project) => (
                    <article
                      key={project.id}
                      style={{ ...cardStyle, padding: 12 }}
                    >
                      <strong style={{ fontSize: 13 }}>{project.title}</strong>
                      <p style={{ ...mutedStyle, fontSize: 11, marginTop: 5 }}>
                        {project.description}
                      </p>
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: 5,
                          marginTop: 8,
                        }}
                      >
                        {project.skills.map((skill) => (
                          <span
                            key={skill}
                            style={{
                              ...chipBase,
                              fontSize: 9,
                              padding: "4px 7px",
                            }}
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                      <div
                        style={{
                          display: "flex",
                          gap: 7,
                          flexWrap: "wrap",
                          marginTop: 9,
                        }}
                      >
                        <button
                          type="button"
                          className="explore-mark-finished"
                          onClick={() => markFinished(project)}
                          style={{
                            ...secondaryStyle,
                            color: "#C6A76B",
                            borderColor: "#C6A76B4D",
                          }}
                        >
                          <CheckCircle2 size={13} />
                          Mark finished
                        </button>
                        <button
                          type="button"
                          className="explore-copy-shelf-readme"
                          onClick={() => copyReadme(project.readme)}
                          style={secondaryStyle}
                        >
                          <Clipboard size={13} />
                          Copy README
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
                {saved.length > 3 && (
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                      marginTop: 10,
                    }}
                  >
                    <span style={{ ...mutedStyle, fontSize: 10 }}>
                      Showing {savedPage * 3 + 1}–
                      {Math.min(savedPage * 3 + 3, saved.length)} of{" "}
                      {saved.length}
                    </span>
                    <button
                      type="button"
                      className="explore-more-saved"
                      onClick={() =>
                        setSavedPage(
                          (page) => (page + 1) % Math.ceil(saved.length / 3),
                        )
                      }
                      style={secondaryStyle}
                    >
                      Show more saved projects <ArrowRight size={13} />
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
      {copyMessage && (
        <p
          className="explore-live-message"
          role="status"
          style={{ color: "#C6A76B", fontSize: 12, marginTop: 12 }}
        >
          {copyMessage}
        </p>
      )}
    </section>
  );
}

interface OpportunityType {
  id: string;
  label: string;
  description: string;
  whoFor: string;
  color: string;
}
const OPPORTUNITY_TYPES: OpportunityType[] = [
  {
    id: "hackathon",
    label: "Beginner-friendly hackathon",
    description:
      "A short team or solo build sprint where participants make and explain a small solution.",
    whoFor:
      "Learners who want a time-boxed project, a team experience, or practice sharing a prototype.",
    color: "violet",
  },
  {
    id: "ideathon",
    label: "Student ideathon",
    description:
      "A short idea-and-pitch challenge: explain a problem and sketch a possible solution, without needing to code.",
    whoFor:
      "School or college learners who enjoy ideas, teamwork, design, or public speaking; check the organiser's eligibility.",
    color: "cyan",
  },
  {
    id: "internship",
    label: "Beginner internship exploration",
    description:
      "Research supervised learning placements and what skills or work samples they ask for. This is not a listed vacancy.",
    whoFor:
      "Eligible learners who can verify age, stage, supervision, location, hours, and costs; school students should involve a trusted adult.",
    color: "cyan",
  },
  {
    id: "scholarship",
    label: "Scholarship research",
    description:
      "Look for legitimate education-funding opportunities and learn what evidence and eligibility they require.",
    whoFor:
      "Learners checking subject, stage, financial or achievement criteria with their institution and official funder.",
    color: "cyan",
  },
  {
    id: "workshop",
    label: "Beginner workshop",
    description:
      "A guided practice session for one skill, often with a small exercise and feedback.",
    whoFor:
      "Learners who want a low-pressure first try; verify level, cost, safety, and accessibility before joining.",
    color: "cyan",
  },
  {
    id: "competition",
    label: "Student project competition",
    description:
      "A chance to show a project, essay, model, performance, or research idea under a published set of rules.",
    whoFor:
      "Learners ready to share a small piece of original work; check age categories, rights, rules, and actual dates.",
    color: "cyan",
  },
  {
    id: "open-source",
    label: "Open-source contribution",
    description:
      "A way to improve a public project through a small code, design, translation, or documentation contribution.",
    whoFor:
      "Learners who want to practise collaboration and review project guidelines before contributing.",
    color: "cyan",
  },
  {
    id: "research-poster",
    label: "Student research poster session",
    description:
      "A format for presenting a focused question, method, evidence, and limitations in a visual summary.",
    whoFor:
      "Learners curious about research who can ask a teacher or mentor about appropriate supervision.",
    color: "amber",
  },
  {
    id: "design-critique",
    label: "Design critique circle",
    description:
      "A peer feedback session where people discuss what is clear, confusing, and worth testing next.",
    whoFor:
      "Learners building visual, product, content, or service design skills.",
    color: "pink",
  },
  {
    id: "climate-challenge",
    label: "Climate solutions challenge",
    description:
      "A project format for exploring an environmental problem and testing an evidence-aware idea.",
    whoFor:
      "Learners interested in climate, energy, nature, data, or community problem-solving.",
    color: "lime",
  },
  {
    id: "community-project",
    label: "Community service project",
    description:
      "A supervised, community-led activity that responds to a need identified by the people involved.",
    whoFor:
      "Learners who want to contribute locally, listen first, and work with a trusted adult or organiser.",
    color: "emerald",
  },
  {
    id: "maker-showcase",
    label: "Maker showcase",
    description:
      "A chance to demonstrate a physical build, prototype, experiment, or carefully documented process.",
    whoFor:
      "Learners who want to share hands-on work and talk about iterations, not just a polished result.",
    color: "coral",
  },
  {
    id: "creator-collaboration",
    label: "Creator collaboration circle",
    description:
      "A peer project for planning, making, and reviewing original educational or creative content.",
    whoFor:
      "Learners exploring the creator economy who want to practise rights-aware collaboration.",
    color: "magenta",
  },
];
export function OpportunityRadar({
  profile,
  path,
  onAddTask,
  onSuggestTypes,
}: {
  profile: Profile;
  path: CareerPath;
  onAddTask: (task: Task) => boolean | void;
  onSuggestTypes?: () => Promise<LiveResult<{ types: { title: string; description: string; who: string }[] }>>;
}) {
  const [reminders, setReminders] = useState<Record<string, ReminderRecord>>(
    {},
  );
  const [activeReminder, setActiveReminder] = useState<string | null>(null);
  const [draftDates, setDraftDates] = useState<Record<string, string>>({});
  const [realNames, setRealNames] = useState<Record<string, string>>({});
  const legacyReminders = useMemo(() => loadLegacyRadarReminders(), []);
  const [confirmed, setConfirmed] = useState<Record<string, boolean>>({});
  const [personalDetails, setPersonalDetails] = useState<
    Record<string, { description: string; whoFor: string }>
  >({});
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [today, setToday] = useState(dateTodayLocal());
  const [suggestedTypes, setSuggestedTypes] = useState<OpportunityType[]>([]);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestionMessage, setSuggestionMessage] = useState("");
  const [opportunityPage, setOpportunityPage] = useState(0);
  useEffect(() => {
    setReminders(loadReminders(profile.name));
    setSuggestedTypes(loadRadarTypes(profile.name));
    setOpportunityPage(0);
  }, [profile.name]);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(dateTodayLocal()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  async function suggestTypes() {
    if (!onSuggestTypes) {
      setOpportunityPage(0);
      setSuggestionMessage(
        "Personal suggestions are unavailable right now; the general sample types remain below.",
      );
      return;
    }
    setSuggesting(true);
    setSuggestionMessage("");
    setError("");
    try {
      const result = await onSuggestTypes();
      const suggestions = result.data.types;
      const safeSuggestions = suggestions
        .filter(
          (item) =>
            item &&
            typeof item.title === "string" &&
            typeof item.description === "string" &&
            typeof item.who === "string",
        )
        .slice(0, 4)
        .map((item, index) => {
          const scrub = (value: string) =>
            value
              .replace(/https?:\/\/\S+|www\.\S+/gi, "official page")
              .replace(/\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/g, "a date to verify")
              .replace(
                /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?\b/gi,
                "a date to verify",
              )
              .trim()
              .slice(0, 420);
          const color = "cyan";
          return {
            id: stableOpportunityId(scrub(item.title)),
            label: scrub(item.title) || "Suggested opportunity type",
            description: scrub(item.description),
            whoFor: scrub(item.who),
            color,
          };
        });
      if (!safeSuggestions.length) throw new Error("No suggestions returned");
      const retained = suggestedTypes.filter(
        (item) =>
          reminders[item.id] &&
          !safeSuggestions.some((next) => next.id === item.id),
      );
      const merged = [...safeSuggestions, ...retained].slice(0, 50);
      setSuggestedTypes(merged);
      saveRadarTypes(profile.name, merged);
      setOpportunityPage(0);
      setSuggestionMessage(
        `${resultLabel(result)} Generic types only—verify real opportunities with their official organiser.`,
      );
    } catch (error) {
      setOpportunityPage(0);
      setSuggestionMessage(
        `${error instanceof Error ? error.message : "Could not load live suggestions."} Built-in sample types and previously saved suggestions remain available below. Use Suggest types for me to retry.`,
      );
    } finally {
      setSuggesting(false);
    }
  }

  function detailFor(item: OpportunityType) {
    return (
      personalDetails[item.id] ?? {
        description: item.description,
        whoFor: item.whoFor,
      }
    );
  }
  function updateDetail(
    item: OpportunityType,
    field: "description" | "whoFor",
    value: string,
  ) {
    setPersonalDetails((previous) => ({
      ...previous,
      [item.id]: { ...detailFor(item), [field]: value },
    }));
  }
  function addOpportunityTask(item: OpportunityType) {
    const detail = detailFor(item);
    const accepted = onAddTask(
      makeTask(
        `Explore: ${item.label}`,
        `${detail.description.trim() || item.description} Who this may suit: ${detail.whoFor.trim() || item.whoFor} Path to explore: ${path.title}. Verify any real opportunity directly with its official organiser before acting.`,
        25,
        "cyan",
      ),
    );
    setNotice(
      accepted === false
        ? "No task added. Your week may be full or this research step is already planned."
        : `“${item.label}” was added to My Week as a research step.`,
    );
    setError("");
  }
  function confirmReminder(
    event: React.FormEvent<HTMLFormElement>,
    item: OpportunityType,
  ) {
    event.preventDefault();
    const date = draftDates[item.id] ?? "";
    const opportunityName = (
      realNames[item.id] ??
      reminders[item.id]?.opportunityName ??
      ""
    ).trim();
    if (opportunityName.length < 2) {
      setError(
        "Add the real opportunity name from the official page so you can recognise this reminder later.",
      );
      return;
    }
    if (!isValidFutureDate(date)) {
      setError(
        "Enter a valid date today or later. Use the date shown by the official organiser.",
      );
      return;
    }
    if (!confirmed[item.id]) {
      setError(
        "Please confirm that you checked this real date on the official page before saving it.",
      );
      return;
    }
    const updated = {
      ...reminders,
      [item.id]: {
        date,
        opportunityName,
        verifiedByStudent: true as const,
        savedAt: new Date().toISOString(),
      },
    };
    if (
      !saveRadarTypes(profile.name, suggestedTypes) ||
      !saveReminders(profile.name, updated)
    ) {
      setError(
        "Could not save the date to your signed-in account. Check your connection and storage settings, then try again.",
      );
      return;
    }
    setReminders(updated);
    setActiveReminder(null);
    setError("");
    setNotice(
      `Date saved to your signed-in account: ${friendlyDate(date)}. The in-app countdown uses the date you confirmed.`,
    );
  }
  function removeReminder(id: string) {
    const updated = { ...reminders };
    delete updated[id];
    if (saveReminders(profile.name, updated)) {
      setReminders(updated);
      setNotice("The saved date was removed from your signed-in account.");
    } else
      setError("Could not update the saved date in your signed-in account. Please try again.");
  }

  const allOpportunityTypes = [...suggestedTypes, ...OPPORTUNITY_TYPES];
  const opportunityPageSize = 3;
  const visibleOpportunityTypes = allOpportunityTypes.slice(
    opportunityPage * opportunityPageSize,
    (opportunityPage + 1) * opportunityPageSize,
  );

  return (
    <section
      className="explore-panel explore-opportunity-panel panel"
      style={panelStyle}
      aria-labelledby="explore-opportunity-title"
    >
      <div
        className="explore-panel-heading"
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 14,
          flexWrap: "wrap",
          marginBottom: 15,
        }}
      >
        <div>
          <div
            className="explore-eyebrow"
            style={{
              color: "#C6A76B",
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 1.2,
              marginBottom: 7,
            }}
          >
            <CalendarDays
              size={14}
              style={{ verticalAlign: "-3px", marginRight: 6 }}
            />
            OPPORTUNITY RADAR
          </div>
          <h2
            id="explore-opportunity-title"
            style={{ fontSize: "clamp(22px, 3vw, 29px)" }}
          >
            Find a useful next experience.
          </h2>
          <p style={{ ...mutedStyle, marginTop: 5 }}>
            Explore formats that could help you practise {path.title} skills.
          </p>
        </div>
        <span
          className="explore-opportunity-signal"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 7,
            padding: "8px 11px",
            color: "#C6A76B",
            borderRadius: 999,
            background: "#C6A76B11",
            border: "1px solid #C6A76B45",
            fontSize: 11,
          }}
        >
          <Compass size={14} />
          Explore · verify · decide
        </span>
      </div>
      <div
        className="explore-sample-warning"
        role="note"
        style={{
          padding: "12px 14px",
          borderRadius: 9,
          border: "1px solid #C6A76B66",
          color: "#C6A76B",
          background: "linear-gradient(100deg, #C6A76B15, #C6A76B08)",
          fontSize: 12,
          lineHeight: 1.6,
          marginBottom: 13,
        }}
      >
        <strong>
          Sample opportunity types — verify event, dates and eligibility on the
          official page.
        </strong>{" "}
        These are generic formats only, not listings for specific events or
        organisations.
      </div>
      <LiveStatus />
      <div
        className="explore-suggest-action"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
          margin: "0 0 10px",
        }}
      >
        <button
          type="button"
          className="explore-suggest-types"
          onClick={suggestTypes}
          disabled={suggesting}
          style={{
            ...secondaryStyle,
            color: "#C6A76B",
            borderColor: "#C6A76B60",
            background: "#C6A76B12",
          }}
        >
          <Sparkles size={14} />
          {suggesting ? "Suggesting types…" : "Suggest types for me"}
        </button>
        <span style={{ ...mutedStyle, fontSize: 10 }}>
          Personalized suggestions are generic types only—no dates or event
          links.
        </span>
      </div>
      {suggestionMessage && (
        <p
          className="explore-suggestion-message"
          role="status"
          style={{ ...mutedStyle, fontSize: 11, marginBottom: 10 }}
        >
          {suggestionMessage}
        </p>
      )}
      <div className="opportunity-radar-scope" aria-hidden="true">
        <span />
        <i />
        <i />
        <i />
      </div>
      <details className="radar-tips">
        <summary>See a few safe ways to explore</summary>{" "}
        <div
          className="explore-radar-blips"
          aria-label="Opportunity exploration tips"
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, 185px), 1fr))",
            gap: 8,
            marginBottom: 14,
          }}
        >
          {[
            "Start with the format, then check who runs it.",
            "A small contribution can be more useful than a big title.",
            "Ask a trusted mentor about safety, cost, and fit.",
          ].map((blip, index) => (
            <div
              key={blip}
              className={`explore-radar-blip explore-radar-blip-${index + 1}`}
              style={{
                display: "flex",
                gap: 8,
                alignItems: "flex-start",
                padding: 10,
                border: "1px solid #C6A76B38",
                borderRadius: 9,
                background: "#C6A76B09",
                color: "#F5F1E8",
                fontSize: 11,
                lineHeight: 1.5,
              }}
            >
              <Sparkles
                size={14}
                style={{
                  flexShrink: 0,
                  marginTop: 1,
                  color: "#C6A76B",
                }}
              />
              {blip}
            </div>
          ))}
        </div>
      </details>
      <div
        className="explore-opportunity-list"
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 290px), 1fr))",
          gap: 11,
        }}
      >
        {visibleOpportunityTypes.map((item) => {
          const accent = PALETTE.cyan;
          const reminder = reminders[item.id];
          const detail = detailFor(item);
          const showForm = activeReminder === item.id;
          return (
            <article
              key={item.id}
              className="explore-opportunity-card"
              style={{
                ...cardStyle,
                borderColor: reminder ? `${accent}70` : "#414040",
                boxShadow: reminder ? `inset 0 0 0 1px ${accent}14` : undefined,
              }}
            >
              <div
                style={{ display: "flex", gap: 10, alignItems: "flex-start" }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 30,
                    height: 30,
                    flexShrink: 0,
                    display: "grid",
                    placeItems: "center",
                    borderRadius: 9,
                    color: accent,
                    background: `${accent}18`,
                    border: `1px solid ${accent}45`,
                  }}
                >
                  <ExternalLink size={15} />
                </span>
                <div>
                  <h3 style={{ fontSize: 15, lineHeight: 1.4 }}>
                    {item.label}
                  </h3>
                  <p style={{ ...mutedStyle, fontSize: 11, marginTop: 5 }}>
                    {item.description}
                  </p>
                </div>
              </div>
              <p style={{ ...mutedStyle, marginTop: 12 }}>
                <strong style={{ color: PALETTE.cyan }}>
                  Who it may suit:
                </strong>{" "}
                {detail.whoFor}
              </p>
              {!reminder && (
                <p style={{ ...mutedStyle, marginTop: 8 }}>
                  Countdown: add a real, verified date first.
                </p>
              )}
              <details>
                <summary>Edit your research notes</summary>{" "}
                <div
                  className="explore-opportunity-fields"
                  style={{ display: "grid", gap: 9, marginTop: 13 }}
                >
                  <label
                    style={{ color: "#F5F1E8", fontSize: 11, fontWeight: 700 }}
                  >
                    Description to explore
                    <textarea
                      className="explore-opportunity-description"
                      value={detail.description}
                      maxLength={500}
                      rows={3}
                      onChange={(event) =>
                        updateDetail(item, "description", event.target.value)
                      }
                      style={{
                        ...inputStyle,
                        display: "block",
                        marginTop: 5,
                        resize: "vertical",
                        fontWeight: 400,
                        lineHeight: 1.5,
                      }}
                    />
                  </label>
                  <label
                    style={{ color: "#F5F1E8", fontSize: 11, fontWeight: 700 }}
                  >
                    Who it may be for
                    <input
                      className="explore-opportunity-who"
                      value={detail.whoFor}
                      maxLength={220}
                      onChange={(event) =>
                        updateDetail(item, "whoFor", event.target.value)
                      }
                      style={{
                        ...inputStyle,
                        display: "block",
                        marginTop: 5,
                        fontWeight: 400,
                      }}
                    />
                  </label>
                </div>
              </details>
              <div
                className="explore-opportunity-actions"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 7,
                  marginTop: 12,
                }}
              >
                <button
                  type="button"
                  className="explore-add-opportunity-task"
                  onClick={() => addOpportunityTask(item)}
                  style={{
                    ...primaryStyle,
                    flex: "1 1 150px",
                    background: "#C6A76B18",
                    color: "#C6A76B",
                    borderColor: "#C6A76B",
                  }}
                >
                  <Plus size={14} />
                  Add to My Week
                </button>
                <button
                  type="button"
                  className="explore-toggle-reminder"
                  aria-expanded={showForm}
                  onClick={() => {
                    setActiveReminder(showForm ? null : item.id);
                    setError("");
                  }}
                  style={{
                    ...secondaryStyle,
                    flex: "1 1 135px",
                    borderColor: reminder ? `${accent}70` : undefined,
                    color: reminder ? accent : undefined,
                  }}
                >
                  <CalendarDays size={14} />
                  {reminder ? "Update date" : "Add reminder"}
                </button>
              </div>
              {reminder && (
                <div
                  className="explore-confirmed-date"
                  style={{
                    marginTop: 11,
                    padding: 11,
                    borderRadius: 9,
                    border: `1px solid ${accent}50`,
                    background: `${accent}0d`,
                  }}
                >
                  <strong
                    style={{ display: "block", color: accent, fontSize: 11 }}
                  >
                    {reminder.opportunityName || "Student-confirmed date"}
                  </strong>
                  <span
                    style={{
                      display: "block",
                      color: "#F5F1E8",
                      fontSize: 12,
                      marginTop: 4,
                    }}
                  >
                    {friendlyDate(reminder.date)}
                  </span>
                  <span
                    style={{
                      display: "block",
                      color: "#F5F1E8",
                      fontSize: 11,
                      marginTop: 3,
                    }}
                  >
                    {reminder.date < today
                      ? "This date has passed"
                      : `${daysUntil(reminder.date)} ${daysUntil(reminder.date) === 1 ? "day" : "days"} away`}{" "}
                    · date entered and verified by you
                  </span>
                  <button
                    type="button"
                    className="explore-remove-reminder"
                    onClick={() => removeReminder(item.id)}
                    style={{
                      ...secondaryStyle,
                      minHeight: 29,
                      padding: "5px 8px",
                      marginTop: 8,
                      fontSize: 10,
                    }}
                  >
                    Remove saved date
                  </button>
                </div>
              )}
              {showForm && (
                <form
                  className="explore-reminder-form"
                  onSubmit={(event) => confirmReminder(event, item)}
                  style={{
                    display: "grid",
                    gap: 8,
                    marginTop: 11,
                    padding: 11,
                    borderRadius: 9,
                    border: `1px solid ${accent}45`,
                    background: "#0B0B0C",
                  }}
                >
                  <label>
                    Real opportunity name
                    <input
                      value={
                        realNames[item.id] ?? reminder?.opportunityName ?? ""
                      }
                      maxLength={160}
                      required
                      placeholder="Enter the actual name you verified"
                      onChange={(event) =>
                        setRealNames((current) => ({
                          ...current,
                          [item.id]: event.target.value,
                        }))
                      }
                      style={inputStyle}
                    />
                  </label>
                  <label
                    style={{ color: "#F5F1E8", fontSize: 11, fontWeight: 700 }}
                  >
                    Real date from the official organiser page
                    <input
                      type="date"
                      required
                      min={today}
                      value={draftDates[item.id] ?? ""}
                      onChange={(event) =>
                        setDraftDates((previous) => ({
                          ...previous,
                          [item.id]: event.target.value,
                        }))
                      }
                      style={{
                        ...inputStyle,
                        display: "block",
                        marginTop: 5,
                        colorScheme: "dark",
                      }}
                    />
                  </label>
                  <label
                    style={{
                      display: "flex",
                      gap: 8,
                      alignItems: "flex-start",
                      color: "#F5F1E8",
                      fontSize: 11,
                      lineHeight: 1.5,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(confirmed[item.id])}
                      onChange={(event) =>
                        setConfirmed((previous) => ({
                          ...previous,
                          [item.id]: event.target.checked,
                        }))
                      }
                      style={{ marginTop: 2, accentColor: accent }}
                    />
                    <span>
                      I checked this date on the official page. CareerOS stores
                      the date I entered; please verify it again if plans
                      change.
                    </span>
                  </label>
                  <button
                    type="submit"
                    className="explore-confirm-reminder"
                    style={{
                      ...secondaryStyle,
                      borderColor: `${accent}70`,
                      color: accent,
                    }}
                  >
                    <Check size={14} />
                    Save confirmed date
                  </button>
                  <p
                    style={{ color: "#BBB8B2", fontSize: 10, lineHeight: 1.5 }}
                  >
                    This date is saved to your signed-in account. The in-app countdown
                    appears only after you confirm a date. CareerOS does not
                    send a reminder notification; it shows this on-screen
                    countdown when you return.
                  </p>
                </form>
              )}
            </article>
          );
        })}
      </div>
      {allOpportunityTypes.length > opportunityPageSize && (
        <div
          className="explore-opportunity-pagination"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
            marginTop: 13,
          }}
        >
          <span style={{ ...mutedStyle, fontSize: 11 }}>
            Showing {opportunityPage * opportunityPageSize + 1}–
            {Math.min(
              (opportunityPage + 1) * opportunityPageSize,
              allOpportunityTypes.length,
            )}{" "}
            of {allOpportunityTypes.length} opportunity types
          </span>
          <div style={{ display: "flex", gap: 7 }}>
            <button
              type="button"
              className="explore-previous-opportunities"
              disabled={opportunityPage === 0}
              onClick={() =>
                setOpportunityPage((page) => Math.max(0, page - 1))
              }
              style={secondaryStyle}
            >
              Previous
            </button>
            <button
              type="button"
              className="explore-more-opportunities"
              disabled={
                (opportunityPage + 1) * opportunityPageSize >=
                allOpportunityTypes.length
              }
              onClick={() => setOpportunityPage((page) => page + 1)}
              style={{
                ...secondaryStyle,
                color: "#C6A76B",
                borderColor: "#C6A76B65",
              }}
            >
              Show more types <ArrowRight size={13} />
            </button>
          </div>
        </div>
      )}
      {Object.entries(reminders).some(
        ([id]) => !allOpportunityTypes.some((item) => item.id === id),
      ) && (
        <details>
          <summary>Older saved dates</summary>
          <p>
            These records remain saved even when their original suggestion is no
            longer available.
          </p>
          <ul>
            {Object.entries(reminders)
              .filter(
                ([id]) => !allOpportunityTypes.some((item) => item.id === id),
              )
              .map(([id, record]) => (
                <li key={id}>
                  {record.opportunityName || "Older verified date"} ·{" "}
                  {friendlyDate(record.date)}{" "}
                  <button
                    type="button"
                    style={secondaryStyle}
                    onClick={() => removeReminder(id)}
                  >
                    Remove
                  </button>
                </li>
              ))}
          </ul>
        </details>
      )}
      {Object.keys(legacyReminders).length > 0 && (
        <details>
          <summary>Older saved reminders are available</summary>
          <p>
            These older dates were not linked to a student. Import them only if
            they belong to {profile.name}.
          </p>
          <button
            type="button"
            style={secondaryStyle}
            onClick={() => {
              const merged = { ...legacyReminders, ...reminders };
              if (saveReminders(profile.name, merged)) {
                setReminders(merged);
                setNotice(
                  "Older reminders imported to this student. Review their names and dates.",
                );
              }
            }}
          >
            Import older reminders to {profile.name}
          </button>
        </details>
      )}
      <aside
        className="explore-radar-date-note"
        style={{
          padding: 12,
          borderRadius: 9,
          background: "#C6A76B0B",
          border: "1px solid #C6A76B2B",
          marginTop: 13,
          color: "#BBB8B2",
          fontSize: 11,
          lineHeight: 1.6,
        }}
      >
        <CalendarDays
          size={14}
          style={{ verticalAlign: "-3px", marginRight: 6, color: "#C6A76B" }}
        />
        No dates are prefilled or guessed. Your confirmed dates are saved to
        your signed-in account, and the displayed date is the exact date you confirmed.
        This panel does not request notification permission or send
        notifications.
      </aside>
      {(notice || error) && (
        <p
          className="explore-live-message"
          role={error ? "alert" : "status"}
          style={{
            color: "#C6A76B",
            fontSize: 12,
            marginTop: 11,
          }}
        >
          {error || notice}
        </p>
      )}
    </section>
  );
}
