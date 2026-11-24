import { Avatar } from '../common/ui';

/** Avatar atrofida aylana taymer. fraction: 1 -> 0 (null: taymer yo'q). Oxirgi soniyalarda rang o'zgaradi va miltillaydi. */
export default function TimerRing({ size = 56, fraction, secs, active, paused, children }) {
  const stroke = Math.max(3, size / 14);
  const pad = stroke + 3;
  const full = size + pad * 2;
  const r = full / 2 - stroke / 2;
  const C = 2 * Math.PI * r;
  const f = fraction == null ? 1 : Math.max(0, Math.min(1, fraction));
  const color = paused ? '#94a3b8' : f > 0.5 ? '#34d399' : f > 0.2 ? '#fbbf24' : '#f43f5e';
  const urgent = active && !paused && secs != null && secs <= 5;
  return (
    <div className={`relative grid shrink-0 place-items-center ${urgent ? 'blink' : ''}`} style={{ width: full, height: full }}>
      {active && (
        <svg width={full} height={full} className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx={full / 2} cy={full / 2} r={r} fill="none" stroke="rgba(255,255,255,.16)" strokeWidth={stroke} />
          <circle cx={full / 2} cy={full / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - (fraction == null ? 1 : f))}
            style={{ transition: 'stroke-dashoffset .25s linear, stroke .3s', filter: `drop-shadow(0 0 6px ${color})` }} />
        </svg>
      )}
      {children}
      {active && secs != null && (
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full px-1.5 text-[.65rem] font-black leading-[1.15rem] text-white shadow" style={{ background: color, minWidth: '1.4rem', textAlign: 'center' }}>{paused ? 'II' : secs}</span>
      )}
    </div>
  );
}
export { Avatar };
