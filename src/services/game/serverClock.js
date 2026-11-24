// Server soatiga moslashtirish: taymer brauzer (kompyuter) soatiga ishonmaydi.
// "time" buyrug'i server vaqtini qaytaradi; ofset eng kichik RTT li o'lchovdan olinadi.
import { fetchServerTime } from './api';

let offset = 0;
let bestRtt = Infinity;
let syncedAt = 0;

export const serverNow = () => Date.now() + offset;
export const isClockSynced = () => bestRtt < Infinity;

/** O'yin hujjati (serverTime maydoni) dan vaqtinchalik (taxminiy) ofset — to'liq sinxron bo'lguncha. */
export function hintFromSnapshot(serverTime) {
  if (!isClockSynced() && Number.isFinite(serverTime)) offset = serverTime - Date.now();
}

export async function syncClock(samples = 2) {
  for (let i = 0; i < samples; i++) {
    const t0 = performance.now();
    const r = await fetchServerTime();
    const rtt = performance.now() - t0;
    if (!Number.isFinite(r?.now) || rtt > 8000) continue;
    if (rtt <= bestRtt * 1.5 || Date.now() - syncedAt > 120000) {
      offset = r.now + rtt / 2 - Date.now();
      bestRtt = Math.min(bestRtt, rtt);
      syncedAt = Date.now();
    }
  }
  return offset;
}
