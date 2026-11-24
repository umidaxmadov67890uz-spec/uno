import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Route, Routes, useLocation } from 'react-router-dom';
import { Toasts } from './components/common/ui';
import { OnlineBanner, ProtectedRoute, PublicOnlyRoute } from './components/layout/AppShell';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import Room from './pages/Room';
import { Button } from './components/common/ui';
import { lazy, Suspense } from 'react';

// Faqat dev rejimida: Firebase'siz vizual tekshiruv sahifasi (production build'ga kirmaydi)
const Preview = import.meta.env.DEV ? lazy(() => import('./preview/Preview')) : null;

const Page = ({ children }) => (
  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>{children}</motion.div>
);
const NotFound = () => <div className="grid min-h-dvh place-items-center px-4 text-center"><div className="space-y-3"><p className="text-6xl">🃏</p><p className="font-display text-xl font-bold">Sahifa topilmadi</p><Button onClick={() => { window.location.href = '/'; }}>Bosh sahifa</Button></div></div>;

export default function App() {
  const location = useLocation();
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        <Routes location={location} key={['login', 'register'].includes(location.pathname.slice(1)) ? 'auth' : location.pathname.split('/')[1] || 'home'}>
          {Preview && <Route path="/__preview" element={<Suspense fallback={null}><Preview /></Suspense>} />}
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<Page><LoginPage /></Page>} />
            <Route path="/register" element={<Page><RegisterPage /></Page>} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<Page><Dashboard /></Page>} />
            <Route path="/profile" element={<Page><Profile /></Page>} />
            <Route path="/room/:gameId" element={<Page><Room /></Page>} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AnimatePresence>
      <OnlineBanner />
      <Toasts />
    </MotionConfig>
  );
}
