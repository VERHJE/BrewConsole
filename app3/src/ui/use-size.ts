import type { RefObject } from 'preact';
import { useLayoutEffect, useState } from 'preact/hooks';

/** Breedte en hoogte van een element in beeldpunten, voor een tekening die precies past. [0, 0] tot hij gemeten is. */
export function useSize(box: RefObject<HTMLElement>): readonly [w: number, h: number] {
  const [size, setSize] = useState<readonly [number, number]>([0, 0]);
  useLayoutEffect(() => {
    const el = box.current!;
    const read = (): void => setSize(old => (old[0] === el.clientWidth && old[1] === el.clientHeight ? old : [el.clientWidth, el.clientHeight]));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return size;
}
