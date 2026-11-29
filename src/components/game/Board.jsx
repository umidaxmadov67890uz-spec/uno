import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Settings2, Info, Pause, Play, Flag, RotateCw, RotateCcw, Trophy, Lock, Zap } from 'lucide-react';
import { canPlayOn } from '@engine';
import UnoCard from './UnoCard';
import Seat from './Seat';
import Hand from './Hand';
import FlightLayer from './FlightLayer';
import { ColorModal, PlayerModal, ChallengeModal, RoomInfo } from './GameModals';
import { Avatar, Button, ConfirmModal, IconButton, Modal } from '../common/ui';
import { COLOR_HEX, COLOR_NAMES } from '../../constants/game';
import { CUSTOM_CARD_INFO } from '../../constants/customCards';
import { gameAction, pauseGame, resumeGame, endGame } from '../../services/game/api';
import { hintFromSnapshot, serverNow, syncClock } from '../../services/game/serverClock';
import { friendlyError } from '../../utils/errors';
import { toast } from '../../store/uiStore';
import { useCountdown } from '../../hooks/useCountdown';
import { useTurnExpiry } from '../../hooks/useTurnExpiry';
import { useIsCoarse, useIsMobile, useMedia } from '../../hooks/useMedia';

const SEAT_POS = {
  top: { left: '50%', top: '2%', transform: 'translateX(-50%)' },
  tl: { left: '4%', top: '5%' },
  tr: { right: '4%', top: '5%' },
  left: { left: '1.5%', top: '44%', transform: 'translateY(-50%)' },
  right: { right: '1.5%', top: '44%', transform: 'translateY(-50%)' },
};
const LAYOUT = { 1: ['top'], 2: ['tl', 'tr'], 3: ['left', 'top', 'right'] };
const center = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
let flightId = 0;

export default function Board({ game, hand, uid, onExit, onLeave }) {
  const isMobile = useIsMobile();
  const coarse = useIsCoarse();
  const large = useMedia('(min-width: 1280px) and (min-height: 760px)');
  const tiny = useMedia('(max-width: 359px)');
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState(null); // { card, rect, step: 'color' | 'lock' | 'player' }
  const [selectedId, setSelectedId] = useState(null);
  const [shakeId, setShakeId] = useState(null);
  const [hidden, setHidden] = useState(() => new Set());
  const [banner, setBanner] = useState(null);
  const [confirm, setConfirm] = useState(null); // leave | pause | end
  const [menu, setMenu] = useState(false);
  const [ctlBusy, setCtlBusy] = useState(false);
  const [flights, setFlights] = useState([]);
  const seatEls = useRef({});
  const drawRef = useRef(null);
  const discardRef = useRef(null);
  const handWrap = useRef(null);
  const prev = useRef(null);
  const ownFlight = useRef(null);
  const lastBanner = useRef(null);

  const players = game.players;
  const me = players.find((p) => p.uid === uid);
  const isHost = game.hostId === uid;
  const nameOf = useCallback((id) => players.find((p) => p.uid === id)?.name || "O'yinchi", [players]);
  const others = useMemo(() => {
    const i = players.findIndex((p) => p.uid === uid);
    return [...players.slice(i + 1), ...players.slice(0, i)];
  }, [players, uid]);

  // ---------- server soati (taymer brauzer soatiga ishonmaydi) ----------
  useEffect(() => {
    syncClock().catch(() => {});
    const t = setInterval(() => syncClock(1).catch(() => {}), 60000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { hintFromSnapshot(game.serverTime); }, [game.serverTime]);

  const finished = game.status === 'finished' || game.status === 'ended';
  const paused = !!game.paused && !finished;
  const startLeft = useCountdown(game.startsAt && !finished ? game.startsAt : null);
  const starting = startLeft != null && startLeft > 0;
  // Serverda doimiy taymer yo'q: muddat tugaganda mijozlar server'dan avtomatik harakatni so'raydi
  useTurnExpiry({ gameId: game.gameId, deadline: game.turnDeadline, active: !finished && !paused });
  const left = useCountdown(finished || paused ? null : game.turnDeadline);
  const total = (game.settings?.turnTime ?? 0) * 1000;
  const remaining = paused ? game.pausedRemaining : left;
  const fraction = total && remaining != null ? remaining / total : null;
  const secs = remaining != null ? Math.ceil(remaining / 1000) : null;
  const activeUid = finished ? null : game.pendingChallenge ? game.pendingChallenge.target : game.currentTurn;

  const pd = game.pendingDiscard?.uid === uid ? game.pendingDiscard : null;
  const myTurn = !finished && !paused && !starting && game.currentTurn === uid && !game.pendingChallenge;
  const mustRespond = !finished && !paused && !starting && game.pendingChallenge?.target === uid;
  const drawnId = game.drewCard && myTurn ? hand[hand.length - 1]?.id : null;
  const lockedColor = game.lock?.target === uid ? game.lock.color : null;

  const playable = useCallback((c) => {
    if (!myTurn) return false;
    if (pd) return c.color !== 'wild' && c.color === game.currentColor;
    if (drawnId != null && c.id !== drawnId) return false;
    return canPlayOn(c, game.topCard, game.currentColor, lockedColor);
  }, [myTurn, pd, drawnId, game.topCard, game.currentColor, lockedColor]);

  const whyNot = (c) => {
    if (finished) return "O'yin tugagan";
    if (paused) return "O'yin pauzada";
    if (starting) return "O'yin hali boshlanmadi";
    if (game.pendingChallenge) return game.pendingChallenge.target === uid ? 'Avval Wild +4 ga javob bering' : 'Wild +4 javobini kuting';
    if (game.currentTurn !== uid) return 'Hozir sizning navbatingiz emas';
    if (pd) return "Faqat faol rangdagi kartani tashlash mumkin (yoki 'Tayyor' ni bosing)";
    if (drawnId != null && c.id !== drawnId) return "Faqat olingan kartani tashlang yoki navbatni o'tkazing";
    if (lockedColor && c.color === lockedColor) return `${COLOR_NAMES[lockedColor]} rang bloklangan`;
    return "Bu kartani hozir tashlab bo'lmaydi";
  };

  // ---------- animatsiya yordamchilari ----------
  const fw = isMobile ? 52 : 74;
  const fly = useCallback((f) => setFlights((a) => [...a, { id: ++flightId, w: fw, ...f }]), [fw]);
  const seatPoint = useCallback((id) => (id === uid ? center(handWrap.current) : center(seatEls.current[id])), [uid]);

  // Server o'zgarishlaridan kelib chiqib: boshqalar tashlagan / olgan kartalar animatsiyasi
  useEffect(() => {
    const p = prev.current;
    prev.current = game;
    if (!p || p.version === game.version) return;
    const a = game.lastAction;
    if (!a || a.at === p.lastAction?.at) return;
    const dest = center(discardRef.current), src = center(drawRef.current);
    const ev = a.event;
    if ((a.type === 'play' || a.type === 'extra') && game.topCard?.id !== p.topCard?.id && dest) {
      if (ownFlight.current === game.topCard.id) ownFlight.current = null; // o'zimiz allaqachon uchirgan (optimistik)
      else { const from = seatPoint(a.uid); if (from) fly({ card: game.topCard, from, to: dest, rotTo: (game.topCard.id % 9) - 4, fromScale: 0.55 }); }
    }
    if (ev?.kind === 'steal') {
      // Men oluvchi bo'lsam, qo'limga KARTANING O'ZI uchib keladi (Hand.jsx) — alohida overlay uchirilmaydi (ikki karta bo'lib ko'rinmasligi uchun)
      const f = seatPoint(ev.from), t = seatPoint(ev.to);
      if (f && t && ev.to !== uid) fly({ from: f, to: t, duration: 0.6 });
    } else if (ev?.kind === 'swap') {
      const f = seatPoint(ev.a), t = seatPoint(ev.b);
      if (f && t) {
        if (ev.b !== uid) fly({ from: f, to: t, duration: 0.6 });
        if (ev.a !== uid) fly({ from: t, to: f, duration: 0.6, delay: 0.1 });
      }
    } else if (ev?.kind !== 'rotate' && src) {
      // Karta olish: raqam oshgan har bir o'yinchiga (ko'pi bilan 4 ta karta uchiriladi).
      // O'zimga: o'yin boshidagi tarqatishdan tashqari holatlarda overlay YO'Q — qo'ldagi haqiqiy karta deste joyidan o'zi uchib keladi.
      for (const pl of game.players) {
        if (pl.uid === uid && a.type !== 'start') continue;
        const d = (game.counts?.[pl.uid] ?? 0) - (p.counts?.[pl.uid] ?? 0);
        const to = d > 0 ? seatPoint(pl.uid) : null;
        if (to) for (let i = 0; i < Math.min(d, 4); i++) fly({ from: src, to, delay: i * 0.12, rotFrom: 10, rotTo: -6 });
      }
    }
  }, [game.version]); // eslint-disable-line react-hooks/exhaustive-deps

  // Oxirgi harakat e'loni
  useEffect(() => {
    const a = game.lastAction;
    if (!a || a.at === lastBanner.current) return undefined;
    const first = lastBanner.current === null;
    lastBanner.current = a.at;
    if (first) return undefined;
    const ev = a.event || {};
    const colorName = (c) => COLOR_NAMES[c] || '';
    const msg = {
      uno: `${nameOf(a.uid)}: UNO! 🔥`,
      catch: `${nameOf(a.uid)} UNO demaganni ushladi! +2 karta`,
      challenge: `${nameOf(a.uid)} e'tiroz bildirdi!`,
      accept: `${nameOf(a.uid)} Wild +4 ni qabul qildi`,
      leave: `${nameOf(a.uid)} o'yindan chiqdi`,
      timeout: `${nameOf(a.uid)} vaqti tugadi — avtomatik harakat`,
      pause: "⏸ O'yin pauzaga qo'yildi",
      resume: "▶ O'yin davom etmoqda",
    }[a.type] || (ev.kind && {
      swap: `${nameOf(ev.a)} ↔ ${nameOf(ev.b)}: qo'llar almashdi!`,
      rotate: `Hamma qo'lini ${ev.dir === 1 ? 'keyingisiga' : 'oldingisiga'} uzatdi!`,
      shield: `🛡️ ${nameOf(ev.target)} himoyasi hujumni qaytardi!`,
      shieldUp: `🛡️ ${nameOf(ev.target)} himoya o'rnatdi`,
      double: `⚡ ${nameOf(ev.target)} yana navbat oladi!`,
      doubleNone: "Double Turn: qo'shimcha navbat yo'q (zanjir mumkin emas)",
      drawall: ev.blocked?.length ? `Hammaga 1 tadan karta! (${ev.blocked.map(nameOf).join(', ')} himoyalangan)` : 'Hammaga 1 tadan karta!',
      steal: `${nameOf(ev.to)} ${nameOf(ev.from)} dan karta o'g'irladi!`,
      lock: `🔒 ${nameOf(ev.target)} uchun ${colorName(ev.color)} rang bloklandi`,
      revskip: "Yo'nalish o'zgardi, keyingi o'yinchi o'tkazildi!",
      roulette: `🎲 ${nameOf(ev.target)} ${ev.amount} ta karta oldi!`,
    }[ev.kind]);
    if (!msg) return undefined;
    setBanner({ msg, key: a.at });
    const t = setTimeout(() => setBanner(null), 2300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.lastAction?.at]);

  // Yashirilgan (uchib ketgan) kartalar qo'ldan haqiqatan chiqqach tozalanadi
  useEffect(() => {
    if (!hidden.size) return;
    const ids = new Set(hand.map((c) => c.id));
    const next = new Set([...hidden].filter((id) => ids.has(id)));
    if (next.size !== hidden.size) setHidden(next);
  }, [hand, hidden]);

  // ---------- harakatlar ----------
  const act = async (payload) => {
    if (busy) return false;
    setBusy(true);
    try { await gameAction({ gameId: game.gameId, ...payload }); return true; } catch (e) { toast.error(friendlyError(e)); return false; } finally { setBusy(false); }
  };

  const doPlay = async (card, rect, extra = {}) => {
    const dest = center(discardRef.current);
    const from = rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : center(handWrap.current);
    if (from && dest) { ownFlight.current = card.id; fly({ card, from, to: dest, w: rect ? rect.width : fw, rotTo: (card.id % 9) - 4, fromScale: 1 }); }
    setHidden((h) => new Set(h).add(card.id));
    const ok = await act({ type: pd ? 'extra' : 'play', cardId: card.id, ...extra });
    if (!ok) { setHidden((h) => { const n = new Set(h); n.delete(card.id); return n; }); ownFlight.current = null; }
  };

  const startPlay = (card, rect) => {
    if (pd) return doPlay(card, rect);
    if (card.value === 'swap' && hand.length === 1) return toast.error("Swap Hands ni oxirgi karta sifatida tashlab bo'lmaydi");
    if (card.value === 'shield' && game.shields?.includes(uid)) return toast.error('Sizda allaqachon himoya bor');
    if (card.color === 'wild') return setPlan({ card, rect, step: 'color' });
    if (card.value === 'lock') return setPlan({ card, rect, step: 'lock' });
    if (card.value === 'swap' || card.value === 'steal') return setPlan({ card, rect, step: 'player' });
    return doPlay(card, rect);
  };

  const onPick = (card, rect) => {
    if (!playable(card)) { toast.error(whyNot(card)); setShakeId(card.id); setTimeout(() => setShakeId(null), 450); return; }
    if (coarse && selectedId !== card.id) { setSelectedId(card.id); return; } // telefonda: birinchi bosish tanlaydi, ikkinchisi tashlaydi
    setSelectedId(null);
    startPlay(card, rect);
  };

  const finishPlan = (extra) => { const { card, rect } = plan; setPlan(null); doPlay(card, rect, extra); };
  const ctl = async (fn, after) => {
    setCtlBusy(true);
    try { await fn({ gameId: game.gameId }); after?.(); } catch (e) { toast.error(friendlyError(e)); } finally { setCtlBusy(false); }
  };

  const canUno = !finished && (hand.length === 1 || (hand.length === 2 && myTurn));
  const catchTarget = game.unoPending && game.unoPending !== uid ? game.unoPending : null;
  const pile = tiny ? 50 : isMobile ? 58 : large ? 120 : 94;
  const seatSize = tiny ? 34 : isMobile ? 40 : large ? 60 : 52;

  // Qo'lga yangi karta kelganda u qayerdan uchib kelishi: odatda deste; o'g'irlash/almashtirishda raqib o'rindig'i; rotate — null (eski usul)
  const latest = useRef(game);
  latest.current = game;
  const arrivalOrigin = useCallback(() => {
    const a = latest.current.lastAction;
    const ev = a?.event;
    const recent = !!a && serverNow() - a.at < 3500;
    if (recent && ev?.kind === 'rotate') return null;
    const other = recent && ev?.kind === 'steal' && ev.to === uid ? ev.from : recent && ev?.kind === 'swap' && (ev.a === uid || ev.b === uid) ? (ev.a === uid ? ev.b : ev.a) : null;
    const sp = other ? seatPoint(other) : null;
    if (sp) return { ...sp, w: 34 };
    const dp = center(drawRef.current);
    return dp ? { ...dp, w: pile } : null;
  }, [seatPoint, uid, pile]);
  const status = finished ? "O'yin tugadi" : starting ? "O'yin boshlanmoqda…" : paused ? '⏸ PAUSED' : mustRespond ? 'Wild +4 ga javob bering!' : game.pendingChallenge ? `${nameOf(game.pendingChallenge.target)} javob bermoqda…` : pd ? `Discard Two: yana ${pd.left} tagacha karta` : myTurn ? (game.drewCard ? "Olingan kartani tashlang yoki o'tkazing" : '🟢 Sizning navbatingiz!') : `${nameOf(game.currentTurn)} navbati`;
  const isEnded = game.status === 'ended';
  const winner = players.find((p) => p.uid === game.winnerId);

  return (
    <div className="app-bg relative flex h-dvh flex-col overflow-hidden">
      {/* ---------- yuqori panel ---------- */}
      <div className="relative z-20 flex h-[3.25rem] shrink-0 items-center gap-1 px-1.5 sm:px-4" style={{ marginTop: 'env(safe-area-inset-top)' }}>
        <IconButton icon={ArrowLeft} label="Chiqish" onClick={() => (finished ? onExit() : setConfirm('leave'))} />
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate font-display text-sm font-extrabold sm:text-base">{game.roomName}</p>
          <p className="flex items-center justify-center gap-2 text-[.68rem] font-bold text-muted"><span className="font-mono tracking-widest">{game.roomCode}</span>{(game.customCards?.length || 0) > 0 && <span className="text-amber-400">★ {game.customCards.length} maxsus</span>}</p>
        </div>
        <IconButton icon={isHost ? Settings2 : Info} label={isHost ? 'Boshqaruv' : "Xona ma'lumoti"} onClick={() => setMenu(true)} />
      </div>

      {/* ---------- stol ---------- */}
      <div className="relative mx-1.5 min-h-0 flex-1 sm:mx-6">
        <div className="felt absolute inset-x-0 inset-y-1 rounded-[2.2rem] md:rounded-[50%]" />
        <motion.div aria-hidden animate={{ rotate: game.direction === 1 ? 360 : -360 }} transition={{ repeat: Infinity, duration: 18, ease: 'linear' }} className="pointer-events-none absolute left-1/2 top-1/2 -ml-[5.5rem] -mt-[5.5rem] text-white/10 md:-ml-[8rem] md:-mt-[8rem]">
          {game.direction === 1 ? <RotateCw className="h-44 w-44 md:h-64 md:w-64" strokeWidth={1.2} /> : <RotateCcw className="h-44 w-44 md:h-64 md:w-64" strokeWidth={1.2} />}
        </motion.div>

        {others.map((p, i) => (
          <div key={p.uid} className="absolute z-10" style={SEAT_POS[LAYOUT[others.length]?.[i] ?? 'top']}>
            <Seat player={p} game={game} active={activeUid === p.uid} fraction={fraction} secs={secs} paused={paused} size={seatSize} compact={isMobile} innerRef={(el) => { seatEls.current[p.uid] = el; }} />
          </div>
        ))}

        <div className="absolute left-1/2 top-1/2 z-[5] flex -translate-x-1/2 -translate-y-[46%] items-center gap-4 sm:gap-10">
          <div className="flex flex-col items-center gap-1.5">
            <button ref={drawRef} disabled={!myTurn || game.drewCard || !!pd || busy} onClick={() => act({ type: 'draw' })} aria-label="Karta olish" className="relative rounded-xl outline-none transition disabled:cursor-default"
              style={{ boxShadow: myTurn && !game.drewCard && !pd ? '0 0 0 3px var(--c-accent), 0 0 26px color-mix(in srgb, var(--c-accent) 70%, transparent)' : undefined, borderRadius: pile * 0.14 }}>
              <div className="absolute inset-0 translate-x-[3px] translate-y-[3px]"><UnoCard back w={pile} /></div>
              <div className="absolute inset-0 translate-x-[1.5px] translate-y-[1.5px]"><UnoCard back w={pile} /></div>
              <div className="relative"><UnoCard back w={pile} /></div>
            </button>
            <span className="whitespace-nowrap rounded-full bg-black/45 px-2.5 py-0.5 text-[.7rem] font-black text-white">Deste {game.drawPileCount}</span>
          </div>
          <div className="flex flex-col items-center gap-1.5">
            <div ref={discardRef} className="relative" style={{ width: pile, height: pile * 1.5 }}>
              <span aria-hidden className="absolute -inset-2 rounded-[1.2rem] transition-all duration-500" style={{ boxShadow: `0 0 0 3px ${COLOR_HEX[game.currentColor]}, 0 0 34px ${COLOR_HEX[game.currentColor]}` }} />
              <div className="absolute inset-0 -rotate-6 opacity-70"><UnoCard back w={pile} /></div>
              <AnimatePresence>
                <motion.div key={game.topCard.id} className="absolute inset-0" initial={{ scale: 1.25, opacity: 0, rotate: -10 }} animate={{ scale: 1, opacity: 1, rotate: (game.topCard.id % 9) - 4 }} exit={{ opacity: 0.0, transition: { duration: 0.1 } }} transition={{ type: 'spring', stiffness: 320, damping: 22, delay: 0.32 }}>
                  <UnoCard card={game.topCard} w={pile} />
                </motion.div>
              </AnimatePresence>
            </div>
            <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-black/45 px-2.5 py-0.5 text-[.7rem] font-black text-white"><i className="h-2.5 w-2.5 rounded-full ring-1 ring-white" style={{ background: COLOR_HEX[game.currentColor] }} />{COLOR_NAMES[game.currentColor]}</span>
          </div>
        </div>

        {game.lock && !finished && (
          <div className="absolute inset-x-0 bottom-[2.9rem] z-[6] flex justify-center px-2"><span className="chip !h-7 max-w-full !bg-black/55 !text-white"><Lock />{COLOR_NAMES[game.lock.color]} — {nameOf(game.lock.target)} uchun bloklangan</span></div>
        )}
        <div className="absolute inset-x-0 bottom-3 z-[6] flex justify-center px-2"><span className="max-w-full truncate rounded-full bg-black/55 px-3.5 py-1 text-xs font-extrabold text-white backdrop-blur sm:text-sm">{status}</span></div>

        <AnimatePresence>
          {banner && (
            <motion.div key={banner.key} initial={{ y: -14, scale: 0.85, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ type: 'spring', stiffness: 420, damping: 26 }} className="pointer-events-none absolute inset-x-0 top-[34%] z-30 grid place-items-center px-4 sm:top-[40%]">
              <div className="max-w-md rounded-2xl bg-gradient-to-br from-[#ff5a4a] to-[#c81e1e] px-5 py-3 text-center text-base font-extrabold text-white shadow-2xl ring-2 ring-white/30 sm:text-lg">{banner.msg}</div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {paused && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-30 grid place-items-center rounded-[2.2rem] bg-black/55 backdrop-blur-[3px] md:rounded-[50%]">
              <div className="text-center"><Pause className="mx-auto mb-2 h-12 w-12 text-white" /><p className="font-display text-4xl font-extrabold tracking-widest text-white">PAUSED</p><p className="mt-1 text-sm text-white/70">Xona egasi davom ettirishini kuting</p>{isHost && <Button className="mt-4" icon={Play} loading={ctlBusy} onClick={() => ctl(resumeGame)}>Davom ettirish</Button>}</div>
            </motion.div>
          )}
          {starting && !finished && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-30 grid place-items-center rounded-[2.2rem] bg-black/45 md:rounded-[50%]">
              <motion.p key={Math.ceil(startLeft / 1000)} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-8xl font-extrabold text-white drop-shadow-2xl">{Math.ceil(startLeft / 1000)}</motion.p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ---------- pastki qism: o'zim + qo'l ---------- */}
      <div className="relative z-10 shrink-0 pb-[max(.35rem,env(safe-area-inset-bottom))] pt-2">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 sm:px-8">
          {me && <Seat player={me} game={game} isMe active={activeUid === uid} fraction={fraction} secs={secs} paused={paused} size={isMobile ? 40 : large ? 58 : 50} innerRef={(el) => { seatEls.current[uid] = el; }} />}
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            {pd && <Button variant="success" onClick={() => act({ type: 'finish' })} disabled={busy} icon={Zap}>Tayyor</Button>}
            {myTurn && game.drewCard && !pd && <Button variant="secondary" disabled={busy} onClick={() => act({ type: 'pass' })}>O'tkazish</Button>}
            {catchTarget && <Button variant="danger" className="animate-pulse" disabled={busy} onClick={() => act({ type: 'catch', targetUid: catchTarget })}>🚨 Ushlash</Button>}
            <Button variant="uno" disabled={!canUno || busy} onClick={() => act({ type: 'uno' })} className="!px-6 !text-base">UNO!</Button>
          </div>
        </div>
        <div ref={handWrap} className="mt-1"><Hand cards={hand} isMobile={isMobile} large={large} playable={playable} onDim={myTurn} hiddenIds={hidden} selectedId={selectedId} shakeId={shakeId} drawnId={drawnId} onPick={onPick} getOrigin={arrivalOrigin} /></div>
      </div>

      <FlightLayer flights={flights} onDone={(id) => setFlights((a) => a.filter((f) => f.id !== id))} />

      {/* ---------- modallar ---------- */}
      <ColorModal open={plan?.step === 'color'} title="Yangi rangni tanlang" onClose={() => setPlan(null)} onPick={(color) => finishPlan({ color })} />
      <ColorModal open={plan?.step === 'lock'} title="Color Lock" hint="Keyingi o'yinchi o'z navbatida qaysi rangni tashlay olmasin?" onClose={() => setPlan(null)} onPick={(lockColor) => finishPlan({ lockColor })} />
      <PlayerModal open={plan?.step === 'player'} title={plan?.card?.value === 'steal' ? "Kimdan karta o'g'irlaysiz?" : 'Kim bilan qo\'l almashasiz?'} hint={plan?.card ? CUSTOM_CARD_INFO[plan.card.value]?.short : ''} players={others} game={game} onClose={() => setPlan(null)} onPick={(targetUid) => finishPlan({ targetUid })} />
      <ChallengeModal open={mustRespond} by={game.pendingChallenge ? nameOf(game.pendingChallenge.by) : ''} busy={busy} onRespond={(challenge) => act({ type: 'respond', challenge })} />

      <ConfirmModal open={confirm === 'leave'} danger title="O'yinni tark etasizmi?" message="O'yindan chiqsangiz, mag'lubiyat hisoblanadi va qo'lingizdagi kartalar destaga qaytadi." confirmLabel="Ha, chiqaman" onClose={() => setConfirm(null)} onConfirm={() => { setConfirm(null); onLeave(); }} />
      <ConfirmModal open={confirm === 'pause'} title="O'yinni pauzaga qo'yasizmi?" message="Taymer va barcha harakatlar to'xtaydi. Davom ettirganingizda qolgan vaqt tiklanadi." confirmLabel="Pauza" loading={ctlBusy} onClose={() => setConfirm(null)} onConfirm={() => ctl(pauseGame, () => { setConfirm(null); setMenu(false); })} />
      <ConfirmModal open={confirm === 'end'} danger title="O'yinni tugatasizmi?" message="O'yin muddatidan oldin tugatiladi. G'olib aniqlanmaydi va statistika (g'alaba/mag'lubiyat/ochko) o'zgarmaydi." confirmLabel="O'yinni tugatish" loading={ctlBusy} onClose={() => setConfirm(null)} onConfirm={() => ctl(endGame, () => { setConfirm(null); setMenu(false); })} />

      <Modal open={menu} onClose={() => setMenu(false)} title={isHost ? 'Game Controls' : "Xona ma'lumoti"} size="md">
        {isHost && !finished && (
          <div className="mb-4 grid gap-2.5 sm:grid-cols-2">
            {paused ? <Button variant="success" icon={Play} loading={ctlBusy} onClick={() => ctl(resumeGame, () => setMenu(false))}>Resume</Button> : <Button variant="secondary" icon={Pause} onClick={() => setConfirm('pause')} disabled={starting}>Pause</Button>}
            <Button variant="danger" icon={Flag} onClick={() => setConfirm('end')}>End Game</Button>
          </div>
        )}
        <RoomInfo game={game} />
      </Modal>

      <Modal open={finished} onClose={onExit} title={isEnded ? "O'yin tugatildi" : "🏆 O'yin yakunlandi"} size="sm">
        <div className="space-y-3 text-center">
          {isEnded ? (
            <>
              <Flag className="mx-auto h-14 w-14 text-slate-400" />
              <p className="text-sm text-muted"><b className="text-[var(--c-text)]">{nameOf(game.endedBy)}</b> o'yinni muddatidan oldin tugatdi. G'olib yo'q, statistika o'zgarmadi.</p>
            </>
          ) : (
            <>
              <div className="relative mx-auto h-24 w-24">
                {Array.from({ length: 14 }).map((_, i) => <motion.i key={i} className="absolute left-1/2 top-1/2 h-2 w-2 rounded-sm" style={{ background: ['#ff5a4a', '#ffd23f', '#4ac0ff', '#34d399', '#c084fc'][i % 5] }} initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: Math.cos(i * 0.9) * (50 + (i % 3) * 18), y: Math.sin(i * 0.9) * (40 + (i % 4) * 14), opacity: 0, rotate: 300 }} transition={{ duration: 1.3, delay: 0.1 + i * 0.02 }} />)}
                <motion.div initial={{ scale: 0, rotate: -25 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className="absolute inset-0 grid place-items-center"><Trophy className="h-16 w-16 text-amber-400 drop-shadow-lg" /></motion.div>
              </div>
              <div className="flex items-center justify-center gap-2.5">{winner && <Avatar src={winner.photoURL} name={winner.name} size={40} user={winner} />}<p className="font-display text-xl font-extrabold">{game.winnerId === uid ? "Tabriklaymiz, siz g'olibsiz!" : `G'olib: ${nameOf(game.winnerId)}`}</p></div>
            </>
          )}
          <ul className="space-y-2 text-left">
            {(game.results || []).map((r) => (
              <li key={r.uid} className={`flex items-center gap-3 rounded-2xl p-2 ${r.uid === game.winnerId ? 'bg-amber-400/20' : 'panel-inset'}`}>
                <Avatar src={r.photoURL} name={r.name} size={36} user={r} colorId={r.avatarColor} />
                <span className="flex-1 truncate font-bold">{r.name}</span><span className="text-xs text-muted">{r.cards} karta</span>
                {r.points > 0 && <span className="rounded-full bg-amber-400 px-2 text-sm font-black text-black">+{r.points}</span>}
              </li>
            ))}
          </ul>
          <Button size="lg" block onClick={onExit}>Bosh sahifaga qaytish</Button>
        </div>
      </Modal>
    </div>
  );
}
