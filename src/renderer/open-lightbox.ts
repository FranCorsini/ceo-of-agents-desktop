// The enlarged pictures over the window, newest last: what Cmd+W leaves before it reaches anything behind them.
import { useEffect, useRef } from 'react';

type Leave = { current: () => void };

const open: Leave[] = [];
/** A layer that covers the window, open or still fading out. */
const LAYER = '.ds-result-full-view, .ds-lightbox';

/** While `isOpen`, registers how to leave this picture; the latest callback is the one called. */
export function useOpenLightbox(isOpen: boolean, leave: () => void): void {
  const latest = useRef(leave);
  latest.current = leave;
  useEffect(() => {
    if (!isOpen) return;
    open.push(latest);
    return () => void open.splice(open.indexOf(latest), 1);
  }, [isOpen]);
}

/** Leaves the newest open picture; false when there is none. */
export function leaveOpenLightbox(): boolean {
  const top = open.at(-1);
  top?.current();
  return !!top;
}

export const layerInDocument = (): boolean => !!document.querySelector(LAYER);
