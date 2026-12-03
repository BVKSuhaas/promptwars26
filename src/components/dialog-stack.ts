/** Only the visually topmost visible dialog may handle global focus/keyboard events. */
export function isTopDialog(el: HTMLElement | null): boolean {
  if (!el?.isConnected) return false;
  const dialogs = Array.from(document.querySelectorAll<HTMLElement>(
    '[role="dialog"], [role="alertdialog"], dialog[open]',
  )).filter((dialog) => dialog.getClientRects().length > 0 &&
    !dialog.closest('[hidden], [inert], [aria-hidden="true"]') &&
    getComputedStyle(dialog).visibility !== "hidden");
  // Compare stacking contexts from the document outward, not just the dialog's
  // own z-index: immersive screens and backdrops own their dialog's layer.
  const layers = (dialog: HTMLElement) => {
    const result: number[] = [];
    for (let node: HTMLElement | null = dialog; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      const z = Number.parseInt(style.zIndex, 10);
      if (Number.isFinite(z)) result.unshift(z);
      else if (style.position === "fixed" || style.position === "sticky" ||
        (style.transform && style.transform !== "none") ||
        (style.opacity && Number(style.opacity) < 1) || style.isolation === "isolate") {
        result.unshift(0);
      }
    }
    return result;
  };
  let top: HTMLElement | undefined;
  let topLayers: number[] = [];
  for (const dialog of dialogs) {
    const candidate = layers(dialog);
    let order = 0;
    for (let index = 0; index < Math.max(candidate.length, topLayers.length); index++) {
      order = (candidate[index] ?? 0) - (topLayers[index] ?? 0);
      if (order) break;
    }
    // Later DOM order wins equal layers, including a nested dialog.
    if (!top || order >= 0) { top = dialog; topLayers = candidate; }
  }
  return top === el;
}

let scrollLocks = 0;
let previousOverflow = "";
let lockedBody: HTMLElement | null = null;

/** Hold body scrolling until every dialog has released its lock. */
export function lockDialogScroll(): () => void {
  if (typeof document === "undefined") return () => undefined;
  if (scrollLocks === 0) {
    lockedBody = document.body;
    previousOverflow = lockedBody.style.overflow;
    lockedBody.style.overflow = "hidden";
  }
  scrollLocks++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    scrollLocks--;
    if (scrollLocks === 0) {
      if (lockedBody) lockedBody.style.overflow = previousOverflow;
      lockedBody = null;
    }
  };
}
