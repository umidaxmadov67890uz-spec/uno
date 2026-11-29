// DEV-ONLY: Firebase'siz vizual/responsive tekshiruv. /__preview?view=board&n=3&hand=9&state=turn
import { useEffect, useMemo, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { LoginPage, RegisterPage } from '../pages/AuthPages';
import Dashboard from '../pages/Dashboard';
import Board from '../components/game/Board';
import Lobby from '../components/lobby/Lobby';
import { CUSTOM_KEYS } from '@engine';

const COLORS = ['red', 'blue', 'green', 'yellow'];
const VALUES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', 'draw2'];
const AV = ['violet', 'emerald', 'orange', 'pink', 'cyan', 'rose'];

function makeHand(n, withCustom) {
  const out = [];
  for (let i = 0; i < n; i++) {
    if (withCustom && i % 3 === 2) out.push({ id: 500 + i, color: i % 6 === 2 ? 'wild' : COLORS[i % 4], value: i % 6 === 2 ? 'roulette' : CUSTOM_KEYS[i % 9] });
    else if (i === 1) out.push({ id: 500 + i, color: 'wild', value: i % 2 ? 'wild4' : 'wild' });
    else out.push({ id: 500 + i, color: COLORS[(i * 3) % 4], value: VALUES[(i * 5) % VALUES.length] });
  }
  return out;
}

export default function Preview() {
  const [patch, setPatch] = useState({});
  const [handPatch, setHandPatch] = useState(null);
  useEffect(() => { window.__setGame = (p) => setPatch((x) => ({ ...x, ...p })); window.__setHand = (cards) => setHandPatch(cards); }, []);
  const q = useMemo(() => new URLSearchParams(location.search), []);
  const view = q.get('view') || 'board';
  const n = Number(q.get('n') || 3);
  const handN = Number(q.get('hand') || 7);
  const state = q.get('state') || 'turn';
  const custom = q.get('custom') === '1';
  const names = ['Umid', 'Sardor', 'Malika', 'Jasur'];
  const players = names.slice(0, n).map((name, i) => ({ uid: i === 0 ? 'me' : `p${i}`, name, photoURL: '', avatarColor: AV[i], ready: i < 3, cardCount: 6 - i }));
  const customCards = custom ? CUSTOM_KEYS : [];
  const now = Date.now();
  const baseGame = {
    gameId: 'g1', roomCode: 'K7M2QX', roomName: 'Do\'stlar davrasi', hostId: 'me', hostName: 'Umid', status: state === 'lobby' ? 'waiting' : state === 'finished' ? 'finished' : 'playing',
    visibility: 'public', maxPlayers: 4, players, playerIds: players.map((p) => p.uid),
    settings: { turnTime: 30, handSize: 7, startDelay: 0, challengeWild4: true, customCards },
    customCards, currentTurn: state === 'other' ? 'p1' : 'me', currentColor: 'blue', direction: 1,
    topCard: { id: 77, color: 'blue', value: '5' }, drawPileCount: 42, discardCount: 9,
    counts: Object.fromEntries(players.map((p, i) => [p.uid, i === 0 ? handN : 6 - i])),
    pendingChallenge: null, unoPending: null, drewCard: false, winnerId: state === 'finished' ? 'me' : null,
    shields: custom ? ['p1'] : [], lock: custom ? { color: 'red', target: 'p1' } : null, pendingDiscard: null, extraTurn: null,
    turnDeadline: Date.now() + 18000, startsAt: now - 5000, paused: state === 'paused', pausedRemaining: 12000, serverTime: now, version: 1, lastAction: null,
    results: state === 'finished' ? players.map((p, i) => ({ uid: p.uid, name: p.name, photoURL: '', avatarColor: p.avatarColor, cards: i === 0 ? 0 : 3, points: i === 0 ? 41 : 0 })) : undefined,
  };
  const game = { ...baseGame, ...patch };
  const user = { uid: 'me', displayName: 'Umid' };
  const profile = { uid: 'me', username: 'Umid', displayName: 'Umid', email: 'umid@mail.uz', avatarColor: 'violet', gamesPlayed: 24, gamesWon: 14, gamesLost: 10, totalPoints: 912 };
  const ctx = { user, profile, loading: false };
  const exit = () => {};
  return (
    <AuthContext.Provider value={ctx}>
      {view === 'login' && <LoginPage />}
      {view === 'register' && <RegisterPage />}
      {view === 'dash' && <Dashboard />}
      {view === 'lobby' && <Lobby game={{ ...game, status: 'waiting' }} uid="me" onExit={exit} />}
      {view === 'board' && <Board game={game} hand={handPatch ?? makeHand(handN, custom)} uid="me" onExit={exit} onLeave={exit} />}
    </AuthContext.Provider>
  );
}
