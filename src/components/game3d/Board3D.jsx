import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ArrowLeft, Camera, Info, Pause, Play, Flag, RotateCw, RotateCcw, Trophy, ArrowUpDown, UserCog, RefreshCw, Home } from 'lucide-react';
import { canPlayOn } from '@engine';
import Table3D from './Table3D';
import Avatar3D from './Avatar3D';
import Hand3D from './Hand3D';
import UnoCard3D from './UnoCard3D';
import CardHandAnimation from './CardHandAnimation';
import CameraRig from './CameraRig';
import AvatarConstructorModal from './AvatarConstructorModal';
import { ColorModal, PlayerModal, ChallengeModal, RoomInfo } from '../game/GameModals';
import { Button, ConfirmModal, IconButton, Modal } from '../common/ui';
import { COLOR_HEX, COLOR_NAMES } from '../../constants/game';
import { gameAction, pauseGame, resumeGame, endGame } from '../../services/game/api';
import { hintFromSnapshot, syncClock } from '../../services/game/serverClock';
import { friendlyError } from '../../utils/errors';
import { toast } from '../../store/uiStore';
import { useCountdown } from '../../hooks/useCountdown';
import { useTurnExpiry } from '../../hooks/useTurnExpiry';
import { useIsMobile } from '../../hooks/useMedia';
import { sortCards } from '../../utils/cardSort';

const SORT_LABELS = {
  color: 'Rang',
  number: 'Raqam',
  type: 'Turi',
  manual: 'Qo\'lda',
};

export default function Board3D({ game, hand, uid, onExit, onLeave, onPlayAgain, onCloseRoom, avatarConfig, onSaveAvatar }) {
  const isMobile = useIsMobile();
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [ctlBusy, setCtlBusy] = useState(false);

  // Camera & Sort preferences persisted in localStorage
  const [autoCamera, setAutoCamera] = useState(() => localStorage.getItem('uno_auto_cam') !== 'false');
  const [sortMode, setSortMode] = useState(() => localStorage.getItem('uno_sort_mode') || 'color');
  const [manualOrder, setManualOrder] = useState([]);
  const [manualMoveId, setManualMoveId] = useState(null);

  // 3D Hand Animation state
  const [anim, setAnim] = useState(null);
  const prevTopId = useRef(game.topCard?.id);
  const prevHandLen = useRef(hand.length);

  useEffect(() => {
    localStorage.setItem('uno_auto_cam', String(autoCamera));
  }, [autoCamera]);

  useEffect(() => {
    localStorage.setItem('uno_sort_mode', sortMode);
  }, [sortMode]);

  useEffect(() => {
    syncClock().catch(() => {});
    const t = setInterval(() => syncClock(1).catch(() => {}), 60000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { hintFromSnapshot(game.serverTime); }, [game.serverTime]);

  const players = game.players || [];
  const isHost = game.hostId === uid;
  const others = useMemo(() => {
    const i = players.findIndex((p) => p.uid === uid);
    return i >= 0 ? [...players.slice(i + 1), ...players.slice(0, i)] : players;
  }, [players, uid]);

  const finished = game.status === 'finished' || game.status === 'ended';
  const paused = !!game.paused && !finished;
  const startLeft = useCountdown(game.startsAt && !finished ? game.startsAt : null);
  const starting = startLeft != null && startLeft > 0;
  useTurnExpiry({ gameId: game.gameId, deadline: game.turnDeadline, active: !finished && !paused });
  const left = useCountdown(finished || paused ? null : game.turnDeadline);
  const remaining = paused ? game.pausedRemaining : left;
  const secs = remaining != null ? Math.ceil(remaining / 1000) : null;

  const activeUid = finished ? null : game.pendingChallenge ? game.pendingChallenge.target : game.currentTurn;
  const myTurn = !finished && !paused && !starting && game.currentTurn === uid && !game.pendingChallenge;
  const mustRespond = !finished && !paused && !starting && game.pendingChallenge?.target === uid;
  const pd = game.pendingDiscard?.uid === uid ? game.pendingDiscard : null;
  const drawnId = game.drewCard && myTurn ? hand[hand.length - 1]?.id : null;
  const lockedColor = game.lock?.target === uid ? game.lock.color : null;

  const playable = useCallback((c) => {
    if (!myTurn) return false;
    if (pd) return c.color !== 'wild' && c.color === game.currentColor;
    if (drawnId != null && c.id !== drawnId) return false;
    return canPlayOn(c, game.topCard, game.currentColor, lockedColor);
  }, [myTurn, pd, drawnId, game.topCard, game.currentColor, lockedColor]);

  // Sorted hand
  const sortedHand = useMemo(() => sortCards(hand, sortMode, manualOrder), [hand, sortMode, manualOrder]);

  // Keep manualOrder in sync with new/removed cards
  useEffect(() => {
    setManualOrder((prev) => {
      const ids = new Set(hand.map((c) => c.id));
      const kept = prev.filter((id) => ids.has(id));
      const added = hand.map((c) => c.id).filter((id) => !kept.includes(id));
      return [...kept, ...added];
    });
  }, [hand]);

  // Trigger 3D hand animation when topCard changes or card is drawn
  useEffect(() => {
    if (game.topCard?.id && game.topCard.id !== prevTopId.current) {
      prevTopId.current = game.topCard.id;
      setAnim({
        type: 'play',
        card: game.topCard,
        faceUp: true,
        from: [0, 0.7, 3.3],
        to: [0.6, 0.25, 0],
      });
    }
  }, [game.topCard]);

  useEffect(() => {
    if (hand.length > prevHandLen.current && prevHandLen.current > 0) {
      setAnim({
        type: 'draw',
        card: hand[hand.length - 1],
        faceUp: false,
        from: [-0.75, 0.25, 0],
        to: [0, 0.7, 3.3],
      });
    }
    prevHandLen.current = hand.length;
  }, [hand]);

  const send = useCallback(async (action, extra = {}) => {
    setBusy(true);
    try {
      await gameAction({ gameId: game.gameId, action, ...extra });
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }, [game.gameId]);

  const handleCardClick = (card) => {
    if (sortMode === 'manual') {
      if (!manualMoveId) {
        setManualMoveId(card.id);
        return;
      }
      if (manualMoveId === card.id) {
        setManualMoveId(null);
        // If playable, allow playing on second tap
        if (playable(card)) playCard(card);
        return;
      }
      // Swap positions in manualOrder
      setManualOrder((prev) => {
        const next = [...prev];
        const i1 = next.indexOf(manualMoveId);
        const i2 = next.indexOf(card.id);
        if (i1 >= 0 && i2 >= 0) {
          [next[i1], next[i2]] = [next[i2], next[i1]];
        }
        return next;
      });
      setManualMoveId(null);
      return;
    }

    if (!playable(card)) {
      toast.info('Bu kartani hozir tashlab bo\'lmaydi');
      return;
    }
    if (selectedId !== card.id) {
      setSelectedId(card.id);
      return;
    }
    setSelectedId(null);
    playCard(card);
  };

  const playCard = (card) => {
    if (busy) return;
    if (card.color === 'wild' || card.value === 'colorLock' || card.value === 'wildRoulette') {
      setPlan({ card, step: card.value === 'colorLock' ? 'lock' : 'color' });
      return;
    }
    if (card.value === 'swap' || card.value === 'steal') {
      setPlan({ card, step: 'player' });
      return;
    }
    send('play', { cardId: card.id });
  };

  // Compute opponent seat positions around the 3D table
  const seatPositions = useMemo(() => {
    const n = others.length;
    return others.map((p, idx) => {
      const angle = ((idx + 1) / (n + 1)) * Math.PI - Math.PI / 2; // spread across top arc
      const r = 4.9;
      return {
        player: p,
        angle,
        position: [Math.sin(angle) * r, -0.35, -Math.cos(angle) * r],
        rotation: [0, -angle + Math.PI, 0],
      };
    });
  }, [others]);

  const activeSeatAngle = useMemo(() => {
    const found = seatPositions.find((s) => s.player.uid === activeUid);
    return found ? found.angle : 0;
  }, [seatPositions, activeUid]);

  const cycleSort = () => {
    const order = ['color', 'number', 'type', 'manual'];
    const next = order[(order.indexOf(sortMode) + 1) % order.length];
    setSortMode(next);
    setManualMoveId(null);
    toast.info(`Tartiblash: ${SORT_LABELS[next]}`);
  };

  const callUno = () => send('uno');

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-slate-950 select-none">
      {/* 3D Scene */}
      <Canvas shadows dpr={[1, isMobile ? 1.5 : 2]} camera={{ position: [0, 4.5, 6.4], fov: isMobile ? 52 : 45 }}>
        <color attach="background" args={['#090d16']} />
        <fog attach="fog" args={['#090d16', 12, 26]} />
        <ambientLight intensity={0.65} />
        <directionalLight position={[4, 8, 5]} intensity={1.35} castShadow shadow-mapSize={[1024, 1024]} />
        <pointLight position={[0, 3.5, 0]} intensity={0.7} color="#fef3c7" />

        <CameraRig
          autoCamera={autoCamera}
          targetAngle={activeSeatAngle}
          isMyTurn={myTurn}
          isMobile={isMobile}
        />

        <Table3D
          topCard={game.topCard}
          currentColor={game.currentColor}
          direction={game.direction || 1}
          drawCount={game.drawCount || 0}
          canDraw={myTurn && !busy}
          onDraw={() => send('draw')}
        />

        {/* Opponents */}
        {seatPositions.map(({ player, position, rotation }) => (
          <group key={player.uid} position={position} rotation={rotation}>
            <Avatar3D
              config={player.avatar3d}
              isTurn={activeUid === player.uid}
              scale={0.95}
            />
            {/* Opponent card backs */}
            <group position={[0, 0.85, 0.8]}>
              {Array.from({ length: Math.min(player.cardCount || 0, 7) }).map((_, i) => (
                <UnoCard3D
                  key={i}
                  faceUp={false}
                  scale={0.55}
                  position={[(i - 3) * 0.14, 0, 0]}
                  rotation={[-0.35, 0, 0]}
                />
              ))}
            </group>
          </group>
        ))}

        {/* Local Player Hand */}
        <Hand3D
          cards={sortedHand}
          playableFn={playable}
          selectedId={selectedId}
          sortMode={sortMode}
          manualMoveId={manualMoveId}
          onCardClick={handleCardClick}
          isMobile={isMobile}
        />

        {/* 3D Hand & Card Animation */}
        <CardHandAnimation anim={anim} onComplete={() => setAnim(null)} />
      </Canvas>

      {/* Top HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-3 sm:p-4">
        <div className="pointer-events-auto flex items-center gap-2">
          <IconButton onClick={() => setConfirm('leave')} title="Chiqish">
            <ArrowLeft className="h-5 w-5" />
          </IconButton>
          <div className="rounded-xl bg-slate-900/80 backdrop-blur border border-white/10 px-3 py-1.5 text-xs text-slate-200 flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: COLOR_HEX[game.currentColor] || '#a855f7' }} />
            <span className="font-semibold">{COLOR_NAMES[game.currentColor] || 'Wild'}</span>
            {game.direction === 1 ? <RotateCw className="h-3.5 w-3.5 text-slate-400" /> : <RotateCcw className="h-3.5 w-3.5 text-slate-400" />}
            {secs != null && <span className="ml-1 font-mono text-amber-400">{secs}s</span>}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          {/* AUTO CAMERA: ON / OFF */}
          <button
            type="button"
            onClick={() => setAutoCamera((v) => !v)}
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold border backdrop-blur transition ${
              autoCamera
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                : 'bg-slate-900/80 border-white/10 text-slate-300'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">AUTO CAMERA:</span> {autoCamera ? 'ON' : 'OFF'}
          </button>

          {/* Sort Mode */}
          <button
            type="button"
            onClick={cycleSort}
            className="flex items-center gap-1.5 rounded-xl bg-slate-900/80 border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-slate-200 backdrop-blur hover:bg-slate-800"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            <span>{SORT_LABELS[sortMode]}</span>
          </button>

          {/* Avatar Constructor */}
          <IconButton onClick={() => setAvatarOpen(true)} title="3D Avatar">
            <UserCog className="h-4 w-4" />
          </IconButton>

          <IconButton onClick={() => setInfoOpen(true)} title="Xona ma'lumoti">
            <Info className="h-4 w-4" />
          </IconButton>

          {isHost && !finished && (
            <>
              <IconButton
                onClick={async () => {
                  setCtlBusy(true);
                  try {
                    if (paused) await resumeGame({ gameId: game.gameId });
                    else await pauseGame({ gameId: game.gameId });
                  } catch (e) { toast.error(friendlyError(e)); }
                  finally { setCtlBusy(false); }
                }}
                disabled={ctlBusy}
                title={paused ? 'Davom ettirish' : 'Pauza'}
              >
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </IconButton>
              <IconButton onClick={() => setConfirm('end')} title="O'yinni tugatish">
                <Flag className="h-4 w-4 text-rose-400" />
              </IconButton>
            </>
          )}
        </div>
      </div>

      {/* Turn & UNO Action Bar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-4 flex items-center justify-between px-4">
        <div className="pointer-events-auto rounded-xl bg-slate-900/80 backdrop-blur border border-white/10 px-3 py-1.5 text-xs text-slate-200">
          {myTurn ? (
            <span className="font-bold text-amber-400">Sizning navbatingiz! Kartani bosing</span>
          ) : (
            <span>Navbat: <b>{players.find((p) => p.uid === activeUid)?.name || '...'}</b></span>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {pd && (
            <Button size="sm" variant="secondary" onClick={() => send('finish')} disabled={busy}>
              Tugatish
            </Button>
          )}
          {hand.length <= 2 && !finished && (
            <Button size="sm" onClick={callUno} disabled={busy} className="bg-rose-600 hover:bg-rose-500 text-white font-black">
              UNO!
            </Button>
          )}
        </div>
      </div>

      {/* Modals */}
      <ColorModal
        open={plan?.step === 'color' || plan?.step === 'lock'}
        onClose={() => setPlan(null)}
        onPick={(color) => {
          const c = plan.card;
          const isLock = plan.step === 'lock';
          setPlan(null);
          send('play', { cardId: c.id, ...(isLock ? { lockColor: color } : { color }) });
        }}
      />
      <PlayerModal
        open={plan?.step === 'player'}
        players={others}
        onClose={() => setPlan(null)}
        onPick={(targetUid) => {
          const c = plan.card;
          setPlan(null);
          send('play', { cardId: c.id, targetUid });
        }}
      />
      <ChallengeModal
        open={mustRespond}
        challengerName={players.find((p) => p.uid === game.pendingChallenge?.by)?.name}
        onAccept={() => send('challenge', { accept: true })}
        onChallenge={() => send('challenge', { accept: false })}
        busy={busy}
      />
      <RoomInfo open={infoOpen} onClose={() => setInfoOpen(false)} game={game} />
      <AvatarConstructorModal
        open={avatarOpen}
        onClose={() => setAvatarOpen(false)}
        initialConfig={avatarConfig}
        onSave={onSaveAvatar}
      />

      {/* Post-game Modal (Room stays open!) */}
      <Modal open={finished} onClose={() => {}} title="O'yin tugadi!" maxWidth="max-w-md">
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
            <Trophy className="h-8 w-8" />
          </div>
          <p className="text-lg font-bold text-white">
            {game.winnerId ? `G'olib: ${players.find((p) => p.uid === game.winnerId)?.name || 'O\'yinchi'}` : 'O\'yin muddatidan oldin tugatildi'}
          </p>
          <p className="text-xs text-slate-400">Xona ochiq qoladi. Xona egasi qayta boshlashi mumkin.</p>
          <div className="flex flex-col sm:flex-row justify-center gap-2 pt-2">
            {isHost && onPlayAgain && (
              <Button onClick={onPlayAgain} disabled={ctlBusy}>
                <RefreshCw className="h-4 w-4 mr-1.5" /> PLAY AGAIN
              </Button>
            )}
            {isHost && onCloseRoom ? (
              <Button variant="secondary" onClick={onCloseRoom} disabled={ctlBusy}>
                <Home className="h-4 w-4 mr-1.5" /> RETURN TO HOME
              </Button>
            ) : (
              <Button variant="secondary" onClick={onExit}>
                <Home className="h-4 w-4 mr-1.5" /> Bosh sahifa
              </Button>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmModal
        open={confirm === 'leave'}
        onClose={() => setConfirm(null)}
        title="Xonadan chiqish"
        message="Haqiqatan ham o'yindan chiqmoqchimisiz?"
        onConfirm={() => { setConfirm(null); onLeave(); }}
      />
      <ConfirmModal
        open={confirm === 'end'}
        onClose={() => setConfirm(null)}
        title="O'yinni tugatish"
        message="O'yinni barcha uchun tugatmoqchimisiz?"
        onConfirm={async () => {
          setConfirm(null);
          await endGame({ gameId: game.gameId });
        }}
      />
    </div>
  );
}
