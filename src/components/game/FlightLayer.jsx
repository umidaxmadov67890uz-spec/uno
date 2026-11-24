import { motion } from 'framer-motion';
import UnoCard from './UnoCard';

/**
 * Uchib o'tuvchi kartalar (faqat vizual): o'yin holati (Firestore) animatsiyaga bog'liq emas.
 * Har bir uchish: from -> to (ekran koordinatalari), yengil rotate/scale bilan.
 */
export default function FlightLayer({ flights, onDone }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-[55] overflow-hidden" aria-hidden>
      {flights.map((f) => {
        const h = f.w * 1.5;
        return (
          <motion.div key={f.id} className="absolute left-0 top-0 will-change-transform"
            initial={{ x: f.from.x - f.w / 2, y: f.from.y - h / 2, scale: f.fromScale ?? 0.7, rotate: f.rotFrom ?? -12, opacity: 0.4 }}
            animate={{ x: f.to.x - f.w / 2, y: f.to.y - h / 2, scale: 1, rotate: f.rotTo ?? 0, opacity: 1 }}
            transition={{ duration: f.duration ?? 0.52, delay: f.delay ?? 0, ease: [0.22, 0.9, 0.3, 1] }}
            onAnimationComplete={() => onDone(f.id)}>
            <UnoCard card={f.card} back={!f.card} w={f.w} className="!shadow-2xl" />
          </motion.div>
        );
      })}
    </div>
  );
}
