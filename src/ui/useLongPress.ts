import { useCallback, useEffect, useRef } from 'react';
import type { PointerEvent, MouseEvent } from 'react';

const DELAY_MS = 500;
const SLOP_PX = 8;

/**
 * Touch/pen long-press. Mouse is ignored (desktop keeps right-click via onContextMenu).
 * Fires `onLongPress(x, y)` after ~500ms if the finger stays within a few px; moving further, lifting,
 * or a browser-claimed scroll (pointercancel) cancels it. After it fires, the click that follows the
 * release is swallowed (via onClickCapture) so the row does not also toggle playback.
 * Spread the returned props onto the pressable element.
 */
export function useLongPress(onLongPress: (x: number, y: number) => void) {
  const timer = useRef<number>(0);
  const start = useRef({ x: 0, y: 0 });
  const fired = useRef(false);
  const cb = useRef(onLongPress);
  cb.current = onLongPress;

  const clear = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = 0;
  }, []);
  useEffect(() => clear, [clear]);

  const onPointerDown = useCallback(
    (e: PointerEvent) => {
      fired.current = false;
      clear();
      if (e.pointerType === 'mouse' || !e.isPrimary) return;
      const { clientX: x, clientY: y } = e;
      start.current = { x, y };
      timer.current = window.setTimeout(() => {
        timer.current = 0;
        fired.current = true;
        cb.current(x, y);
      }, DELAY_MS);
    },
    [clear],
  );
  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      if (!timer.current) return;
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > SLOP_PX) clear();
    },
    [clear],
  );
  const onClickCapture = useCallback((e: MouseEvent) => {
    if (!fired.current) return;
    fired.current = false;
    e.stopPropagation();
    e.preventDefault();
  }, []);

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: clear,
    onPointerCancel: clear,
    onPointerLeave: clear,
    onClickCapture,
  };
}
