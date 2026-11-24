import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../services/firebase/firebase';

/** Xona (public hujjat) va foydalanuvchining yopiq qo'lini real vaqtda kuzatadi. */
export function useRoom(gameId, uid) {
  const [game, setGame] = useState(null);
  const [hand, setHand] = useState([]);
  const [state, setState] = useState('loading'); // loading | ready | denied | missing | error

  useEffect(() => {
    setState('loading');
    const u1 = onSnapshot(doc(db, 'games', gameId), (s) => {
      if (!s.exists()) { setState('missing'); return; }
      setGame(s.data());
      setState('ready');
    }, (e) => setState(e.code === 'permission-denied' ? 'denied' : 'error'));
    const u2 = onSnapshot(doc(db, 'games', gameId, 'hands', uid), (s) => setHand(s.exists() ? s.data().cards : []), () => setHand([]));
    return () => { u1(); u2(); };
  }, [gameId, uid]);

  return { game, hand, state };
}
