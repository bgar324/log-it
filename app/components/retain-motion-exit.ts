"use client";

import { useLayoutEffect, type RefObject } from "react";

/** Keep only the outgoing pixels when React must remove the interactive owner now. */
export function retainMotionExit(element: HTMLElement | null, kind: "row" | "popover" | "dialog" | "sheet" | "overlay") {
  if (!element?.isConnected || typeof element.animate !== "function" || typeof window.matchMedia !== "function") return;
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (preference.matches) return;
  const rect = element.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const computed = getComputedStyle(element);
  if (computed.visibility !== "visible" || Number(computed.opacity) === 0) return;
  const copy = element.cloneNode(true);
  if (!(copy instanceof HTMLElement)) return;
  copy.inert = true;
  if (kind === "overlay") copy.replaceChildren();
  copy.removeAttribute("role");
  for (const node of copy.querySelectorAll("[role]")) node.removeAttribute("role");
  copy.setAttribute("aria-hidden", "true");
  copy.setAttribute("data-motion-exit", kind);
  copy.removeAttribute("data-state");
  copy.removeAttribute("id");
  for (const node of copy.querySelectorAll("[id], [autofocus], [name]")) {
    node.removeAttribute("id");
    node.removeAttribute("autofocus");
    node.removeAttribute("name");
  }
  for (const input of copy.querySelectorAll<HTMLInputElement>('input[type="password"]')) {
    input.value = "";
    input.removeAttribute("value");
  }
  for (const property of computed) {
    if (property.startsWith("--")) copy.style.setProperty(property, computed.getPropertyValue(property));
  }
  Object.assign(copy.style, {
    position: "fixed", inset: "auto", top: `${rect.top}px`, left: `${rect.left}px`,
    width: `${rect.width}px`, height: `${rect.height}px`, maxWidth: "none", maxHeight: "none",
    margin: "0", boxSizing: "border-box", zIndex: kind === "row" ? "89" : kind === "overlay" ? "1000" : "1001",
    transform: "none", translate: "none", animation: "none", transition: "none", pointerEvents: "none",
    color: computed.color, font: computed.font,
  });
  document.body.append(copy);
  copy.scrollTop = element.scrollTop;
  const transform = kind === "row" ? "translateY(8px)" : kind === "sheet" ? "translateY(100%)" : kind === "overlay" ? "none" : kind === "popover" ? "scale(.99)" : "scale(.96)";
  const animation = copy.animate([{ opacity: computed.opacity, transform: "none" }, { opacity: kind === "sheet" ? computed.opacity : 0, transform }], {
    duration: kind === "sheet" || kind === "row" ? 250 : 150,
    easing: computed.getPropertyValue("--ui-motion-ease").trim() || "ease-out", fill: "both",
  });
  const cancelForPreference = () => { if (preference.matches) animation.cancel(); };
  preference.addEventListener("change", cancelForPreference);
  void animation.finished.catch(() => {}).finally(() => {
    preference.removeEventListener("change", cancelForPreference);
    copy.remove();
  });
}

export function useExitOnOwnerRemoval(content: RefObject<HTMLElement | null>, kind: "dialog" | "popover") {
  useLayoutEffect(() => () => {
    const node = content.current;
    if (!node?.isConnected) return;
    const sheet = kind === "dialog" && (node.classList.contains("split-editor-sheet")
      || (node.matches(".history-month-sheet, .account-credential-sheet") && window.innerWidth < 900));
    if (kind === "dialog") retainMotionExit(node.parentElement, "overlay");
    retainMotionExit(node, sheet ? "sheet" : kind);
  }, [content, kind]);
}
