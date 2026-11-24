import { Flag, Medal, Frown } from 'lucide-react';
import { Empty } from '../common/ui';
import { useHistory } from '../../hooks/useHistory';

const when = (g) => g.finishedAt?.toDate?.().toLocaleString('uz-UZ', { dateStyle: 'medium', timeStyle: 'short' }) ?? '';

export function HistoryList({ items, uid, error }) {
  if (error) return <Empty icon="⚠️" title={error} />;
  if (!items) return <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-16" />)}</div>;
  if (!items.length) return <Empty icon="🕹️" title="Hali o'yin tarixi yo'q" hint="Birinchi o'yiningizni o'ynang!" />;
  return (
    <ul className="space-y-2">
      {items.map((g) => {
        const ended = g.endedEarly || !g.winnerId;
        const won = g.winnerId === uid;
        const I = ended ? Flag : won ? Medal : Frown;
        const tone = ended ? 'bg-slate-500/20 text-slate-400' : won ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400';
        const me = g.players?.find((p) => p.uid === uid);
        return (
          <li key={g.gameId} className="panel-inset flex items-center gap-3 p-3">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone}`}><I className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{g.roomName}</p>
              <p className="truncate text-xs text-muted">{g.players?.map((p) => p.name).join(', ')}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className={`text-sm font-extrabold ${ended ? 'text-slate-400' : won ? 'text-emerald-400' : 'text-rose-400'}`}>{ended ? 'Tugatildi' : won ? "G'alaba" : "Mag'lubiyat"}</p>
              <p className="text-[.7rem] text-muted">{won && me?.points ? `+${me.points} ochko · ` : ''}{when(g)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function History({ uid, max = 20 }) {
  const { items, error } = useHistory(uid, max);
  return <HistoryList items={items} uid={uid} error={error} />;
}
