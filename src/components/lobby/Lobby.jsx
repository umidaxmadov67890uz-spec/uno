import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Check, Copy, Crown, Settings, Share2, UserX, Users, Timer, Layers, Swords, Sparkles, Play, DoorClosed } from 'lucide-react';
import { Avatar, Button, ConfirmModal, IconButton, Modal } from '../common/ui';
import RoomForm from './RoomForm';
import CustomCardsPicker from './CustomCardsPicker';
import { closeRoom, kickPlayer, leaveRoom, setReady, startGame, updateRoom } from '../../services/game/api';
import { friendlyError } from '../../utils/errors';
import { toast } from '../../store/uiStore';
import { TURN_TIMES } from '../../constants/game';
import { ThemeButton } from '../layout/AppShell';

const Rule = ({ icon: I, label, value }) => (
  <div className="panel-inset flex items-center gap-2.5 p-2.5"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--surface-2)] text-primary"><I className="h-4 w-4" /></span><div className="min-w-0"><p className="text-[.68rem] font-bold uppercase tracking-wider text-muted">{label}</p><p className="truncate text-sm font-extrabold">{value}</p></div></div>
);

export default function Lobby({ game, uid, onExit }) {
  const [busy, setBusy] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const isHost = game.hostId === uid;
  const me = game.players.find((p) => p.uid === uid);
  const allReady = game.players.length >= 2 && game.players.every((p) => p.uid === game.hostId || p.ready);
  const s = game.settings || {};
  const custom = s.customCards || [];

  const run = (key, fn, after) => async () => {
    setBusy(key);
    try { await fn(); after?.(); } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(''); }
  };
  const share = async () => {
    const text = `UNO o'ynaymiz! Xona kodi: ${game.roomCode}`;
    try {
      if (navigator.share) await navigator.share({ title: 'UNO Online', text, url: window.location.origin });
      else { await navigator.clipboard.writeText(`${text}\n${window.location.origin}`); toast.success('Xona kodi nusxalandi'); }
    } catch { /* foydalanuvchi bekor qildi */ }
  };
  const copy = () => navigator.clipboard.writeText(game.roomCode).then(() => toast.success('Kod nusxalandi')).catch(() => toast.error("Nusxalab bo'lmadi"));
  const turn = TURN_TIMES.find((t) => t.v === s.turnTime)?.l ?? `${s.turnTime} soniya`;

  return (
    <div className="dash-bg min-h-dvh pb-8">
      <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-2 sm:px-4" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <IconButton icon={ArrowLeft} label="Chiqish" onClick={isHost ? () => setConfirmClose(true) : run('leave', () => leaveRoom({ gameId: game.gameId }), onExit)} />
        <span className="chip">{game.visibility === 'public' ? '🌐 Ochiq xona' : '🔒 Yopiq xona'}</span>
        <ThemeButton />
      </div>
      <main className="mx-auto max-w-3xl space-y-4 px-3 sm:px-4">
        <motion.section initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="panel relative overflow-hidden p-5 text-center sm:p-7">
          <div aria-hidden className="pointer-events-none absolute -top-20 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full opacity-50 blur-3xl" style={{ background: 'var(--c-primary)' }} />
          <h1 className="relative text-2xl font-extrabold sm:text-3xl">{game.roomName}</h1>
          <p className="relative mt-1 text-xs font-bold uppercase tracking-[.2em] text-muted">Xona kodi</p>
          <div className="relative mt-2 flex items-center justify-center gap-2">
            <button onClick={copy} aria-label="Kodni nusxalash" className="flex h-14 items-center gap-3 rounded-2xl border bg-[var(--surface-2)] px-5 font-mono text-3xl font-black tracking-[.3em] transition hover:brightness-110 active:scale-95 sm:text-4xl" style={{ borderColor: 'var(--line)' }}>{game.roomCode}<Copy className="h-4 w-4 opacity-60" /></button>
            <IconButton icon={Share2} label="Ulashish" onClick={share} className="!h-14 !w-14" />
          </div>
        </motion.section>

        <section className="panel p-4" aria-label="O'yinchilar">
          <p className="mb-3 flex items-center gap-2 font-display text-lg font-extrabold"><Users className="h-5 w-5 text-primary" /> O'yinchilar <span className="chip">{game.players.length}/{game.maxPlayers}</span></p>
          <ul className="space-y-2">
            <AnimatePresence initial={false}>
              {game.players.map((p) => (
                <motion.li key={p.uid} layout initial={{ x: -26, opacity: 0, scale: 0.97 }} animate={{ x: 0, opacity: 1, scale: 1 }} exit={{ x: 26, opacity: 0 }} className="panel-inset flex items-center gap-3 p-2.5">
                  <Avatar src={p.photoURL} name={p.name} size={46} user={p} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate font-extrabold">{p.name}{p.uid === game.hostId && <Crown className="h-4 w-4 shrink-0 text-amber-400" aria-label="Xona egasi" />}{p.uid === uid && <span className="text-xs font-semibold text-muted">(siz)</span>}</p>
                    <p className="text-xs text-muted">{p.uid === game.hostId ? 'Xona egasi' : p.ready ? 'Tayyor' : 'Tayyorlanmoqda…'}</p>
                  </div>
                  <span className={`chip ${p.ready || p.uid === game.hostId ? '!border-transparent !bg-emerald-500 !text-white' : ''}`}>{(p.ready || p.uid === game.hostId) && <Check />}{p.uid === game.hostId ? 'Ega' : p.ready ? 'Tayyor' : 'Kutmoqda'}</span>
                  {isHost && p.uid !== uid && <IconButton icon={UserX} label="Chiqarish" size="sm" className="!text-rose-400" disabled={busy === `k${p.uid}`} onClick={run(`k${p.uid}`, () => kickPlayer({ gameId: game.gameId, targetUid: p.uid }))} />}
                </motion.li>
              ))}
            </AnimatePresence>
            {Array.from({ length: game.maxPlayers - game.players.length }).map((_, i) => (
              <li key={i} className="flex h-[4.1rem] items-center justify-center rounded-2xl border-2 border-dashed text-sm text-muted" style={{ borderColor: 'var(--line)' }}>O'yinchi kutilmoqda…</li>
            ))}
          </ul>
        </section>

        <section className="panel p-4" aria-label="Xona qoidalari">
          <p className="mb-3 font-display text-lg font-extrabold">Xona qoidalari</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Rule icon={Timer} label="Navbat" value={turn} />
            <Rule icon={Layers} label="Boshlang'ich" value={`${s.handSize ?? 7} karta`} />
            <Rule icon={Play} label="Kutish" value={s.startDelay ? `${s.startDelay} soniya` : 'Darhol'} />
            <Rule icon={Swords} label="Wild +4 e'tiroz" value={s.challengeWild4 === false ? "Yo'q" : 'Bor'} />
          </div>
          <div className="mt-3"><CustomCardsPicker value={custom} onChange={() => {}} readOnly />{custom.length === 0 && <p className="mt-2 flex items-center gap-2 text-sm text-muted"><Sparkles className="h-4 w-4" /> Maxsus kartalar yoqilmagan — standart UNO.</p>}</div>
        </section>

        <div className="grid gap-2.5 sm:flex sm:flex-wrap">
          {isHost ? (<>
            <Button size="lg" variant="success" icon={Play} className="sm:flex-1" disabled={!allReady} loading={busy === 'start'} onClick={run('start', () => startGame({ gameId: game.gameId }))}>O'yinni boshlash</Button>
            <Button size="lg" variant="secondary" icon={Settings} onClick={() => setSettingsOpen(true)}>Sozlamalar</Button>
            <Button size="lg" variant="danger" icon={DoorClosed} onClick={() => setConfirmClose(true)}>Xonani yopish</Button>
          </>) : (<>
            <Button size="lg" variant={me?.ready ? 'secondary' : 'success'} icon={Check} className="sm:flex-1" loading={busy === 'ready'} onClick={run('ready', () => setReady({ gameId: game.gameId, ready: !me?.ready }))}>{me?.ready ? 'Tayyor emasman' : 'Tayyorman'}</Button>
            <Button size="lg" variant="danger" loading={busy === 'leave'} onClick={run('leave', () => leaveRoom({ gameId: game.gameId }), onExit)}>Chiqish</Button>
          </>)}
        </div>
        {isHost && !allReady && <p className="text-center text-sm text-muted">Boshlash uchun kamida 2 ta o'yinchi kerak va hammasi tayyor bo'lishi lozim.</p>}
      </main>

      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Xona sozlamalari">
        <RoomForm initial={game} minPlayers={Math.max(2, game.players.length)} submitLabel="Saqlash" loading={busy === 'upd'}
          onSubmit={(v) => run('upd', () => updateRoom({ gameId: game.gameId, ...v }), () => { setSettingsOpen(false); toast.success('Sozlamalar saqlandi'); })()} />
      </Modal>
      <ConfirmModal open={confirmClose} danger title="Xonani yopasizmi?" message="Xona yopiladi va barcha o'yinchilar chiqarib yuboriladi." confirmLabel="Xonani yopish" loading={busy === 'close'} onClose={() => setConfirmClose(false)}
        onConfirm={run('close', () => closeRoom({ gameId: game.gameId }), () => { setConfirmClose(false); onExit(); })} />
    </div>
  );
}
