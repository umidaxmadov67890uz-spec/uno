import { useEffect } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { Gamepad2, Trophy, Frown, Target, Star } from 'lucide-react';

export const winRate = (p) => (p?.gamesPlayed ? Math.round((p.gamesWon / p.gamesPlayed) * 100) : 0);

export function CountUp({ value, suffix = '' }) {
  const mv = useMotionValue(0);
  const txt = useTransform(mv, (v) => `${Math.round(v)}${suffix}`);
  useEffect(() => { const c = animate(mv, value, { duration: 0.9, ease: 'easeOut' }); return c.stop; }, [value, mv]);
  return <motion.span>{txt}</motion.span>;
}

export function StatCard({ icon: Icon, label, value, suffix, tone, sub, progress }) {
  return (
    <div className="panel lift relative h-full overflow-hidden p-3.5 sm:p-4">
      <div className="mb-2.5 flex items-center justify-between">
        <span className="grid h-9 w-9 place-items-center rounded-xl text-white shadow-md" style={{ background: tone }}><Icon className="h-[1.1rem] w-[1.1rem]" /></span>
        {sub && <span className="chip">{sub}</span>}
      </div>
      <p className="font-display text-[1.7rem] font-extrabold leading-none sm:text-3xl"><CountUp value={value} suffix={suffix} /></p>
      <p className="mt-1 text-xs font-semibold text-muted">{label}</p>
      {progress != null && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--surface-2)]">
          <motion.div className="h-full rounded-full" style={{ background: tone }} initial={{ width: 0 }} animate={{ width: `${Math.min(100, progress)}%` }} transition={{ duration: 0.9, ease: 'easeOut' }} />
        </div>
      )}
    </div>
  );
}

/** Dashboard uchun 5 ta statistik karta — faqat profildagi haqiqiy ma'lumotlar. */
export function StatGrid({ profile, onOpen }) {
  const played = profile?.gamesPlayed ?? 0, won = profile?.gamesWon ?? 0, lost = profile?.gamesLost ?? 0;
  const Wrap = onOpen ? 'button' : 'div';
  return (
    <Wrap onClick={onOpen} type={onOpen ? 'button' : undefined} className="block w-full text-left" aria-label={onOpen ? 'Statistikani ochish' : undefined}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard icon={Gamepad2} label="Jami o'yinlar" value={played} tone="linear-gradient(135deg,#60a5fa,#2563eb)" />
        <StatCard icon={Trophy} label="G'alabalar" value={won} tone="linear-gradient(135deg,#34d399,#059669)" progress={played ? (won / played) * 100 : 0} />
        <StatCard icon={Frown} label="Mag'lubiyatlar" value={lost} tone="linear-gradient(135deg,#fb7185,#e11d48)" progress={played ? (lost / played) * 100 : 0} />
        <StatCard icon={Target} label="G'alaba foizi" value={winRate(profile)} suffix="%" tone="linear-gradient(135deg,#fbbf24,#f97316)" progress={winRate(profile)} />
        <div className="col-span-2 h-full sm:col-span-1"><StatCard icon={Star} label="To'plangan ochkolar" value={profile?.totalPoints ?? 0} tone="linear-gradient(135deg,#c084fc,#7c3aed)" /></div>
      </div>
    </Wrap>
  );
}

/** G'alaba foizi doirasi (SVG). */
export function Donut({ won, lost, size = 150 }) {
  const total = won + lost, r = 52, C = 2 * Math.PI * r;
  const winLen = total ? (won / total) * C : 0, loseLen = total ? (lost / total) * C : 0;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 140 140" width={size} height={size} className="-rotate-90" role="img" aria-label={`G'alaba foizi ${total ? Math.round((won / total) * 100) : 0}%`}>
        <circle cx="70" cy="70" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="14" />
        {total > 0 && <motion.circle cx="70" cy="70" r={r} fill="none" stroke="#f43f5e" strokeWidth="14" strokeLinecap="butt" strokeDasharray={`${loseLen} ${C}`} strokeDashoffset={-winLen} initial={{ opacity: 0 }} animate={{ opacity: 1 }} />}
        {total > 0 && <motion.circle cx="70" cy="70" r={r} fill="none" stroke="#10b981" strokeWidth="14" strokeLinecap="butt" initial={{ strokeDasharray: `0 ${C}` }} animate={{ strokeDasharray: `${winLen} ${C}` }} transition={{ duration: 1, ease: 'easeOut' }} />}
      </svg>
      <div className="absolute text-center">
        <p className="font-display text-3xl font-extrabold">{total ? Math.round((won / total) * 100) : 0}%</p>
        <p className="text-[.7rem] font-semibold text-muted">g'alaba</p>
      </div>
    </div>
  );
}

/** Oxirgi o'yinlar natijasi (haqiqiy tarixdan): yashil — g'alaba, qizil — mag'lubiyat, kulrang — tugatilgan. */
export function FormBars({ items, uid }) {
  const last = (items || []).slice(0, 12).reverse();
  if (!last.length) return <p className="py-6 text-center text-sm text-muted">Grafik uchun hali o'yin yo'q.</p>;
  return (
    <div className="flex h-28 items-end gap-1.5" role="img" aria-label="Oxirgi o'yinlar natijalari">
      {last.map((g, i) => {
        const ended = g.endedEarly || !g.winnerId, won = g.winnerId === uid;
        return <motion.div key={g.gameId} title={`${g.roomName}: ${ended ? 'tugatilgan' : won ? "g'alaba" : "mag'lubiyat"}`} className="flex-1 rounded-md" style={{ background: ended ? '#64748b' : won ? '#10b981' : '#f43f5e' }}
          initial={{ height: 0 }} animate={{ height: ended ? '35%' : won ? '100%' : '55%' }} transition={{ delay: i * 0.04, duration: 0.5, ease: 'easeOut' }} />;
      })}
    </div>
  );
}
