import { forwardRef, useEffect, useId, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, Loader2, X } from 'lucide-react';
import { useUi } from '../../store/uiStore';
import { AVATAR_COLORS, avatarColorOf } from '../../constants/avatar';

const cx = (...a) => a.filter(Boolean).join(' ');

/** Yagona tugma: o'lchamlar (sm/md/lg), variantlar va ikonka o'lchami barcha sahifalarda bir xil. */
export function Button({ variant = 'primary', size = 'md', block, loading, icon: Icon, className = '', children, disabled, type = 'button', ...p }) {
  return (
    <button type={type} disabled={disabled || loading} className={cx('btn', `btn-${variant}`, size !== 'md' && `btn-${size}`, block && 'btn-block', className)} {...p}>
      {loading ? <Loader2 className="animate-spin" /> : Icon ? <Icon /> : null}
      {children}
    </button>
  );
}

export function IconButton({ icon: Icon, label, size, className = '', ...p }) {
  return <button type="button" aria-label={label} title={label} className={cx('icon-btn', size === 'sm' && 'sm', className)} {...p}><Icon /></button>;
}

export function Spinner({ label }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 p-10 text-muted" role="status">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      {label && <p className="text-sm font-medium">{label}</p>}
    </div>
  );
}

export function Empty({ icon, title, hint, action }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
      <div className="text-4xl">{icon}</div>
      <p className="font-display text-lg font-bold">{title}</p>
      {hint && <p className="max-w-xs text-sm text-muted">{hint}</p>}
      {action}
    </div>
  );
}

/** Avatar: bosh harf + foydalanuvchining shaxsiy rangi (profilda saqlangan). Hamma joyda bir xil. */
export function Avatar({ src, name = '?', size = 40, ring, user, colorId, className = '' }) {
  const id = colorId && AVATAR_COLORS[colorId] ? colorId : avatarColorOf(user);
  const c = AVATAR_COLORS[id];
  const style = { width: size, height: size, fontSize: size * 0.44, minWidth: size };
  const base = cx('shrink-0 rounded-full select-none', ring && 'turn-glow', className);
  return src ? (
    <img src={src} alt={name} style={style} className={cx(base, 'object-cover ring-2 ring-white/25')} referrerPolicy="no-referrer" />
  ) : (
    <div aria-label={name} style={{ ...style, background: `linear-gradient(145deg, ${c.from}, ${c.to})` }} className={cx(base, 'grid place-items-center font-display font-extrabold text-white shadow-inner ring-2 ring-white/25')}>
      <span style={{ textShadow: '0 1px 3px rgba(0,0,0,.35)' }}>{(name.trim().charAt(0) || '?').toUpperCase()}</span>
    </div>
  );
}

export function Modal({ open, onClose, title, children, size = 'md', dismissible = true, footer, layer = 60 }) {
  const w = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];
  const titleId = useId();
  const ref = useRef(null);
  useEffect(() => {
    if (!open || !dismissible) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, dismissible, onClose]);
  useEffect(() => { if (open) ref.current?.focus(); }, [open]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-backdrop" style={{ zIndex: layer }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.14 } }} transition={{ duration: 0.18 }}
          onMouseDown={(e) => dismissible && e.target === e.currentTarget && onClose?.()}>
          <motion.div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} className={cx('modal-sheet outline-none', w)}
            initial={{ y: 40, scale: 0.96, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 24, scale: 0.97, opacity: 0, transition: { duration: 0.14, ease: 'easeIn' } }} transition={{ type: 'spring', stiffness: 420, damping: 34 }}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id={titleId} className="text-xl font-extrabold sm:text-2xl">{title}</h2>
              {dismissible && onClose && <IconButton icon={X} label="Yopish" size="sm" onClick={onClose} />}
            </div>
            {children}
            {footer && <div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Alert/confirm o'rniga yagona tasdiqlash oynasi. */
export function ConfirmModal({ open, title, message, confirmLabel = 'Tasdiqlash', cancelLabel = 'Bekor qilish', danger, loading, onConfirm, onClose, children }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm" dismissible={!loading} layer={70}
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={loading}>{cancelLabel}</Button>
        <Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
      </>}>
      {message && <p className="text-[.95rem] leading-relaxed text-muted">{message}</p>}
      {children}
    </Modal>
  );
}

export function Field({ label, error, hint, children }) {
  return (
    <label className="block space-y-1.5">
      {label && <span className="text-[.8125rem] font-bold tracking-wide text-muted">{label}</span>}
      {children}
      {error ? <span role="alert" className="block text-xs font-semibold text-rose-500">{error}</span> : hint ? <span className="block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

/** Ikonkali input (chapda), xato holati va parol ko'rsatish/yashirish tugmasi bilan. */
export const TextInput = forwardRef(function TextInput({ icon: Icon, error, type = 'text', showToggle, shown, onToggle, className = '', ...p }, ref) {
  return (
    <div className="field">
      {Icon && <span className="field-icon"><Icon /></span>}
      <input ref={ref} type={showToggle ? (shown ? 'text' : 'password') : type} aria-invalid={!!error}
        className={cx('input', Icon && 'has-left', showToggle && 'has-right', error && 'is-error', className)} {...p} />
      {showToggle && (
        <button type="button" className="field-right" aria-label={shown ? 'Parolni yashirish' : "Parolni ko'rsatish"} onClick={onToggle} tabIndex={-1}>
          {shown ? <EyeOff className="h-[1.15rem] w-[1.15rem]" /> : <Eye className="h-[1.15rem] w-[1.15rem]" />}
        </button>
      )}
    </div>
  );
});

export function Switch({ checked, onChange, label, disabled }) {
  return <button type="button" role="switch" aria-checked={!!checked} aria-label={label} disabled={disabled} className="switch disabled:opacity-50" onClick={() => onChange(!checked)} />;
}

/** Segmented control (Login/Register, Light/Dark/System ...). Tanlangan element ostida silliq siljiydigan "pill". */
export function Segmented({ value, onChange, options, className = '' }) {
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div role="tablist" className={cx('segmented', className)} style={{ '--n': options.length, '--i': idx }}>
      <span aria-hidden className="seg-pill" />
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} onClick={() => onChange(o.value)}>
          <span className="relative z-[1] inline-flex items-center gap-1.5">{o.icon && <o.icon />}{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Toasts() {
  const toasts = useUi((s) => s.toasts);
  const style = { error: 'from-rose-600 to-rose-700', success: 'from-emerald-600 to-emerald-700', info: 'from-slate-700 to-slate-800' };
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] flex flex-col items-center gap-2 px-3 pt-[max(.75rem,env(safe-area-inset-top))]">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div key={t.id} layout initial={{ y: -30, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} role="alert"
            className={cx('pointer-events-auto max-w-[min(28rem,100%)] rounded-2xl bg-gradient-to-br px-4 py-3 text-sm font-semibold text-white shadow-2xl ring-1 ring-white/15', style[t.type])}>
            {t.message}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
