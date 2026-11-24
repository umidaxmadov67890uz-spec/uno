import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FcGoogle } from 'react-icons/fc';
import { Mail, Lock, User, LogIn, UserPlus, Sparkles, Users, Zap } from 'lucide-react';
import { Button, Field, Modal, Segmented, TextInput } from '../components/common/ui';
import { Logo, ThemeButton, ConfigWarning } from '../components/layout/AppShell';
import UnoCard from '../components/game/UnoCard';
import { login, loginWithGoogle, register as registerUser, resetPassword } from '../services/auth/auth';
import { friendlyError } from '../utils/errors';
import { toast } from '../store/uiStore';

const emailSchema = z.string().trim().min(1, 'Emailni kiriting').email("Email noto'g'ri");
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, 'Parolni kiriting') });
const regSchema = z.object({
  username: z.string().trim().min(2, 'Kamida 2 ta belgi').max(24, "Ko'pi bilan 24 ta belgi"),
  email: emailSchema,
  password: z.string().min(6, 'Kamida 6 ta belgi'),
  confirm: z.string().min(1, 'Parolni takrorlang'),
}).refine((d) => d.password === d.confirm, { path: ['confirm'], message: 'Parollar mos kelmadi' });

function GoogleButton({ disabled }) {
  const [loading, setLoading] = useState(false);
  const go = async () => {
    setLoading(true);
    try { await loginWithGoogle(); } catch (e) { toast.error(friendlyError(e)); } finally { setLoading(false); }
  };
  return (
    <Button variant="outline" size="lg" block loading={loading} disabled={disabled} onClick={go} icon={loading ? undefined : FcGoogle}>
      Google orqali kirish
    </Button>
  );
}

function LoginForm({ onForgot }) {
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(loginSchema) });
  const submit = async (v) => {
    setLoading(true);
    try { await login(v); } catch (e) { toast.error(friendlyError(e)); setLoading(false); }
  };
  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
      <Field label="Email" error={errors.email?.message}><TextInput icon={Mail} type="email" autoComplete="email" placeholder="siz@email.uz" error={errors.email} {...register('email')} /></Field>
      <Field label="Parol" error={errors.password?.message}>
        <TextInput icon={Lock} showToggle shown={show} onToggle={() => setShow((s) => !s)} autoComplete="current-password" placeholder="••••••••" error={errors.password} {...register('password')} />
      </Field>
      <div className="flex justify-end"><button type="button" onClick={onForgot} className="text-sm font-bold text-primary hover:underline">Parolni unutdingizmi?</button></div>
      <Button type="submit" size="lg" block loading={loading} icon={LogIn}>Kirish</Button>
      <Divider />
      <GoogleButton disabled={loading} />
    </form>
  );
}

function RegisterForm() {
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(regSchema) });
  const submit = async (v) => {
    setLoading(true);
    try { await registerUser(v); } catch (e) { toast.error(friendlyError(e)); setLoading(false); }
  };
  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
      <Field label="Username" error={errors.username?.message}><TextInput icon={User} autoComplete="nickname" placeholder="Masalan: Umid" error={errors.username} {...register('username')} /></Field>
      <Field label="Email" error={errors.email?.message}><TextInput icon={Mail} type="email" autoComplete="email" placeholder="siz@email.uz" error={errors.email} {...register('email')} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Parol" error={errors.password?.message}><TextInput icon={Lock} showToggle shown={show} onToggle={() => setShow((s) => !s)} autoComplete="new-password" placeholder="Kamida 6 belgi" error={errors.password} {...register('password')} /></Field>
        <Field label="Takrorlang" error={errors.confirm?.message}><TextInput icon={Lock} showToggle shown={show} onToggle={() => setShow((s) => !s)} autoComplete="new-password" placeholder="Parolni takrorlang" error={errors.confirm} {...register('confirm')} /></Field>
      </div>
      <Button type="submit" size="lg" block loading={loading} icon={UserPlus}>Ro'yxatdan o'tish</Button>
      <Divider />
      <GoogleButton disabled={loading} />
    </form>
  );
}

const Divider = () => (
  <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-muted"><span className="divider flex-1" />yoki<span className="divider flex-1" /></div>
);

function ResetModal({ open, onClose }) {
  const [email, setEmail] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const send = async () => {
    const r = emailSchema.safeParse(email);
    if (!r.success) return setErr(r.error.issues[0].message);
    setErr(''); setLoading(true);
    try { await resetPassword(r.data); toast.success('Parolni tiklash havolasi emailingizga yuborildi'); onClose(); } catch (e) { toast.error(friendlyError(e)); } finally { setLoading(false); }
    return undefined;
  };
  return (
    <Modal open={open} onClose={onClose} title="Parolni tiklash" size="sm" footer={<><Button variant="secondary" onClick={onClose}>Bekor qilish</Button><Button loading={loading} onClick={send}>Yuborish</Button></>}>
      <p className="mb-3 text-sm text-muted">Emailingizni kiriting — parolni tiklash havolasini yuboramiz.</p>
      <Field error={err}><TextInput icon={Mail} type="email" placeholder="siz@email.uz" value={email} onChange={(e) => setEmail(e.target.value)} error={err} autoFocus /></Field>
    </Modal>
  );
}

const features = [[Users, "2–4 kishi, real vaqtda"], [Zap, '10 ta maxsus karta'], [Sparkles, 'Premium dizayn va animatsiyalar']];

function AuthScreen({ initial }) {
  const [tab, setTab] = useState(initial);
  const [forgot, setForgot] = useState(false);
  const change = (t) => { setTab(t); window.history.replaceState(null, '', t === 'login' ? '/login' : '/register'); };
  return (
    <div className="auth-bg relative min-h-dvh overflow-x-hidden text-white [--c-text:#f4f2ff] [--muted:rgba(244,242,255,.62)]">
      <ConfigWarning />
      <div className="absolute right-2 top-2 z-10 sm:right-4 sm:top-4"><ThemeButton /></div>
      <div className="mx-auto grid min-h-dvh max-w-6xl items-center gap-10 px-4 py-14 lg:grid-cols-[1.1fr_.9fr] lg:px-8">
        <div className="hidden lg:block">
          <Logo className="mb-8 text-white" />
          <h1 className="font-display text-6xl font-extrabold leading-[1.02] xl:text-7xl">Karta o'yinining <span className="bg-gradient-to-r from-[#ff6a5a] via-[#ffd23f] to-[#4ac0ff] bg-clip-text text-transparent">yangi darajasi</span></h1>
          <p className="mt-5 max-w-lg text-lg text-white/70">Do'stlaringiz bilan internet orqali UNO o'ynang: xona oching, kodni ulashing va o'yinni boshlang.</p>
          <ul className="mt-7 flex flex-wrap gap-2.5">{features.map(([I, t]) => <li key={t} className="chip !h-9 !bg-white/10 !px-3.5 !text-sm !text-white backdrop-blur"><I />{t}</li>)}</ul>
          <div className="relative mt-12 h-56">
            {[['red', '7', -22, 0], ['blue', 'skip', -8, 70], ['yellow', 'draw2', 8, 140], ['wild', 'wild4', 22, 210]].map(([color, value, r, x], i) => (
              <div key={value} className="float-y absolute bottom-0" style={{ left: x, '--r': `${r}deg`, animationDelay: `${i * 0.4}s` }}><UnoCard card={{ id: i, color, value }} w={104} /></div>
            ))}
          </div>
        </div>

        <motion.div initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.4 }} className="mx-auto w-full max-w-md">
          <div className="mb-5 flex justify-center lg:hidden"><Logo className="text-white" /></div>
          <div className="panel-solid !rounded-[1.75rem] p-5 sm:p-7" style={{ background: 'color-mix(in srgb, #0d0b1c 78%, transparent)', backdropFilter: 'blur(22px)', WebkitBackdropFilter: 'blur(22px)' }}>
            <Segmented value={tab} onChange={change} options={[{ value: 'login', label: 'Kirish', icon: LogIn }, { value: 'register', label: "Ro'yxatdan o'tish", icon: UserPlus }]} />
            <h2 className="mb-1 mt-6 text-2xl font-extrabold">{tab === 'login' ? 'Xush kelibsiz!' : 'Akkaunt yarating'}</h2>
            <p className="mb-5 text-sm text-muted">{tab === 'login' ? "O'yinni davom ettirish uchun tizimga kiring." : "Bir daqiqada ro'yxatdan o'ting va o'ynang."}</p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={tab} initial={{ opacity: 0, x: tab === 'login' ? -16 : 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: tab === 'login' ? 16 : -16 }} transition={{ duration: 0.18 }}>
                {tab === 'login' ? <LoginForm onForgot={() => setForgot(true)} /> : <RegisterForm />}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
      <ResetModal open={forgot} onClose={() => setForgot(false)} />
    </div>
  );
}

export const LoginPage = () => <AuthScreen initial="login" />;
export const RegisterPage = () => <AuthScreen initial="register" />;
