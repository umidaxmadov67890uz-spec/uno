import { Link, Navigate, Outlet } from 'react-router-dom';
import { Moon, Sun, LogOut, WifiOff, TriangleAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../store/themeStore';
import { useOnline } from '../../hooks/useOnline';
import { logout } from '../../services/auth/auth';
import { Avatar, IconButton, Spinner } from '../common/ui';
import { isConfigured } from '../../services/firebase/firebase';

export function Logo({ className = '', compact }) {
  return (
    <span className={`inline-flex items-center gap-2.5 font-display font-extrabold tracking-tight ${className}`}>
      <span className="relative grid h-10 w-10 -rotate-6 place-items-center rounded-xl bg-gradient-to-br from-[#ff5a4a] to-[#c81e1e] text-xl text-yellow-200 shadow-lg shadow-red-900/40 ring-2 ring-white/30">
        U<span className="absolute -right-1.5 -top-1.5 h-3 w-3 rounded-full bg-yellow-300 ring-2 ring-[#c81e1e]" />
      </span>
      {!compact && <span className="text-2xl leading-none">UNO<span className="text-accent">.</span><span className="font-semibold opacity-80">online</span></span>}
    </span>
  );
}

export function ThemeButton() {
  const dark = document.documentElement.classList.contains('dark');
  const mode = useTheme((s) => s.mode); // qayta render uchun
  const toggle = useTheme((s) => s.toggleMode);
  void mode;
  return <IconButton icon={dark ? Sun : Moon} label="Mavzuni almashtirish" onClick={toggle} />;
}

export function OnlineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div role="alert" className="fixed inset-x-0 bottom-0 z-[90] flex items-center justify-center gap-2 bg-rose-600 px-3 py-2 pb-[max(.5rem,env(safe-area-inset-bottom))] text-sm font-bold text-white">
      <WifiOff className="h-4 w-4" /> Internet aloqasi uzildi. Ulanish tiklanishini kutyapmiz...
    </div>
  );
}

export function ConfigWarning() {
  if (isConfigured) return null;
  return (
    <div className="flex items-center justify-center gap-2 bg-amber-500 px-3 py-1.5 text-center text-xs font-bold text-black sm:text-sm">
      <TriangleAlert className="h-4 w-4 shrink-0" /> <span>Firebase sozlanmagan (.env ni tekshiring)</span>
    </div>
  );
}

export function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) return <div className="grid min-h-dvh place-items-center"><Spinner label="Yuklanmoqda..." /></div>;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

export function PublicOnlyRoute() {
  const { user, loading } = useAuth();
  if (loading) return <div className="grid min-h-dvh place-items-center"><Spinner label="Yuklanmoqda..." /></div>;
  return user ? <Navigate to="/" replace /> : <Outlet />;
}

/** Oddiy sahifalar (Profil) uchun yuqori panel. Dashboard o'zining navigatsiyasiga ega. */
export function Header({ right }) {
  const { user, profile } = useAuth();
  const name = profile?.displayName || user?.displayName || 'Mehmon';
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-2 px-3 py-2.5 backdrop-blur-xl sm:px-8" style={{ paddingTop: 'max(.625rem, env(safe-area-inset-top))', background: 'color-mix(in srgb, var(--bg) 70%, transparent)' }}>
      <Link to="/" aria-label="Bosh sahifa"><Logo /></Link>
      <div className="flex items-center gap-1">
        {right}
        <ThemeButton />
        <Link to="/profile" className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 hover:bg-[var(--surface-2)]">
          <Avatar src={profile?.photoURL || user?.photoURL} name={name} size={36} user={profile || user} />
          <span className="hidden max-w-32 truncate text-sm font-bold sm:block">{name}</span>
        </Link>
        <IconButton icon={LogOut} label="Chiqish" onClick={logout} />
      </div>
    </header>
  );
}
