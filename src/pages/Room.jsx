import { useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useRoom } from '../hooks/useRoom';
import { Button, Empty, Spinner } from '../components/common/ui';
import Lobby from '../components/lobby/Lobby';
import Board from '../components/game/Board';
import { leaveRoom } from '../services/game/api';
import { toast } from '../store/uiStore';
import { friendlyError } from '../utils/errors';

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

  if (state === 'loading') return <Spinner label="Xonaga ulanilmoqda..." />;
  if (state !== 'ready' || !inGame) {
    const msg = state === 'missing' ? 'Bunday xona topilmadi' : state === 'denied' ? 'Bu xonaga kirish huquqingiz yo\'q' : state === 'error' ? "Firebase bilan aloqa muammosi" : "Siz bu xonada emassiz";
    return <div className="grid min-h-dvh place-items-center"><div className="space-y-3 text-center"><Empty icon="🚪" title={msg} /><Button onClick={() => nav('/')}>Bosh sahifa</Button></div></div>;
  }
  if (game.status === 'waiting') return <Lobby game={game} uid={user.uid} onExit={() => nav('/', { replace: true })} />;
  return <Board game={game} hand={hand} uid={user.uid} onExit={() => nav('/', { replace: true })} onLeave={leave} />;
}
