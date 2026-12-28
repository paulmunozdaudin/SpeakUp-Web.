/**
 * The way from the end of the first questions (purple) to the prices: the
 * purple covers everything, the prices get ready behind it and it fades
 * away. It lives outside of React because it goes from one page to the
 * other.
 */

const CLOSE_MS = 280;
const OPEN_MS = 750;
/** Whatever happens behind, it never stays longer than this. */
const LONGEST_MS = 3500;

let curtain: HTMLElement | null = null;
let giveUp: number | undefined;

/** Covers the screen; resolves once nothing behind can be seen. */
export function closeCurtain(look: string): Promise<void> {
  curtain?.remove();
  window.clearTimeout(giveUp);
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.className = `fixed inset-0 ${look}`;
  layer.style.zIndex = "80";
  layer.style.opacity = "0";
  layer.style.transition = `opacity ${CLOSE_MS}ms ease-out`;
  document.body.append(layer);
  curtain = layer;
  void layer.offsetWidth; // So that it starts from transparent.
  layer.style.opacity = "1";
  giveUp = window.setTimeout(openCurtain, LONGEST_MS);
  return new Promise((resolve) => window.setTimeout(resolve, CLOSE_MS));
}

/** Uncovers it, slowly; resolves once it is gone. Nothing to do if it isn't
 *  there. */
export function openCurtain(): Promise<void> {
  const layer = curtain;
  if (!layer) return Promise.resolve();
  curtain = null;
  window.clearTimeout(giveUp);
  layer.style.pointerEvents = "none";
  layer.style.transition = `opacity ${OPEN_MS}ms cubic-bezier(0.4, 0, 0.2, 1)`;
  layer.style.opacity = "0";
  window.setTimeout(() => layer.remove(), OPEN_MS + 100);
  return new Promise((resolve) => window.setTimeout(resolve, OPEN_MS));
}
