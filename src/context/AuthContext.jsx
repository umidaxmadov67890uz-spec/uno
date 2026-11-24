import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../services/firebase/firebase';
import { ensureProfile } from '../services/game/api';
import { pending, initPersistence } from '../services/auth/auth';
import { friendlyError } from '../utils/errors';
import { toast } from '../store/uiStore';
import { useTheme } from '../store/themeStore';
import { AVATAR_COLORS, avatarColorOf } from '../constants/avatar';

const Ctx = createContext(null);
export const AuthContext = Ctx;
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    initPersistence().catch(() => {});
    let unsubProfile = () => {};
    const unsub = onAuthStateChanged(auth, async (u) => {
      unsubProfile();
      setUser(u);
      if (!u) { setProfile(null); useTheme.getState().reset(); setLoading(false); return; }
      try {
        await ensureProfile({ username: pending.username || u.displayName || '' });
        pending.username = '';
      } catch (e) { toast.error(friendlyError(e)); }
      unsubProfile = onSnapshot(doc(db, 'users', u.uid), (s) => {
        const data = s.exists() ? s.data() : null;
        setProfile(data);
        if (data) useTheme.getState().hydrate(u.uid, AVATAR_COLORS[avatarColorOf(data)].solid, data.settings); // avatar rangi -> dastlabki tema
        setLoading(false);
      }, () => setLoading(false));
    });
    return () => { unsub(); unsubProfile(); };
  }, []);

  return <Ctx.Provider value={{ user, profile, loading }}>{children}</Ctx.Provider>;
}
