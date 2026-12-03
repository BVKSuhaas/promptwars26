import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  Compass,
  Flag,
  GraduationCap,
  Lightbulb,
  ListChecks,
  Map as MapIcon,
  Maximize2,
  Minus,
  MousePointer2,
  Network,
  Plus,
  RotateCcw,
  Sparkles,
  UserRound,
  Zap,
} from "lucide-react";
import type { MapNode } from "../../shared/types";
import { PALETTE, simpleNodes } from "../experience";

const colors = PALETTE;

const stepTagForKind = (node: MapNode): string => {
  if (node.done) return "DONE ✓";
  switch (node.kind) {
    case "student":
      return "START";
    case "path":
      return "YOUR CAREER";
    case "skill":
      return "1 · LEARN";
    case "project":
      return "2 · BUILD";
    case "opportunity":
      return "3 · TRY";
    case "identity":
      return "4 · SHOWCASE";
    case "milestone":
      return "GOAL";
    default:
      return "STEP";
  }
};

function wrapLabel(text: string, maxChars = 22): [string, string | null] {
  if (text.length <= maxChars) return [text, null];
  const words = text.split(/\s+/);
  let line1 = "";
  let line2 = "";
  for (const word of words) {
    if (!line1) line1 = word;
    else if ((line1 + " " + word).length <= maxChars) line1 += " " + word;
    else if (!line2) line2 = word;
    else if ((line2 + " " + word).length <= maxChars - 1) line2 += " " + word;
    else {
      line2 = line2.slice(0, maxChars - 2) + "…";
      break;
    }
  }
  return [line1, line2 || null];
}

interface Props {
  nodes: MapNode[];
  onSelect: (node: MapNode) => void;
  onMove: (id: string, x: number, y: number) => void;
  onInteract: () => void;
  expanded?: boolean;
  onExpand?: () => void;
  preview?: boolean;
  onFuture?: () => void;
  onNextStage?: () => void;
  nextStageLabel?: string;
  initialMode?: "simple"|"list"|"full";
}

export default function CareerMap({
  nodes,
  onSelect,
  onMove,
  onInteract,
  expanded,
  onExpand,
  preview,
  onFuture,
  onNextStage,
  nextStageLabel = "Open Learn & Upskill", initialMode="simple",
}: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [mode, setMode] = useState<"simple" | "list" | "full">(initialMode);
  const visibleNodes = mode === "full" ? nodes : simpleNodes(nodes);
  const [view, setView] = useState({ x: 0, y: 0, scale: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const nodeRef = useRef(nodes);
  nodeRef.current = nodes;
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    nodeId?: string;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const pinch = useRef<{ distance: number; cx: number; cy: number } | null>(
    null,
  );

  const toSVG = (x: number, y: number) => {
    const matrix = svg.current?.getScreenCTM();
    if (!matrix) return { x, y };
    const point = new DOMPoint(x, y).matrixTransform(matrix.inverse());
    return { x: point.x, y: point.y };
  };

  const zoomAt = (factor: number, cx = 500, cy = 360) => {
    setView((previous) => {
      const scale = Math.min(2.4, Math.max(0.55, previous.scale * factor));
      return {
        scale,
        x: cx - ((cx - previous.x) * scale) / previous.scale,
        y: cy - ((cy - previous.y) * scale) / previous.scale,
      };
    });
  };

  useEffect(() => {
    const element = svg.current;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const p = toSVG(event.clientX, event.clientY);
      zoomAt(Math.exp(-event.deltaY * 0.0015), p.x, p.y);
    };
    element?.addEventListener("wheel", wheel, { passive: false });
    return () => element?.removeEventListener("wheel", wheel);
  }, [mode]);

  const pointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const point = toSVG(event.clientX, event.clientY);
    pointers.current.set(event.pointerId, point);
    svg.current?.setPointerCapture(event.pointerId);
    const element = (event.target as Element).closest("[data-node]");
    const nodeId = element?.getAttribute("data-node") || undefined;
    const node = visibleNodes.find((item) => item.id === nodeId);
    gesture.current = {
      nodeId,
      startX: point.x,
      startY: point.y,
      lastX: point.x,
      lastY: point.y,
      moved: false,
      offsetX: node
        ? (point.x - viewRef.current.x) / viewRef.current.scale - node.x
        : 0,
      offsetY: node
        ? (point.y - viewRef.current.y) / viewRef.current.scale - node.y
        : 0,
    };
    if (nodeId) onInteract();
    if (pointers.current.size === 2) {
      const [a, b] = Array.from(pointers.current.values());
      pinch.current = {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        cx: (a.x + b.x) / 2,
        cy: (a.y + b.y) / 2,
      };
      gesture.current.moved = true;
    }
  };

  const pointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    const point = toSVG(event.clientX, event.clientY);
    pointers.current.set(event.pointerId, point);
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = Array.from(pointers.current.values());
      const current = {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        cx: (a.x + b.x) / 2,
        cy: (a.y + b.y) / 2,
      };
      const old = pinch.current;
      setView((previous) => {
        const scale = Math.min(
          2.4,
          Math.max(
            0.55,
            (previous.scale * current.distance) / Math.max(old.distance, 1),
          ),
        );
        return {
          scale,
          x: current.cx - ((old.cx - previous.x) * scale) / previous.scale,
          y: current.cy - ((old.cy - previous.y) * scale) / previous.scale,
        };
      });
      pinch.current = current;
      return;
    }
    const active = gesture.current;
    if (!active) return;
    if (Math.hypot(point.x - active.startX, point.y - active.startY) > 4)
      active.moved = true;
    if (active.nodeId && active.moved && !preview && mode === "full") {
      onMove(
        active.nodeId,
        Math.max(
          90,
          Math.min(
            930,
            (point.x - viewRef.current.x) / viewRef.current.scale -
              active.offsetX,
          ),
        ),
        Math.max(
          70,
          Math.min(
            680,
            (point.y - viewRef.current.y) / viewRef.current.scale -
              active.offsetY,
          ),
        ),
      );
    } else if (!active.nodeId) {
      setView((previous) => ({
        ...previous,
        x: previous.x + point.x - active.lastX,
        y: previous.y + point.y - active.lastY,
      }));
    }
    active.lastX = point.x;
    active.lastY = point.y;
  };

  const pointerUp = (event: React.PointerEvent<SVGSVGElement>) => {
    const active = gesture.current;
    if (active?.nodeId && !active.moved && pointers.current.size === 1) {
      const node = nodeRef.current.find((item) => item.id === active.nodeId);
      if (node) onSelect(node);
    }
    pointers.current.delete(event.pointerId);
    if (svg.current?.hasPointerCapture(event.pointerId))
      svg.current.releasePointerCapture(event.pointerId);
    pinch.current = null;
    if (!pointers.current.size) gesture.current = null;
    else {
      const remaining = Array.from(pointers.current.values())[0];
      gesture.current = {
        startX: remaining.x,
        startY: remaining.y,
        lastX: remaining.x,
        lastY: remaining.y,
        moved: true,
        offsetX: 0,
        offsetY: 0,
      };
    }
  };

  const doneCount = nodes.filter((n) => n.done).length;
  const actionableCount = nodes.filter(
    (n) => n.kind !== "student" && n.kind !== "path",
  ).length;

  return (
    <section
      className={`panel map-panel ${expanded ? "expanded-map" : ""}`}
      aria-label="Interactive career map"
    >
      <div className="panel-heading map-panel-head">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> CAREER MAP · YOUR ROADMAP
          </div>
          <h2>
            Your Career Path at a Glance{" "}
            <span className="tiny-badge">
              {preview ? "Preview" : `${doneCount}/${actionableCount} steps done`}
            </span>
          </h2>
          <p>
            Follow the arrows from left to right. Tap any labeled step to read
            what to do or mark it done. Open Learn & Upskill when you’re ready to practise.
          </p>
        </div>

        <div className="map-heading-actions">
          <div className="map-mode-switch" role="group" aria-label="Map view style">
            <button
              type="button"
              className={`map-mode-btn${mode === "simple" ? " is-active" : ""}`}
              onClick={() => {
                setMode("simple");
                setView({ x: 0, y: 0, scale: 1 });
              }}
            >
              <MapIcon size={15} /> Simple Map
            </button>
            <button
              type="button"
              className={`map-mode-btn${mode === "list" ? " is-active" : ""}`}
              onClick={() => setMode("list")}
            >
              <ListChecks size={15} /> Easy Step List
            </button>
            <button
              type="button"
              className={`map-mode-btn${mode === "full" ? " is-active" : ""}`}
              onClick={() => {
                setMode("full");
                setView({ x: 0, y: 0, scale: 1 });
              }}
            >
              <Network size={15} /> Full Map ({nodes.length})
            </button>
          </div>

          {onNextStage && (
            <button
              type="button"
              className="primary-button map-next-stage-btn"
              onClick={onNextStage}
            >
              {nextStageLabel} <ArrowRight size={17} />
            </button>
          )}

          {onFuture && (
            <button
              type="button"
              className="secondary-button future-button"
              onClick={onFuture}
            >
              <Sparkles size={16} /> Future Self
            </button>
          )}
        </div>

        {onExpand && (
          <button
            className="icon-button map-expand"
            onClick={onExpand}
            aria-label="Open full career map"
          >
            <Maximize2 size={17} />
          </button>
        )}
      </div>

      {!preview && (
        <div className="map-guide-strip">
          <span>
            <strong>How to read this:</strong> Start at <b>YOU</b> on the left →
            Follow steps <b>1 · Learn</b> → <b>2 · Build</b> → <b>3 · Try</b> →{" "}
            <b>4 · Showcase</b>. Tap any box to inspect it!
          </span>
        </div>
      )}

      {mode === "list" ? (
        <div className="map-easy-list" aria-label="Easy step-by-step career list">
          {nodes
            .filter((n) => n.kind !== "student")
            .map((node, index) => {
              const color = colors[node.done ? "emerald" : node.color];
              return (
                <button
                  key={node.id}
                  type="button"
                  className={`map-easy-card${node.done ? " is-done" : ""}`}
                  style={{ "--card-accent": color } as React.CSSProperties}
                  onClick={() => onSelect(node)}
                >
                  <div className="map-easy-card-head">
                    <span className="map-easy-badge">
                      {node.done ? (
                        <>
                          <CheckCircle2 size={14} /> Completed
                        </>
                      ) : (
                        `Step ${index + 1} · ${stepTagForKind(node)}`
                      )}
                    </span>
                    {node.minutes > 0 && (
                      <span className="map-easy-time">{node.minutes} min</span>
                    )}
                  </div>
                  <h3>{node.title}</h3>
                  <p>{node.description}</p>
                  <span className="map-easy-cta">
                    Tap to open details or mark done <ArrowRight size={14} />
                  </span>
                </button>
              );
            })}
        </div>
      ) : (
        <div className="map-canvas">
          <div className="map-hint">
            <MousePointer2 size={13} />
            <span>
              {mode === "simple"
                ? "Simple 6-step flow · Click any box to inspect or mark done"
                : "Full map · Drag boxes to rearrange · Click any box to inspect"}
            </span>
          </div>
          <svg
            ref={svg}
            viewBox="0 0 1020 700"
            className="career-svg"
            role="group"
            aria-label="Career map. Click a node to inspect it, or switch to Easy Step List."
            onPointerDown={pointerDown}
            onPointerMove={pointerMove}
            onPointerUp={pointerUp}
            onPointerCancel={pointerUp}
          >
            <defs>
              <pattern
                id="dots"
                width="28"
                height="28"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="1" cy="1" r="1.2" fill="#414040" opacity="0.55" />
              </pattern>
              <filter id="linkGlow">
                <feGaussianBlur stdDeviation="3" />
              </filter>
              <radialGradient id="mapAura">
                <stop stopColor="#C6A76B" stopOpacity="0.1" />
                <stop offset="1" stopColor="#C6A76B" stopOpacity="0" />
              </radialGradient>
              <marker
                id="flowArrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#C6A76B" />
              </marker>
            </defs>
            <rect width="1020" height="700" fill="url(#dots)" />
            <ellipse cx="510" cy="350" rx="440" ry="310" fill="url(#mapAura)" />
            <g transform={`translate(${view.x},${view.y}) scale(${view.scale})`}>
              {visibleNodes.map((node) => {
                const parent = visibleNodes.find(
                  (item) => item.id === node.parent,
                );
                if (!parent) return null;
                const color = colors[node.done ? "emerald" : node.color];
                const dx = node.x - parent.x;
                const dy = node.y - parent.y;
                const dist = Math.max(1, Math.hypot(dx, dy));
                const endTrim = node.kind === "student" ? 50 : 96;
                const ex = node.x - (dx / dist) * Math.min(endTrim, dist * 0.38);
                const ey = node.y - (dy / dist) * Math.min(48, dist * 0.35);
                const d = `M ${parent.x} ${parent.y} C ${(parent.x + ex) / 2} ${parent.y}, ${(parent.x + ex) / 2} ${ey}, ${ex} ${ey}`;
                return (
                  <g key={`link-${node.id}`}>
                    <path
                      d={d}
                      stroke={color}
                      strokeWidth="6"
                      opacity="0.16"
                      fill="none"
                      filter="url(#linkGlow)"
                    />
                    <path
                      d={d}
                      stroke={color}
                      strokeWidth="2.4"
                      opacity="0.72"
                      fill="none"
                      markerEnd="url(#flowArrow)"
                      strokeDasharray={
                        node.done ? undefined : node.kind === "opportunity" ? "6 5" : "2 4"
                      }
                    />
                  </g>
                );
              })}
              {visibleNodes.map((node) => {
                const color = colors[node.done ? "emerald" : node.color];
                const Icon = node.done
                  ? Check
                  : node.kind === "student"
                    ? GraduationCap
                    : node.kind === "path"
                      ? Compass
                      : node.kind === "project"
                        ? Code2
                        : node.kind === "opportunity"
                          ? Zap
                          : node.kind === "identity"
                            ? UserRound
                            : node.kind === "milestone"
                              ? Flag
                              : Lightbulb;
                const width =
                  node.kind === "path"
                    ? 236
                    : node.kind === "student"
                      ? 124
                      : 224;
                const [line1, line2] = wrapLabel(node.title, 22);
                const height = line2 ? 94 : 80;
                return (
                  <g
                    key={node.id}
                    data-node={node.id}
                    transform={`translate(${node.x},${node.y})`}
                    className="map-node"
                    tabIndex={0}
                    role="button"
                    aria-label={`${node.title}, ${stepTagForKind(node)}. Press Enter to inspect.`}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelect(node);
                      }
                      const moves: Record<string, [number, number]> = {
                        ArrowLeft: [-10, 0],
                        ArrowRight: [10, 0],
                        ArrowUp: [0, -10],
                        ArrowDown: [0, 10],
                      };
                      if (moves[event.key] && !preview && mode === "full") {
                        event.preventDefault();
                        const [dx, dy] = moves[event.key];
                        onMove(
                          node.id,
                          Math.max(90, Math.min(930, node.x + dx)),
                          Math.max(70, Math.min(680, node.y + dy)),
                        );
                      }
                    }}
                  >
                    {node.kind === "student" ? (
                      <>
                        <circle
                          r="46"
                          fill="#171719"
                          stroke={colors.emerald}
                          strokeWidth="2.5"
                        />
                        <circle
                          r="55"
                          fill="none"
                          stroke={colors.emerald}
                          strokeDasharray="4 5"
                          opacity="0.55"
                        />
                        <Icon
                          x={-17}
                          y={-22}
                          width={34}
                          height={34}
                          color={colors.emerald}
                        />
                        <text
                          y="24"
                          textAnchor="middle"
                          fill="#C6A76B"
                          fontSize="12"
                          fontWeight="800"
                        >
                          START
                        </text>
                        <text
                          y="76"
                          textAnchor="middle"
                          fill="#F5F1E8"
                          fontSize="18"
                          fontWeight="700"
                        >
                          {node.title}
                        </text>
                      </>
                    ) : (
                      <>
                        <rect
                          x={-width / 2}
                          y={-height / 2}
                          width={width}
                          height={height}
                          rx="16"
                          fill="#171719"
                          stroke={color}
                          strokeWidth={node.kind === "path" ? 2.6 : 1.9}
                          strokeOpacity={node.done ? 0.95 : 0.78}
                          strokeDasharray={node.done ? undefined : "6 3"}
                        />
                        <rect
                          x={-width / 2 + 12}
                          y={-height / 2 + 12}
                          width="28"
                          height="28"
                          rx="8"
                          fill={color}
                          fillOpacity="0.16"
                        />
                        <Icon
                          x={-width / 2 + 18}
                          y={-height / 2 + 18}
                          width={16}
                          height={16}
                          color={color}
                        />
                        <text
                          x={-width / 2 + 48}
                          y={-height / 2 + 31}
                          fill={color}
                          fontSize="13"
                          fontWeight="800"
                        >
                          {stepTagForKind(node)}
                        </text>
                        <text
                          x={-width / 2 + 14}
                          y={-height / 2 + 57}
                          fill="#F5F1E8"
                          fontSize="16"
                          fontWeight="700"
                        >
                          {line1}
                        </text>
                        {line2 && (
                          <text
                            x={-width / 2 + 14}
                            y={-height / 2 + 78}
                            fill="#F5F1E8"
                            fontSize="15"
                            fontWeight="600"
                          >
                            {line2}
                          </text>
                        )}
                      </>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
          <div className="map-controls">
            <button aria-label="Zoom in" onClick={() => zoomAt(1.2)}>
              <Plus size={16} />
            </button>
            <span>{Math.round(view.scale * 100)}%</span>
            <button aria-label="Zoom out" onClick={() => zoomAt(1 / 1.2)}>
              <Minus size={16} />
            </button>
            <i />
            <button
              aria-label="Reset View"
              title="Reset View"
              onClick={() => setView({ x: 0, y: 0, scale: 1 })}
            >
              <RotateCcw size={15} />
            </button>
            <button
              aria-label="Center on me"
              title="Center on me"
              onClick={() => setView({ x: 0, y: 0, scale: 1 })}
            >
              <GraduationCap size={18} />
            </button>
          </div>
        </div>
      )}

      <div className="map-legend" aria-label="Map icons and step labels; check marks and solid borders indicate completed steps">
        {[
          { color: "coral", label: "Your Career", Icon: Compass },
          { color: "amber", label: "1 · Learn", Icon: Lightbulb },
          { color: "violet", label: "2 · Build", Icon: Code2 },
          { color: "cyan", label: "3 · Try", Icon: Zap },
          { color: "pink", label: "4 · Showcase", Icon: UserRound },
          { color: "emerald", label: "Done ✓", Icon: CheckCircle2 },
        ].map((item) => (
          <span key={item.color}>
            <item.Icon
              size={14}
              aria-hidden="true"
              style={{ color: colors[item.color as keyof typeof colors] }}
            />
            {item.label}
          </span>
        ))}
      </div>
    </section>
  );
}
