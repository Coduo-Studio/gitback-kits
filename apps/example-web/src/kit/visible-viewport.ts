import { useSyncExternalStore, type CSSProperties } from "react";

const LARGEST_UNZOOMED_SCALE = 1.01;

function subscribe(onChange: () => void) {
  const viewport = window.visualViewport;
  viewport?.addEventListener("resize", onChange);
  viewport?.addEventListener("scroll", onChange);
  return () => {
    viewport?.removeEventListener("resize", onChange);
    viewport?.removeEventListener("scroll", onChange);
  };
}

const unzoomedViewport = () => {
  const viewport = window.visualViewport;
  return viewport && viewport.scale <= LARGEST_UNZOOMED_SCALE ? viewport : null;
};
const visibleHeight = () => unzoomedViewport()?.height ?? null;
const visibleTop = () => unzoomedViewport()?.offsetTop ?? null;
const unknownOnServer = () => null;

export const FIT_ABOVE_KEYBOARD =
  "top-[calc(var(--visible-top,0px)+var(--visible-height,100dvh)/2)] max-h-[calc(var(--visible-height,100dvh)-1.5rem)]";

export function useAboveKeyboardStyle(): CSSProperties {
  const height = useSyncExternalStore(subscribe, visibleHeight, unknownOnServer);
  const top = useSyncExternalStore(subscribe, visibleTop, unknownOnServer);
  if (height === null || top === null) return {};
  return { "--visible-height": `${height}px`, "--visible-top": `${top}px` } as CSSProperties;
}
