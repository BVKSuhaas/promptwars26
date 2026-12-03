import { useEffect, useRef, useState, type RefObject } from "react";
import { isTopDialog, lockDialogScroll } from "./dialog-stack";

/** Keep an outgoing drawer mounted for its CSS exit transition. */
export function usePresence(open: boolean, duration = 260) {
  const [present, setPresent] = useState(open);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (open) {
      setPresent(true);
      frame = requestAnimationFrame(() => setVisible(true));
    } else {
      setVisible(false);
      timer = setTimeout(() => setPresent(false), duration);
    }
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
  }, [open, duration]);
  return { present: open || present, visible: open && visible };
}

/** Trap focus while open, without stealing focus from a newly opened screen/modal. */
export function useDialogFocus(ref: RefObject<HTMLElement | null>, open: boolean, onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const dialog = ref.current;
    const unlockScroll = lockDialogScroll();
    const controls = () => Array.from(ref.current?.querySelectorAll<HTMLElement>(
      "button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex='0']",
    ) || []).filter((item) => item.getClientRects().length > 0 && !item.closest("[inert]"));
    if (isTopDialog(dialog)) (controls()[0] ?? dialog)?.focus({ preventScroll: true });
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !isTopDialog(ref.current)) return;
      if (event.key === "Escape") { event.preventDefault(); close.current(); }
      if (event.key !== "Tab") return;
      const items = controls();
      const first = items[0], last = items.at(-1);
      if (event.shiftKey && (document.activeElement === first || !ref.current?.contains(document.activeElement))) {
        event.preventDefault(); last?.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !ref.current?.contains(document.activeElement))) {
        event.preventDefault(); first?.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      unlockScroll();
      if (document.activeElement === document.body || dialog?.contains(document.activeElement)) {
        const parentDialog = before?.closest<HTMLElement>('[role="dialog"], [role="alertdialog"], dialog[open]') ?? null;
        const canRestore = parentDialog ? isTopDialog(parentDialog) : !Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"], dialog[open]')).some(isTopDialog);
        if (before?.isConnected && canRestore) before.focus({ preventScroll: true });
      }
    };
  }, [open, ref]);
}
