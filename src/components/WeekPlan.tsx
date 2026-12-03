import { useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bell,
  BookOpen,
  Briefcase,
  CalendarDays,
  Check,
  Clock3,
  Code2,
  Flame,
  GripVertical,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import type { Task } from "../../shared/types";
import { formatTime } from "../lib";
import { PALETTE } from "../experience";

type TaskCategory = "learn" | "build" | "apply" | "identity";

const categoryColors: Record<TaskCategory, string> = {
  learn: "lime",
  build: "violet",
  apply: "cyan",
  identity: "pink",
};

const getTaskCategory = (task: Task): TaskCategory => {
  const optionalCategory = (task as Task & { category?: unknown }).category;
  if (
    optionalCategory === "learn" ||
    optionalCategory === "build" ||
    optionalCategory === "apply" ||
    optionalCategory === "identity"
  ) {
    return optionalCategory;
  }

  const text = `${task.id} ${task.title}`.toLowerCase();
  const keywordCategories: Array<[TaskCategory, RegExp]> = [
    ["identity", /identity|reflect|values|career|interest|profile|goal|story/],
    ["apply", /apply|practice|interview|resume|network|ship|deploy|try|test/],
    ["build", /build|project|code|prototype|create|portfolio|make/],
    ["learn", /learn|lesson|study|read|tutorial|course|concept|basics/],
  ];
  const keywordMatch = keywordCategories.find(([, pattern]) =>
    pattern.test(text),
  );
  if (keywordMatch) return keywordMatch[0];

  const colorCategories: Partial<Record<Task["color"], TaskCategory>> = {
    amber: "learn",
    violet: "build",
    cyan: "apply",
    emerald: "identity",
    coral: "identity",
  };
  return colorCategories[task.color] ?? "learn";
};

const categoryForColor = (color: string): TaskCategory =>
  color === "violet"
    ? "build"
    : color === "cyan"
      ? "apply"
      : color === "emerald" || color === "coral"
        ? "identity"
        : "learn";

const minuteChoices = [15, 30, 45, 60, 75, 90];

export default function WeekPlan({
  tasks,
  hours,
  onToggle,
  onAdd,
  onRemove,
  onOpen,
  preview = false,
  full = false,
  streak = 0,
  activeWeek = false,
  onEdit,
  onReorder,
  onToggleStreak,
  onSuggestMore,
  onOpenReminders,
}: {
  tasks: Task[];
  hours: number;
  onToggle: (id: string) => void;
  onAdd: (task: Task) => void;
  onRemove: (id: string) => void;
  onOpen?: () => void;
  preview?: boolean;
  full?: boolean;
  streak?: number;
  activeWeek?: boolean;
  onEdit?: (task: Task) => void;
  onReorder?: (tasks: Task[]) => void;
  onToggleStreak?: () => void;
  onSuggestMore?: () => void;
  onOpenReminders?: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState(30);
  const [category, setCategory] = useState<TaskCategory>("learn");
  const [formError, setFormError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editMinutes, setEditMinutes] = useState(30);
  const [editCategory, setEditCategory] = useState<TaskCategory>("learn");
  const [editError, setEditError] = useState("");
  const [localOrder, setLocalOrder] = useState<string[]>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [showRebalance, setShowRebalance] = useState(false);
  const [rebalanceMessage, setRebalanceMessage] = useState("");

  const orderedTasks = onReorder
    ? tasks
    : [...tasks].sort((left, right) => {
        const leftIndex = localOrder.indexOf(left.id);
        const rightIndex = localOrder.indexOf(right.id);
        if (leftIndex < 0 && rightIndex < 0) return 0;
        if (leftIndex < 0) return 1;
        if (rightIndex < 0) return -1;
        return leftIndex - rightIndex;
      });
  const completed = tasks.filter((task) => task.done).length;
  const completedMinutes = tasks.reduce(
    (sum, task) => sum + (task.done ? task.minutes : 0),
    0,
  );
  const used = tasks.reduce((sum, task) => sum + task.minutes, 0);
  const availableMinutes = Math.max(0, Number.isFinite(hours) ? hours * 60 : 0);
  const remainingMinutes = Math.max(0, availableMinutes - used);
  const overBy = Math.max(0, used - availableMinutes);
  const plannedPercent = availableMinutes
    ? Math.min(100, (used / availableMinutes) * 100)
    : used > 0
      ? 100
      : 0;
  const unfinishedTasks = orderedTasks.filter((task) => !task.done);
  const remainingBudget = Math.max(0, availableMinutes - completedMinutes);
  const canFitRemaining =
    unfinishedTasks.length === 0 ||
    unfinishedTasks.length * 15 <= remainingBudget;
  const activeWeekCount = Math.max(
    Math.max(0, Math.floor(streak)),
    activeWeek ? 1 : 0,
  );
  const nextWeekFocus = unfinishedTasks[0]?.title;

  const beginEdit = (task: Task) => {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditMinutes(
      minuteChoices.reduce(
        (closest, option) =>
          Math.abs(option - task.minutes) < Math.abs(closest - task.minutes)
            ? option
            : closest,
        minuteChoices[0],
      ),
    );
    setEditCategory(getTaskCategory(task));
    setEditError("");
  };

  const saveTaskEdit = (
    task: Task,
    nextTitle: string,
    nextMinutes: number,
    nextCategory: TaskCategory,
  ) => {
    const trimmedTitle = nextTitle.trim();
    if (!trimmedTitle) {
      setEditError("Give this step a short name first.");
      return;
    }
    const otherPlannedMinutes = used - task.minutes;
    if (otherPlannedMinutes + nextMinutes > availableMinutes) {
      setEditError(
        `That would put your plan ${formatTime(otherPlannedMinutes + nextMinutes - availableMinutes)} over your weekly time. Try a shorter step or remove another one.`,
      );
      return;
    }
    const updated: Task = {
      ...task,
      title: trimmedTitle,
      minutes: nextMinutes,
      category: nextCategory,
      color: categoryColors[nextCategory] as Task["color"],
    };
    if (onEdit) {
      onEdit(updated);
    } else {
      onRemove(task.id);
      onAdd(updated);
    }
    setEditingId(null);
    setEditError("");
  };

  const reorder = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= orderedTasks.length || fromIndex === toIndex)
      return;
    const next = [...orderedTasks];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    if (onReorder) onReorder(next);
    else setLocalOrder(next.map((task) => task.id));
  };

  const saveRebalancedTasks = (
    updates: Array<{ task: Task; minutes: number }>,
  ) => {
    updates.forEach(({ task, minutes: nextMinutes }) => {
      if (nextMinutes === task.minutes) return;
      const updated = { ...task, minutes: nextMinutes };
      if (onEdit) {
        onEdit(updated);
      } else {
        onRemove(task.id);
        onAdd(updated);
      }
    });
  };

  const fitRemainingTasks = () => {
    if (!unfinishedTasks.length) {
      setRebalanceMessage(
        "You can take a pause—there are no unfinished steps to adjust.",
      );
      return;
    }
    if (unfinishedTasks.length * 15 > remainingBudget) {
      setRebalanceMessage(
        "There isn’t room for every remaining step, even at 15 minutes each. You can move or remove a step—no rush to do it all this week.",
      );
      return;
    }
    const currentTotal = unfinishedTasks.reduce(
      (sum, task) => sum + task.minutes,
      0,
    );
    if (currentTotal <= remainingBudget) {
      setRebalanceMessage(
        "Your remaining steps already fit your available time. You’re all set.",
      );
      return;
    }

    const proposed = unfinishedTasks.map((task) => ({
      task,
      minutes: Math.max(15, Math.min(90, Math.floor(task.minutes / 15) * 15)),
    }));
    let total = proposed.reduce((sum, item) => sum + item.minutes, 0);
    while (total > remainingBudget) {
      const longest = proposed
        .filter((item) => item.minutes > 15)
        .sort((left, right) => right.minutes - left.minutes)[0];
      if (!longest) break;
      longest.minutes -= 15;
      total -= 15;
    }
    if (total > remainingBudget) {
      setRebalanceMessage(
        "There isn’t enough room to fit every step at 15 minutes. Consider moving one to next week.",
      );
      return;
    }
    saveRebalancedTasks(proposed);
    setRebalanceMessage(
      "Your remaining steps now fit the time you have available.",
    );
  };

  const lightenRemainingTasks = () => {
    if (unfinishedTasks.length * 15 > remainingBudget) {
      setRebalanceMessage(
        "There isn’t room for every remaining step at 15 minutes. You could move one to another week.",
      );
      return;
    }
    saveRebalancedTasks(unfinishedTasks.map((task) => ({ task, minutes: 15 })));
    setRebalanceMessage(
      "Your remaining steps are now 15 minutes each. Adjust them whenever you like.",
    );
  };

  return (
    <section className={`panel week-panel ${full ? "full-week" : ""}`}>
      <div className="panel-heading">
        <div>
          <div className="eyebrow amber-text">
            <CalendarDays size={12} /> SMALL STEPS, REAL PROGRESS
          </div>
          <h2>Your week, made doable.</h2>
          <p>A little effort. A lot of forward.</p>
        </div>
        {full && (
          <div className="week-header-actions">
            {onSuggestMore && (
              <button
                className="secondary-button"
                onClick={onSuggestMore}
                type="button"
              >
                <Sparkles size={15} /> More career tasks
              </button>
            )}
            {onOpenReminders && (
              <button
                className="ghost-button"
                onClick={onOpenReminders}
                type="button"
              >
                <Bell size={15} /> Reminders ({unfinishedTasks.length})
              </button>
            )}
            <button
              className="primary-button"
              onClick={() => {
                setAdding(!adding);
                setFormError("");
              }}
              type="button"
            >
              <Plus size={15} /> Add a task
            </button>
          </div>
        )}
      </div>

      {(streak > 0 || activeWeek || onToggleStreak) && (
        <div
          className="week-streak"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 9,
            margin: full ? "16px 26px 0" : "12px 18px 0",
            padding: "9px 11px",
            border: "1px solid #C6A76B28",
            borderRadius: 7,
            background: "linear-gradient(90deg, #C6A76B10, transparent)",
          }}
        >
          <Flame size={17} color={PALETTE.coral} />
          <span style={{ flex: 1, fontSize: full ? 10 : 8, color: "#F5F1E8" }}>
            <strong style={{ color: "#C6A76B", fontWeight: 600 }}>
              {activeWeekCount}{" "}
              {activeWeekCount === 1 ? "active week" : "active weeks"} in a row
            </strong>
            <span style={{ display: "block", marginTop: 2, color: "#BBB8B2" }}>
              {activeWeek
                ? "This week is part of your streak."
                : "Your past progress still counts."}
            </span>
          </span>
          {onToggleStreak && (
            <button
              type="button"
              className="text-button"
              aria-pressed={activeWeek}
              onClick={onToggleStreak}
              style={{ fontSize: 9, whiteSpace: "nowrap" }}
            >
              {activeWeek ? "Update week" : "Mark this week active"}
            </button>
          )}
        </div>
      )}

      <div className="weekly-budget">
        <span className="budget-icon">
          <Clock3 size={18} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <strong>
            {formatTime(used)} of {formatTime(availableMinutes)} planned
          </strong>
          <small>
            {overBy > 0
              ? `${formatTime(overBy)} over your weekly limit`
              : `${formatTime(remainingMinutes)} available this week`}
          </small>
          <div
            role="progressbar"
            aria-label="Weekly time planned"
            aria-valuemin={0}
            aria-valuemax={availableMinutes || 0}
            aria-valuenow={Math.min(used, availableMinutes)}
            style={{
              height: 4,
              marginTop: 7,
              overflow: "hidden",
              borderRadius: 5,
              background: "#F5F1E812",
            }}
          >
            <i
              style={{
                display: "block",
                width: `${plannedPercent}%`,
                height: "100%",
                borderRadius: 5,
                background: PALETTE.amber,
                transition: "width 0.2s ease",
              }}
            />
          </div>
        </div>
        <span className="budget-pill">THIS WEEK</span>
      </div>

      {full && (
        <p
          style={{
            margin: "3px 26px 0",
            color: "#BBB8B2",
            fontSize: 9,
          }}
        >
          Your plan can be lighter or fuller—there’s no need to use every hour.
        </p>
      )}

      <div className="task-list">
        {orderedTasks.length === 0 && (
          <div className="empty-tasks">
            <Sparkles size={24} />
            <h3>A fresh week, a fresh start.</h3>
            <p>
              Add a skill from your map, or ask Nox for a small plan.
            </p>
          </div>
        )}
        {orderedTasks.map((task, index) => {
          const taskCategory = getTaskCategory(task);
          const isEditing = editingId === task.id;
          const CategoryIcon = {
            learn: BookOpen, build: Code2, apply: Briefcase, identity: UserRound,
          }[taskCategory];
          return (
            <div
              className={`task-item ${task.done ? "is-done" : ""}`}
              key={task.id}
              draggable={full}
              onDragStart={(event) => {
                if (!full) return;
                setDraggedId(task.id);
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", task.id);
              }}
              onDragOver={(event) => {
                if (full && draggedId) event.preventDefault();
              }}
              onDrop={(event) => {
                if (!full || !draggedId) return;
                event.preventDefault();
                const fromIndex = orderedTasks.findIndex(
                  (item) => item.id === draggedId,
                );
                reorder(fromIndex, index);
                setDraggedId(null);
              }}
              onDragEnd={() => setDraggedId(null)}
              style={draggedId === task.id ? { opacity: 0.55 } : undefined}
            >
              {full && (
                <span
                  aria-hidden="true"
                  title="Drag to reorder"
                  style={{ color: "#BBB8B2", display: "flex", marginTop: 3 }}
                >
                  <GripVertical size={14} />
                </span>
              )}
              <button
                aria-label={`${task.done ? "Uncheck" : "Complete"} ${task.title}`}
                aria-pressed={task.done}
                className="task-checkbox"
                onClick={() => {
                  onToggle(task.id);
                  if (!task.done) {
                    setShowRebalance(true);
                    setRebalanceMessage("");
                  }
                }}
                type="button"
              >
                {task.done && <Check size={13} />}
              </button>
              <div className="task-copy">
                <span className="task-day">
                  {
                    [
                      "YOUR FIRST STEP",
                      "BUILD A LITTLE",
                      "TRY IT OUT",
                      "KEEP THE MOMENTUM",
                    ][index % 4]
                  }
                </span>
                <strong>{task.title}</strong>
                {full && <p>{task.description}</p>}
                <span className="task-time">
                  <CategoryIcon
                    size={11}
                    aria-hidden="true"
                    style={{ color: PALETTE.lime }}
                  />
                  {task.done ? "Completed" : formatTime(task.minutes)}
                  {!task.done && (
                    <span
                      className="task-category"
                      style={{
                        color: PALETTE.lime,
                      }}
                    >
                      · {taskCategory[0].toUpperCase() + taskCategory.slice(1)}
                    </span>
                  )}
                </span>
                {full && isEditing && (
                  <form
                    className="add-task-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      saveTaskEdit(task, editTitle, editMinutes, editCategory);
                    }}
                  >
                    <label>
                      Step name
                      <input
                        autoFocus
                        required
                        maxLength={100}
                        value={editTitle}
                        onChange={(event) => setEditTitle(event.target.value)}
                      />
                    </label>
                    <label>
                      Time
                      <select
                        value={editMinutes}
                        onChange={(event) =>
                          setEditMinutes(Number(event.target.value))
                        }
                      >
                        {minuteChoices.map((value) => (
                          <option value={value} key={value}>
                            {formatTime(value)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Category
                      <select
                        value={editCategory}
                        onChange={(event) =>
                          setEditCategory(event.target.value as TaskCategory)
                        }
                      >
                        {(
                          [
                            "learn",
                            "build",
                            "apply",
                            "identity",
                          ] as TaskCategory[]
                        ).map((value) => (
                          <option value={value} key={value}>
                            {value[0].toUpperCase() + value.slice(1)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {editError && (
                      <p
                        role="alert"
                        style={{
                          gridColumn: "1 / -1",
                          color: "#C6A76B",
                          fontSize: 10,
                        }}
                      >
                        {editError}
                      </p>
                    )}
                    <button className="primary-button" type="submit">
                      Save changes <Check size={14} />
                    </button>
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setEditError("");
                      }}
                      style={{ justifySelf: "start" }}
                    >
                      Cancel
                    </button>
                  </form>
                )}
              </div>
              {full && (
                <div
                  className="week-task-actions"
                  style={{ display: "flex", alignItems: "center", gap: 3 }}
                >
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={`Move ${task.title} up`}
                    title="Move up"
                    disabled={index === 0}
                    onClick={() => reorder(index, index - 1)}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={`Move ${task.title} down`}
                    title="Move down"
                    disabled={index === orderedTasks.length - 1}
                    onClick={() => reorder(index, index + 1)}
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={`Edit ${task.title}`}
                    title="Edit task"
                    onClick={() =>
                      isEditing ? setEditingId(null) : beginEdit(task)
                    }
                  >
                    {isEditing ? <X size={14} /> : <Pencil size={14} />}
                  </button>
                  <button
                    className="icon-button remove-task"
                    aria-label={`Remove ${task.title}`}
                    title="Remove task"
                    type="button"
                    onClick={() => {
                      onRemove(task.id);
                      setShowRebalance(true);
                      setRebalanceMessage("");
                      if (editingId === task.id) setEditingId(null);
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {adding && full && (
        <form
          className="add-task-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!title.trim()) {
              setFormError("Give this step a short name first.");
              return;
            }
            if (used + minutes > availableMinutes) {
              setFormError(
                `That would put your plan ${formatTime(used + minutes - availableMinutes)} over your weekly time. Try a shorter step or leave a little more room.`,
              );
              return;
            }
            onAdd({
              id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              title: title.trim(),
              description:
                "Your own small step. Keep it focused and celebrate when you finish.",
              minutes,
              done: false,
              category,
              color: categoryColors[category] as Task["color"],
            });
            setTitle("");
            setMinutes(30);
            setCategory("learn");
            setFormError("");
            setAdding(false);
          }}
        >
          <label>
            A small, specific step
            <input
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={100}
              placeholder="e.g. Build my first HTML page"
            />
          </label>
          <label>
            Time to set aside
            <select
              value={minutes}
              onChange={(event) => setMinutes(Number(event.target.value))}
            >
              {minuteChoices.map((value) => (
                <option value={value} key={value}>
                  {formatTime(value)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Category
            <select
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as TaskCategory)
              }
            >
              {(["learn", "build", "apply", "identity"] as TaskCategory[]).map(
                (value) => (
                  <option value={value} key={value}>
                    {value[0].toUpperCase() + value.slice(1)}
                  </option>
                ),
              )}
            </select>
          </label>
          {formError && (
            <p
              role="alert"
              style={{ gridColumn: "1 / -1", color: "#C6A76B", fontSize: 10 }}
            >
              {formError}
            </p>
          )}
          {used + minutes > availableMinutes && (
            <p style={{ gridColumn: "1 / -1", color: "#BBB8B2", fontSize: 9 }}>
              There’s less than {formatTime(minutes)} left in this week’s plan.
              A new step needs at least 15 minutes.
            </p>
          )}
          <button className="primary-button" type="submit">
            Add to My Week <Plus size={15} />
          </button>
        </form>
      )}

      {full && showRebalance && (
        <section
          className="week-rebalance"
          aria-label="Gentle plan adjustment"
          style={{
            margin: "0 26px 18px",
            padding: 16,
            borderRadius: 9,
            border: "1px solid #C6A76B2E",
            background: "linear-gradient(120deg, #C6A76B0C, #0B0B0C)",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: 9 }}>
            <Sparkles size={17} color={PALETTE.violet} />
            <div style={{ flex: 1 }}>
              <strong
                style={{ display: "block", fontSize: 11, color: "#F5F1E8" }}
              >
                Want to adjust what’s left?
              </strong>
              <p style={{ marginTop: 4, color: "#BBB8B2", fontSize: 9 }}>
                You can leave your plan as it is, or make the remaining steps
                feel lighter. No pressure either way.
              </p>
            </div>
            <button
              type="button"
              className="icon-button"
              aria-label="Dismiss rebalance suggestion"
              onClick={() => {
                setShowRebalance(false);
                setRebalanceMessage("");
              }}
            >
              <X size={14} />
            </button>
          </div>
          <div
            style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}
          >
            <button
              type="button"
              className="secondary-button"
              onClick={fitRemainingTasks}
              disabled={!canFitRemaining}
              style={{ fontSize: 9, padding: "7px 9px" }}
            >
              Fit remaining steps to available time
            </button>
            <button
              type="button"
              className="text-button"
              onClick={lightenRemainingTasks}
              disabled={unfinishedTasks.length === 0 || !canFitRemaining}
              style={{ fontSize: 9, padding: "6px 4px" }}
            >
              Make each remaining step 15 min
            </button>
          </div>
          {rebalanceMessage && (
            <p
              role="status"
              style={{ marginTop: 9, color: "#F5F1E8", fontSize: 9 }}
            >
              {rebalanceMessage}
            </p>
          )}
          {!canFitRemaining && (
            <p style={{ marginTop: 9, color: "#BBB8B2", fontSize: 9 }}>
              The remaining time is shorter than 15 minutes per step. You can
              move or remove a step instead.
            </p>
          )}
        </section>
      )}

      <div className="week-progress">
        <div>
          <span>
            {completed} of {tasks.length} steps complete
          </span>
          <strong>
            {tasks.length ? Math.round((completed / tasks.length) * 100) : 0}%
          </strong>
        </div>
        <div className="progress-track">
          <i
            style={{
              width: `${tasks.length ? (completed / tasks.length) * 100 : 0}%`,
            }}
          />
        </div>
      </div>

      {onOpen && (
        <button className="week-link" onClick={onOpen} type="button">
          {preview ? "Make this plan yours" : "See my weekly plan"}
          <ArrowRight size={15} />
        </button>
      )}

      {full && (
        <>
          <div className="week-encouragement">
            <span className="option-icon emerald">
              <Sparkles size={22} />
            </span>
            <div>
              <strong>
                Weekly wrap-up · {completed} {completed === 1 ? "win" : "wins"}
              </strong>
              <p>
                {completed
                  ? "You made time for steps that matter. Take a moment to notice that progress."
                  : "Every week can start small. Choose a step that feels manageable when you’re ready."}
              </p>
            </div>
          </div>
          <div
            className="week-next-focus"
            style={{
              margin: "-12px 26px 24px",
              padding: "12px 16px",
              borderRadius: 8,
              background: "#C6A76B09",
              border: "1px solid #C6A76B20",
            }}
          >
            <span
              style={{
                color: "#BBB8B2",
                fontSize: 8,
                letterSpacing: 0.8,
                fontWeight: 700,
              }}
            >
              A GENTLE FOCUS FOR NEXT WEEK
            </span>
            <strong
              style={{
                display: "block",
                marginTop: 5,
                color: "#F5F1E8",
                fontSize: 11,
                fontWeight: 500,
              }}
            >
              {nextWeekFocus || "Rest, reflect, and choose a fresh small step."}
            </strong>
          </div>
        </>
      )}
    </section>
  );
}
