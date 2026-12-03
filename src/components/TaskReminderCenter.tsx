import {useDialogFocus} from "./usePresence";
import {useExit} from "./SetupFrame";
import {
  Bell,
  BellRing,
  Check,
  Clock,
  ListChecks,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Task } from "../../shared/types";

export interface TaskReminderCenterProps {
  open: boolean;
  onClose: () => void;
  tasks: Task[];
  remindersEnabled: boolean;
  reminderIntervalMin: number;
  careerTitle?: string;
  activePopupTask: Task | null;
  onDismissPopup: () => void;
  onToggleTask: (id: string) => void;
  onGoToTasks: () => void;
  onUpdateReminderSettings: (enabled: boolean, intervalMin: number) => void;
  onTriggerNow: () => void;
}

export function TaskReminderCenter({
  open,
  onClose,
  tasks,
  remindersEnabled,
  reminderIntervalMin,
  careerTitle,
  activePopupTask,
  onDismissPopup,
  onToggleTask,
  onGoToTasks,
  onUpdateReminderSettings,
  onTriggerNow,
}: TaskReminderCenterProps) {
  const {leaving,close}=useExit(onClose);
  const dialog=useRef<HTMLDivElement>(null); useDialogFocus(dialog,open,close);
  const pending = tasks.filter((t) => !t.done);
  const [permission, setPermission] = useState<string>(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    return window.Notification.permission;
  });

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setPermission(window.Notification.permission);
    }
  }, [open]);

  async function requestBrowserNotifications() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      setPermission(result);
      if (result === "granted") {
        onUpdateReminderSettings(true, reminderIntervalMin);
        if (pending[0]) {
          new window.Notification("CareerOS Task Reminder", {
            body: `You have ${pending.length} unfinished task${pending.length > 1 ? "s" : ""}. Up next: ${pending[0].title} (${pending[0].minutes} min).`,
          });
        }
      }
    } catch {
      setPermission("denied");
    }
  }

  return (
    <>
      {activePopupTask && pending.length > 0 && (
        <aside
          className="task-reminder-toast"
          role="status"
          aria-live="polite"
          aria-label="Incomplete task reminder"
        >
          <div className="task-reminder-toast-head">
            <span className="task-reminder-badge">
              <BellRing size={15} /> Task Reminder · {pending.length} unfinished
            </span>
            <button
              type="button"
              className="icon-button task-reminder-close"
              onClick={onDismissPopup}
              aria-label="Snooze reminder"
            >
              <X size={15} />
            </button>
          </div>
          <h4>{activePopupTask.title}</h4>
          <p>
            {activePopupTask.minutes} min ·{" "}
            {careerTitle ? `For ${careerTitle}` : "Your next small step"}
          </p>
          <div className="task-reminder-actions">
            <button
              type="button"
              className="primary-button task-reminder-done"
              onClick={() => {
                onToggleTask(activePopupTask.id);
                onDismissPopup();
              }}
            >
              <Check size={15} /> Mark Done
            </button>
            <button
              type="button"
              className="ghost-button"
              onClick={() => {
                onDismissPopup();
                onGoToTasks();
              }}
            >
              <ListChecks size={15} /> My Tasks
            </button>
            <button
              type="button"
              className="text-button"
              onClick={onDismissPopup}
            >
              Snooze
            </button>
          </div>
        </aside>
      )}

      {open && (
        <div
          className="modal-backdrop" data-leaving={leaving || undefined}
          onClick={close}
          role="presentation"
        >
          <div
            ref={dialog} className="reminder-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reminder-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <p className="eyebrow" style={{ color: "#C6A76B" }}>
                  TASK REMINDER NOTIFICATIONS
                </p>
                <h2 id="reminder-modal-title">
                  {pending.length > 0
                    ? `${pending.length} task${pending.length > 1 ? "s" : ""} waiting for you`
                    : "All tasks completed!"}
                </h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={close}
                aria-label="Close reminder settings"
              >
                <X size={18} />
              </button>
            </div>

            <div className="reminder-settings-card">
              <div className="reminder-setting-row">
                <div>
                  <strong>Automatic incomplete-task reminders</strong>
                  <p>
                    CareerOS gently reminds you while tasks remain unchecked so
                    nothing slips through the cracks.
                  </p>
                </div>
                <button
                  type="button"
                  className={remindersEnabled ? "primary-button" : "ghost-button"}
                  onClick={() =>
                    onUpdateReminderSettings(
                      !remindersEnabled,
                      reminderIntervalMin,
                    )
                  }
                >
                  <Bell size={15} /> {remindersEnabled ? "On" : "Paused"}
                </button>
              </div>

              <div className="reminder-frequency-row">
                <span className="reminder-label">
                  <Clock size={15} /> Remind every:
                </span>
                <div className="reminder-chips">
                  {[
                    { min: 1, label: "1 min (Demo)" },
                    { min: 15, label: "15 min" },
                    { min: 30, label: "30 min" },
                    { min: 60, label: "1 hour" },
                  ].map((opt) => (
                    <button
                      key={opt.min}
                      type="button"
                      className={`chip${
                        reminderIntervalMin === opt.min ? " is-active" : ""
                      }`}
                      onClick={() => onUpdateReminderSettings(true, opt.min)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="reminder-browser-row">
                <div>
                  <strong>Browser desktop alerts</strong>
                  <p>
                    {permission === "granted"
                      ? "Enabled — you will also receive browser pop-up alerts."
                      : permission === "denied"
                        ? "Blocked by browser settings — in-app notifications are active instead."
                        : permission === "unsupported"
                          ? "Browser desktop alerts unavailable here — in-app notifications are active."
                          : "Allow optional desktop notifications even when you switch tabs."}
                  </p>
                </div>
                <div className="reminder-browser-actions">
                  {permission !== "granted" && permission !== "unsupported" && (
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={requestBrowserNotifications}
                    >
                      <BellRing size={15} /> Allow Browser Alerts
                    </button>
                  )}
                  <button
                    type="button"
                    className="primary-button"
                    disabled={pending.length === 0}
                    onClick={() => {
                      onTriggerNow();
                      close();
                    }}
                  >
                    <Sparkles size={15} /> Send Reminder Now
                  </button>
                </div>
              </div>
            </div>

            <div className="reminder-task-list">
              <h3>Unfinished tasks ({pending.length})</h3>
              {pending.length === 0 ? (
                <p className="reminder-empty">
                  Amazing work — every task on your list is checked off!
                </p>
              ) : (
                pending.map((item) => (
                  <div key={item.id} className="reminder-task-row">
                    <div>
                      <strong>{item.title}</strong>
                      <p>
                        {item.minutes} min · {item.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => onToggleTask(item.id)}
                    >
                      <Check size={15} /> Done
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="reminder-modal-foot">
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  close();
                  onGoToTasks();
                }}
              >
                <ListChecks size={16} /> Open My Tasks
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
