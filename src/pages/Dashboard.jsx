import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Search, KeyRound, BarChart3, History as HistoryIcon, Settings, LogOut, ChevronRight } from 'lucide-react';
import { Logo, ThemeButton, ConfigWarning } from '../components/layout/AppShell';
import { Avatar, Button, IconButton, Modal, TextInput } from '../components/common/ui';
import RoomForm from '../components/lobby/RoomForm';
import BrowseRooms from '../components/lobby/BrowseRooms';
import History, { HistoryList } from '../components/lobby/History';
import SettingsModal from '../components/common/SettingsModal';
import StatsModal from '../components/stats/StatsModal';
import { StatGrid } from '../components/stats/StatsPanel';
import UnoCard from '../components/game/UnoCard';
import { useAuth } from '../context/AuthContext';
import { useHistory } from '../hooks/useHistory';
import { toast } from '../store/uiStore';
import { createRoom, joinRoom } from '../services/game/api';
import { logout } from '../services/auth/auth';
import { friendlyError } from '../utils/errors';

const NAV = [['browse', 'Xonalar', Search], ['code', 'Kod bilan', KeyRound], ['history', 'Tarix', HistoryIcon], ['stats', 'Statistika', BarChart3], ['settings', 'Sozlamalar', Settings]];

export default function Dashboard() {
  const { user, profile } = useAuth();
  const nav = useNavigate();
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [joining, setJoining] = useState('');
  const [code, setCode] = useState('');
  const recent = useHistory(user.uid, 5);
  const close = () => setModal(null);
  const name = profile?.displayName || user.displayName || "o'yinchi";

  const create = async (v) => {
    setBusy(true);
    try { const r = await createRoom(v); nav(`/room/${r.gameId}`); } catch (e) { toast.error(friendlyError(e)); setBusy(false); }
  };
  const join = async (arg) => {
    setJoining(arg.gameId || 'code');
    try {
      const r = await joinRoom(arg);
      if (r.alreadyIn) toast.info('Siz allaqachon shu xonadasiz');
      nav(`/room/${r.gameId}`);
    } catch (e) { toast.error(friendlyError(e)); } finally { setJoining(''); }
  };
  const joinByCode = (e) => {
    e.preventDefault();
    if (code.trim().length < 4) return toast.error('Xona kodini kiriting');
    return join({ roomCode: code.trim().toUpperCase() });
  };

  return (
    <div className="dash-bg min-h-dvh pb-28 sm:pb-12">
      <ConfigWarning />
      {/* ---------- header ---------- */}
      <header className="sticky top-0 z-30 border-b backdrop-blur-xl" style={{ background: 'color-mix(in srgb, var(--bg) 62%, transparent)', borderColor: 'var(--line)', paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-3 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Asosiy navigatsiya">
            {NAV.map(([k, l, I]) => <Button key={k} variant="ghost" size="sm" icon={I} onClick={() => setModal(k)}>{l}</Button>)}
          </nav>
          <div className="flex items-center gap-1">
            <ThemeButton />
            <button onClick={() => nav('/profile')} className="flex h-11 items-center gap-2 rounded-full pl-1 pr-3 hover:bg-[var(--surface-2)]" aria-label="Profil">
              <Avatar src={profile?.photoURL || user.photoURL} name={name} size={36} user={profile || user} />
              <span className="hidden max-w-32 truncate text-sm font-bold sm:block">{name}</span>
            </button>
            <IconButton icon={LogOut} label="Chiqish" onClick={logout} className="hidden sm:grid" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-3 pt-5 sm:space-y-6 sm:px-6 sm:pt-8">
        {/* ---------- hero ---------- */}
        <motion.section initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="panel relative overflow-hidden !rounded-[1.75rem] p-5 sm:p-9">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-60 blur-3xl" style={{ background: 'radial-gradient(circle, var(--c-primary), transparent 65%)' }} />
          <div className="relative z-10 max-w-xl">
            <p className="text-sm font-bold text-muted sm:text-base">Salom, <span className="text-[var(--c-text)]">{name}</span> 👋</p>
            <h1 className="mt-1 font-display text-[2rem] font-extrabold leading-[1.05] sm:text-5xl">Do'stlar bilan <span className="bg-gradient-to-r from-[#ff6a5a] via-[#ffd23f] to-[#4ac0ff] bg-clip-text text-transparent">UNO</span> o'ynang</h1>
            <p className="mt-2 max-w-md text-sm text-muted sm:text-base">Xona oching, kodni ulashing — o'yin real vaqtda boshlanadi.</p>
            <div className="mt-5 grid gap-2.5 sm:flex sm:flex-wrap">
              <Button size="lg" icon={Plus} onClick={() => setModal('create')}>Yangi xona yaratish</Button>
              <Button size="lg" variant="secondary" icon={Search} onClick={() => setModal('browse')}>Xonalarni izlash</Button>
            </div>
            <form onSubmit={joinByCode} className="mt-3 hidden max-w-sm gap-2 sm:flex">
              <TextInput icon={KeyRound} placeholder="Xona kodi" maxLength={8} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="font-mono font-bold uppercase tracking-[.25em]" aria-label="Xona kodi" />
              <Button type="submit" variant="secondary" loading={joining === 'code'}>Qo'shilish</Button>
            </form>
          </div>
          <div aria-hidden className="pointer-events-none absolute -bottom-6 right-4 hidden h-[17rem] w-[24rem] md:block">
            {[['red', '7', -16, 0, 30], ['yellow', 'reverse', 0, 82, 0], ['wild', 'wild4', 16, 164, 24]].map(([color, value, r, x, y], i) => (
              <div key={value} className="float-y absolute" style={{ left: x, bottom: y, '--r': `${r}deg`, animationDelay: `${i * 0.5}s` }}><UnoCard card={{ id: i, color, value }} w={120} /></div>
            ))}
          </div>
        </motion.section>

        {/* ---------- statistika ---------- */}
        <section aria-label="Statistika">
          <div className="mb-2.5 flex items-center justify-between"><h2 className="text-lg font-extrabold sm:text-xl">Statistika</h2><Button size="sm" variant="ghost" onClick={() => setModal('stats')}>Batafsil <ChevronRight /></Button></div>
          <StatGrid profile={profile} />
        </section>

        {/* ---------- oxirgi o'yinlar ---------- */}
        <section className="panel p-4 sm:p-5" aria-label="Oxirgi o'yinlar">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-extrabold sm:text-xl">Oxirgi o'yinlar</h2><Button size="sm" variant="ghost" onClick={() => setModal('history')}>Hammasi <ChevronRight /></Button></div>
          <HistoryList items={recent.items} uid={user.uid} error={recent.error} />
        </section>
      </main>

      {/* ---------- mobil pastki navigatsiya ---------- */}
      <nav className="fixed inset-x-0 bottom-0 z-40 sm:hidden" aria-label="Pastki navigatsiya" style={{ paddingBottom: 'env(safe-area-inset-bottom)', background: 'color-mix(in srgb, var(--bg) 86%, transparent)', backdropFilter: 'blur(18px)', borderTop: '1px solid var(--line)' }}>
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-1">
          {[['browse', 'Xonalar', Search], ['code', 'Kod', KeyRound]].map(([k, l, I]) => <NavItem key={k} icon={I} label={l} onClick={() => setModal(k)} />)}
          <button onClick={() => setModal('create')} aria-label="Yangi xona" className="btn btn-primary mx-auto -mt-6 !h-14 !w-14 !rounded-full !p-0" style={{ boxShadow: '0 12px 28px -6px var(--glow), 0 0 0 4px var(--bg)' }}><Plus className="!h-7 !w-7" /></button>
          {[['stats', 'Statistika', BarChart3], ['settings', 'Sozlamalar', Settings]].map(([k, l, I]) => <NavItem key={k} icon={I} label={l} onClick={() => setModal(k)} />)}
        </div>
      </nav>

      {/* ---------- modallar ---------- */}
      <Modal open={modal === 'create'} onClose={close} title="Yangi xona yaratish"><RoomForm submitLabel="Xona yaratish" loading={busy} onSubmit={create} /></Modal>
      <BrowseRooms open={modal === 'browse'} onClose={close} onJoin={join} joining={joining} uid={user.uid} />
      <Modal open={modal === 'code'} onClose={close} title="Xona kodini kiriting" size="sm">
        <form onSubmit={joinByCode} className="space-y-4">
          <TextInput icon={KeyRound} placeholder="ABC123" maxLength={8} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoFocus className="text-center font-mono text-lg font-bold uppercase tracking-[.35em]" />
          <Button type="submit" size="lg" block loading={joining === 'code'}>Qo'shilish</Button>
        </form>
      </Modal>
      <Modal open={modal === 'history'} onClose={close} title="O'yin tarixi" size="lg"><History uid={user.uid} max={40} /></Modal>
      <StatsModal open={modal === 'stats'} onClose={close} uid={user.uid} profile={profile} />
      <SettingsModal open={modal === 'settings'} onClose={close} />
    </div>
  );
}

function NavItem({ icon: I, label, onClick }) {
  return (
    <button onClick={onClick} className="mx-auto flex h-14 w-full flex-col items-center justify-center gap-1 rounded-xl text-[.68rem] font-bold text-muted transition active:scale-90 active:text-[var(--c-primary)]"><I className="h-[1.35rem] w-[1.35rem]" />{label}</button>
  );
}
