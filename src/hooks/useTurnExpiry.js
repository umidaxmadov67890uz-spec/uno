import { useEffect } from 'react';
import { expireTurn } from '../services/game/api';
import { serverNow } from '../services/game/serverClock';

/**
 * Serverda doimiy ishlaydigan taymer yo'q (backend serverless), shuning uchun navbat muddati tugaganda
 * o'yinchilarning mijozlari serverdan avtomatik harakatni so'raydi.
 *  - Muddat SERVER soati bo'yicha tekshiriladi: erta yuborilsa hech narsa o'zgarmaydi ({ fired: false }) va qayta uriniladi.
 *  - Bir necha mijoz bir vaqtda yuborsa ham harakat faqat bir marta bajariladi (server tranzaksiyasi).
 *  - Hech bir o'yinchi sahifada bo'lmasa, o'yin keyingi kirishgacha kutib turadi (xona va holat saqlanadi).
 */
export function useTurnExpiry({ gameId, deadline, active }) {
  useEffect(() => {
    if (!active || !deadline) return undefined;
    let cancelled = false;
    let timer = null;
    let tries = 0;

    const fire = async () => {
      if (cancelled) return;
      let fired = false;
      try {
        ({ fired } = await expireTurn({ gameId }));
      } catch {
        /* tarmoq xatosi: quyida qayta uriniladi */
      }
      if (cancelled || fired) return;
      tries += 1;
      if (tries < 6) timer = setTimeout(fire, 1500 + Math.random() * 1000);
    };

    // Hamma mijoz aynan bir millisekundda yubormasligi uchun kichik tasodifiy kechikish
    timer = setTimeout(fire, Math.max(0, deadline - serverNow()) + 300 + Math.random() * 900);

    // Fon (yashirin) varaqda taymerlar sekinlashadi: sahifa qaytib ko'ringanda darhol tekshiramiz
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !cancelled && serverNow() >= deadline) {
        clearTimeout(timer);
        fire();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [gameId, deadline, active]);
}
