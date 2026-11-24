import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import UnoCard from './UnoCard';
import { useWidth } from '../../hooks/useMedia';

/** Qo'ldagi kartalar: markazga nisbatan yoy (fan) shaklida. Karta soni o'zgarsa o'lcham va joylashuv avtomatik moslashadi. */
export default function Hand({ cards, isMobile, large, playable, hiddenIds, selectedId, shakeId, drawnId, onPick, onDim }) {
  const ref = useRef(null);
  const W = useWidth(ref) || 320;
  const [hover, setHover] = useState(null);
  const n = cards.length;

  const base = isMobile ? 62 : large ? 100 : 84;
  const cw = Math.round(Math.max(isMobile ? 48 : 64, base - Math.max(0, n - 9) * (isMobile ? 1.4 : 1.8)));
  const fan = Math.min(isMobile ? 30 : 38, n * 4.5);
  // Aylantirilgan chetki kartaning "bounding box" i ham ekranga sig'ishi uchun qo'shimcha chekka
  const edge = (cw * 1.5 / 2) * Math.sin(((fan / 2) * Math.PI) / 180) + (isMobile ? 8 : 20);
  const span = Math.max(0, W - cw - 2 * edge);
  const step = n > 1 ? Math.min(cw * (isMobile ? 0.66 : 0.74), span / (n - 1)) : 0;
  const lift = Math.min(isMobile ? 16 : 26, 7 + n * 1.5);
  const H = cw * 1.5 + 46 + lift;

  return (
    <div ref={ref} className="relative w-full select-none" style={{ height: H }} role="list" aria-label="Sizning kartalaringiz">
      <AnimatePresence initial>
        {cards.map((c, i) => {
          if (hiddenIds?.has(c.id)) return null;
          const t = n > 1 ? (i - (n - 1) / 2) / ((n - 1) / 2) : 0;
          const x = (i - (n - 1) / 2) * step;
          const y = t * t * lift;
          const rot = t * (fan / 2);
          const ok = playable(c);
          const sel = selectedId === c.id;
          const shaking = shakeId === c.id;
          const raised = sel || c.id === drawnId;
          return (
            <motion.div key={c.id} role="listitem" className="absolute left-1/2" style={{ bottom: lift + 6, width: cw, marginLeft: -cw / 2, zIndex: hover === c.id ? 200 : sel ? 150 : i, transformOrigin: '50% 60%' }}
              initial={{ y: -320, x: 0, opacity: 0, scale: 0.5, rotate: 0 }}
              animate={{ x: shaking ? [x, x - 9, x + 9, x - 6, x + 6, x] : x, y: raised ? y - 30 : y, rotate: rot, opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.12 } }}
              whileHover={{ y: y - 26, scale: 1.1, rotate: rot * 0.4 }}
              onHoverStart={() => setHover(c.id)} onHoverEnd={() => setHover((h) => (h === c.id ? null : h))}
              transition={{ type: 'spring', stiffness: 380, damping: 30, delay: Math.min(i * 0.025, 0.25) }}>
              <UnoCard card={c} w={cw} playable={ok} dim={onDim && !ok} onClick={(e) => onPick(c, e.currentTarget.getBoundingClientRect())}
                className={`${sel || c.id === drawnId ? 'ring-4 ring-yellow-300' : ''} ${hover === c.id ? '!shadow-2xl' : ''}`} />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
