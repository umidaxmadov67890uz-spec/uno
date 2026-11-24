import { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { Search, Users, Crown, Sparkles, Timer } from 'lucide-react';
import { db } from '../../services/firebase/firebase';
import { Avatar, Button, Empty, Modal, TextInput } from '../common/ui';
import { friendlyError } from '../../utils/errors';

export default function BrowseRooms({ open, onClose, onJoin, joining, uid }) {
  const [rooms, setRooms] = useState(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    setRooms(null); setError('');
    const qry = query(collection(db, 'games'), where('visibility', '==', 'public'), where('status', '==', 'waiting'), orderBy('createdAt', 'desc'), limit(50));
    return onSnapshot(qry, (s) => setRooms(s.docs.map((d) => d.data())), (e) => setError(friendlyError(e)));
  }, [open]);

  const term = q.trim().toLowerCase();
  const list = (rooms || []).filter((r) => !term || r.roomName.toLowerCase().includes(term) || r.roomCode.toLowerCase().includes(term));

  return (
    <Modal open={open} onClose={onClose} title="Xonalarni izlash" size="lg">
      <TextInput icon={Search} placeholder="Xona nomi yoki kodi bo'yicha qidirish" value={q} onChange={(e) => setQ(e.target.value)} autoFocus className="mb-4" />
      {error ? <Empty icon="⚠️" title={error} hint="Sahifani yangilab ko'ring" />
        : rooms === null ? <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-[4.5rem]" />)}</div>
        : list.length === 0 ? <Empty icon="🃏" title="Ochiq xonalar topilmadi" hint="Yangi xona yarating yoki kod bilan qo'shiling" />
        : (
          <ul className="space-y-2.5">
            {list.map((r) => {
              const full = r.players.length >= r.maxPlayers;
              const mine = r.playerIds.includes(uid);
              const host = r.players.find((p) => p.uid === r.hostId);
              const custom = r.settings?.customCards?.length || 0;
              return (
                <li key={r.gameId} className="panel-inset flex items-center gap-3 p-3">
                  <Avatar name={r.hostName || '?'} size={44} user={host} src={host?.photoURL} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-base font-extrabold">{r.roomName}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="rounded-md bg-[var(--surface-2)] px-1.5 py-0.5 font-mono font-bold tracking-wider text-[var(--c-text)]">{r.roomCode}</span>
                      <span className="flex items-center gap-1"><Crown className="h-3 w-3" />{r.hostName}</span>
                      <span className="flex items-center gap-1"><Users className="h-3 w-3" />{r.players.length}/{r.maxPlayers}</span>
                      {r.settings?.turnTime ? <span className="flex items-center gap-1"><Timer className="h-3 w-3" />{r.settings.turnTime}s</span> : null}
                      {custom > 0 && <span className="flex items-center gap-1 text-amber-400"><Sparkles className="h-3 w-3" />{custom} maxsus karta</span>}
                      <span className={full ? 'font-bold text-rose-400' : 'font-bold text-emerald-400'}>{full ? "To'lgan" : 'Kutmoqda'}</span>
                    </p>
                  </div>
                  <Button size="sm" disabled={full && !mine} loading={joining === r.gameId} onClick={() => onJoin({ gameId: r.gameId })}>{mine ? 'Kirish' : "Qo'shilish"}</Button>
                </li>
              );
            })}
          </ul>
        )}
    </Modal>
  );
}
