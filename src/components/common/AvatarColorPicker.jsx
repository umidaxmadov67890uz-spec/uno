import { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { Check } from 'lucide-react';
import { db } from '../../services/firebase/firebase';
import { AVATAR_COLORS, AVATAR_COLOR_IDS, avatarColorOf } from '../../constants/avatar';
import { friendlyError } from '../../utils/errors';
import { toast } from '../../store/uiStore';

/** 12 ta rangdan birini tanlash. Rang profilda saqlanadi va hamma joyda (lobby, o'yin, profil) bir xil ishlatiladi. */
export default function AvatarColorPicker({ uid, profile }) {
  const current = avatarColorOf(profile);
  const [busy, setBusy] = useState(false);
  const pick = async (id) => {
    if (id === current || busy) return;
    setBusy(true);
    try { await updateDoc(doc(db, 'users', uid), { avatarColor: id }); toast.success('Avatar rangi saqlandi'); } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(false); }
  };
  return (
    <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6" role="radiogroup" aria-label="Avatar rangi">
      {AVATAR_COLOR_IDS.map((id) => {
        const c = AVATAR_COLORS[id];
        return (
          <button key={id} type="button" role="radio" aria-checked={id === current} aria-label={c.label} onClick={() => pick(id)} disabled={busy}
            className="relative grid aspect-square place-items-center rounded-2xl transition active:scale-90 disabled:opacity-60" style={{ background: `linear-gradient(145deg, ${c.from}, ${c.to})`, boxShadow: id === current ? `0 0 0 3px var(--surface-solid), 0 0 0 5px ${c.solid}` : 'inset 0 0 0 1px rgba(255,255,255,.2)' }}>
            {id === current && <Check className="h-5 w-5 text-white drop-shadow" strokeWidth={3} />}
          </button>
        );
      })}
    </div>
  );
}
