import { useEffect, useState } from 'react';
import { serverNow } from '../services/game/serverClock';

/** Qolgan millisekund (server soati bo'yicha) yoki null. */
export function useCountdown(deadline) {
  const calc = () => (deadline ? Math.max(0, deadline - serverNow()) : null);
  const [left, setLeft] = useState(calc);
  useEffect(() => {
    if (!deadline) { setLeft(null); return undefined; }
    setLeft(calc());
    const t = setInterval(() => setLeft(calc()), 200);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline]);
  return left;
}
