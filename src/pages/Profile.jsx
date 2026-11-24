import { useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, updateDoc } from 'firebase/firestore';
import { ArrowLeft, Mail, CalendarDays, User, Image as ImageIcon } from 'lucide-react';
import { z } from 'zod';
import { db } from '../services/firebase/firebase';
import { useAuth } from '../context/AuthContext';
import { Header } from '../components/layout/AppShell';
import { Avatar, Button, Field, TextInput } from '../components/common/ui';
import AvatarColorPicker from '../components/common/AvatarColorPicker';
import History from '../components/lobby/History';
import { StatGrid } from '../components/stats/StatsPanel';
import { friendlyError } from '../utils/errors';
import { toast } from '../store/uiStore';

const schema = z.object({
  username: z.string().trim().min(2, 'Username kamida 2 ta belgi').max(30, "Username ko'pi bilan 30 ta belgi"),
  photoURL: z.string().trim().max(500).refine((v) => v === '' || /^https:\/\//.test(v), 'Rasm havolasi https:// bilan boshlanishi kerak'),
});

export default function Profile() {
  const { user, profile } = useAuth();
  const [username, setUsername] = useState(profile?.username || '');
  const [photoURL, setPhotoURL] = useState(profile?.photoURL || '');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const created = profile?.createdAt?.toDate?.().toLocaleDateString('uz-UZ', { dateStyle: 'long' });

  const save = async (e) => {
    e.preventDefault();
    const r = schema.safeParse({ username, photoURL });
    if (!r.success) { setErrors(Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message]))); return; }
    setErrors({}); setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), { username: r.data.username, displayName: r.data.username, photoURL: r.data.photoURL });
      toast.success('Profil yangilandi');
    } catch (err) { toast.error(friendlyError(err)); } finally { setSaving(false); }
  };

  return (
    <div className="dash-bg min-h-dvh pb-10">
      <Header />
      <main className="mx-auto max-w-3xl space-y-5 px-3 pt-4 sm:px-6">
        <Link to="/" className="inline-flex h-10 items-center gap-1.5 text-sm font-bold text-muted hover:text-[var(--c-text)]"><ArrowLeft className="h-4 w-4" /> Orqaga</Link>
        <section className="panel flex flex-col items-center gap-3 p-6 text-center">
          <Avatar src={profile?.photoURL} name={profile?.username || '?'} size={96} user={profile || user} />
          <h1 className="text-2xl font-extrabold">{profile?.username}</h1>
          <div className="flex flex-wrap justify-center gap-2 text-xs"><span className="chip"><Mail />{profile?.email || '—'}</span>{created && <span className="chip"><CalendarDays />{created}</span>}</div>
        </section>
        <StatGrid profile={profile} />
        <section className="panel p-5"><h2 className="mb-3 text-lg font-extrabold">Avatar rangi</h2>{user && <AvatarColorPicker uid={user.uid} profile={profile} />}</section>
        <form onSubmit={save} className="panel space-y-4 p-5" noValidate>
          <h2 className="text-lg font-extrabold">Profilni tahrirlash</h2>
          <Field label="Username" error={errors.username}><TextInput icon={User} value={username} onChange={(e) => setUsername(e.target.value)} error={errors.username} /></Field>
          <Field label="Avatar rasm havolasi (ixtiyoriy)" error={errors.photoURL} hint="Bo'sh qoldirsangiz, bosh harf va avatar rangi ko'rsatiladi"><TextInput icon={ImageIcon} placeholder="https://..." value={photoURL} onChange={(e) => setPhotoURL(e.target.value)} error={errors.photoURL} /></Field>
          <Button type="submit" loading={saving}>Saqlash</Button>
        </form>
        <section className="panel p-5"><h2 className="mb-3 text-lg font-extrabold">O'yin tarixi</h2><History uid={user.uid} /></section>
      </main>
    </div>
  );
}
