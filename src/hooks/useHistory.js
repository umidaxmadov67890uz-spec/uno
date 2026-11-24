import { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db } from '../services/firebase/firebase';
import { friendlyError } from '../utils/errors';

/** Foydalanuvchining o'yin tarixi (real vaqtda). Tozalash: obuna bekor qilinadi. */
export function useHistory(uid, max = 30) {
  const [state, setState] = useState({ items: null, error: '' });
  useEffect(() => {
    if (!uid) return undefined;
    setState({ items: null, error: '' });
    const q = query(collection(db, 'gameHistory'), where('playerIds', 'array-contains', uid), orderBy('finishedAt', 'desc'), limit(max));
    return onSnapshot(q, (s) => setState({ items: s.docs.map((d) => d.data()), error: '' }), (e) => setState({ items: [], error: friendlyError(e) }));
  }, [uid, max]);
  return state;
}
