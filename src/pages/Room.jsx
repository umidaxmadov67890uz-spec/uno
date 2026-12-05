import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../services/firebase/firebase';
import { useAuth } from '../context/AuthContext';
import { useRoom } from '../hooks/useRoom';
import { Button, Empty, Spinner } from '../components/common/ui';
import Lobby from '../components/lobby/Lobby';
import Board3D from '../components/game3d/Board3D';
import { leaveRoom, startGame } from '../services/game/api';
import { DEFAULT_AVATAR_3D } from '../constants/avatar3d';
import { toast } from '../store/uiStore';
import { friendlyError } from '../utils/errors';
import { roomView } from '../utils/roomView';

export default function Room() {
  const { gameId } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const { game, hand, state } = useRoom(gameId, user.uid);
  const wasMember = useRef(false);
  const inGame = game?.playerIds?.includes(user.uid);

  useEffect(() => { if (inGame) wasMember.current = true; }, [inGame]);
  useEffect(() => {
    if (state !== 'ready') return;
    if (game.status === 'closed') { toast.info('Xona egasi xonani yopdi'); nav('/', { replace: true }); }
    else if (!inGame && wasMember.current) { toast.info('Siz xonadan chiqarildingiz'); nav('/', { replace: true }); }
  }, [state, game, inGame, nav]);

  const leave = async () => {
    wasMember.current = false; // o'zimiz chiqdik: "chiqarildingiz" xabari ko'rsatilmasin
    try { if (game?.status === 'playing' && inGame) await leaveRoom({ gameId }); } catch (e) { toast.error(friendlyError(e)); }
    nav('/', { replace: true });
  };

  const view = roomView(state, game, !!inGame);
  if (view === 'loading') return <Spinner label="Xonaga ulanilmoqda..." />;
  // Yopilgan xona (boshlanmagan lobbi ham) Board'ga berilmaydi: unda topCard yo'q. Yuqoridagi effekt bosh sahifaga yo'naltiradi.
  if (view === 'closing') return <Spinner label="Xona yopilmoqda..." />;
  if (view === 'unavailable') {
    const msg = state === 'missing' ? 'Bunday xona topilmadi' : state === 'denied' ? 'Bu xonaga kirish huquqingiz yo\'q' : state === 'error' ? "Firebase bilan aloqa muammosi" : "Siz bu xonada emassiz";
    return <div className="grid min-h-dvh place-items-center"><div className="space-y-3 text-center"><Empty icon="🚪" title={msg} /><Button onClick={() => nav('/')}>Bosh sahifa</Button></div></div>;
  }
  if (view === 'lobby') return <Lobby game={game} uid={user.uid} onExit={() => nav('/', { replace: true })} />;
  return (
    <Board3D
      game={game}
      hand={hand}
      uid={user.uid}
      onExit={() => nav('/', { replace: true })}
      onLeave={leave}
      onPlayAgain={async () => {
        try { await startGame({ gameId }); } catch (e) { toast.error(friendlyError(e)); }
      }}
      onCloseRoom={async () => {
        try { await leaveRoom({ gameId }); } catch (e) { toast.error(friendlyError(e)); }
        nav('/', { replace: true });
      }}
      avatarConfig={(() => {
        try { return JSON.parse(localStorage.getItem('uno_avatar_3d') || 'null') || DEFAULT_AVATAR_3D; } catch { return DEFAULT_AVATAR_3D; }
      })()}
      onSaveAvatar={async (cfg) => {
        localStorage.setItem('uno_avatar_3d', JSON.stringify(cfg));
        try { await updateDoc(doc(db, 'users', user.uid), { avatar3d: cfg }); } catch {}
        toast.success('3D Avatar saqlandi!');
      }}
    />
  );
}
