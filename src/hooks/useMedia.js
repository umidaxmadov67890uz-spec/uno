import { useEffect, useState } from 'react';

export function useMedia(query) {
  const get = () => (typeof matchMedia !== 'undefined' ? matchMedia(query).matches : false);
  const [m, setM] = useState(get);
  useEffect(() => {
    const mq = matchMedia(query);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return m;
}
export const useIsMobile = () => useMedia('(max-width: 640px)');
export const useIsCoarse = () => useMedia('(pointer: coarse)');

/** Element kengligini kuzatadi (kartalar yoyi uchun). */
export function useWidth(ref) {
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}
