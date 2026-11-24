import { useState } from 'react';
import { Sun, Moon, Monitor, RotateCcw, Palette, Sparkles, UserRound } from 'lucide-react';
import { Button, Modal, Segmented } from './ui';
import AvatarColorPicker from './AvatarColorPicker';
import CustomCardsPicker from '../lobby/CustomCardsPicker';
import { useTheme } from '../../store/themeStore';
import { useAuth } from '../../context/AuthContext';
import { isHex } from '../../utils/color';

const ROWS = [
  ['primary', 'Primary', 'Asosiy rang'], ['secondary', 'Secondary', 'Ikkinchi rang'], ['accent', 'Accent', "Urg'u rangi"], ['button', 'Button', 'Tugma rangi'],
  ['buttonHover', 'Button hover', 'Tugma (hover)'], ['border', 'Border', 'Chegara rangi'], ['text', 'Text', 'Matn rangi'], ['shadow', 'Shadow', 'Soya rangi'],
];

function ColorRow({ k, label, hint }) {
  const value = useTheme((s) => s.palette?.[k]) || '#000000';
  const custom = useTheme((s) => s.custom);
  const setColor = useTheme((s) => s.setColor);
  const [txt, setTxt] = useState(null);
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-[var(--surface-2)] p-2.5">
      <input type="color" aria-label={label} value={value} onChange={(e) => setColor(k, e.target.value)} />
      <div className="min-w-0 flex-1"><p className="text-sm font-extrabold leading-tight">{label}</p><p className="text-xs text-muted">{hint}{custom?.[k] ? ' · o\'zgartirilgan' : ''}</p></div>
      <input className="input !h-9 !w-[6.2rem] !px-2.5 text-center font-mono text-xs uppercase" value={txt ?? value} maxLength={7} aria-label={`${label} HEX`}
        onChange={(e) => { const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`; setTxt(v); if (isHex(v)) setColor(k, v); }} onBlur={() => setTxt(null)} />
    </div>
  );
}

/** Mavzu preview: butun interfeys o'zgaruvchilardan foydalanadi, shuning uchun o'zgarish darhol ko'rinadi. */
function Preview() {
  return (
    <div className="panel p-3.5">
      <p className="mb-2.5 text-xs font-bold uppercase tracking-widest text-muted">Preview</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm">Tugma</Button><Button size="sm" variant="secondary">Ikkinchi</Button><span className="chip" style={{ color: 'var(--c-accent)' }}>Accent</span>
        <span className="chip" style={{ borderColor: 'var(--c-border)' }}>Border</span>
        <span className="rounded-xl px-3 py-1.5 text-sm font-bold text-white" style={{ background: 'var(--c-primary)', boxShadow: '0 8px 20px -6px var(--c-shadow)' }}>Primary + soya</span>
        <span className="rounded-xl px-3 py-1.5 text-sm font-bold text-white" style={{ background: 'var(--c-secondary)' }}>Secondary</span>
      </div>
    </div>
  );
}

export default function SettingsModal({ open, onClose }) {
  const { user, profile } = useAuth();
  const [tab, setTab] = useState('look');
  const { mode, setMode, resetCustom, custom, favoriteCards, setFavoriteCards } = useTheme();
  return (
    <Modal open={open} onClose={onClose} title="Sozlamalar" size="lg">
      <Segmented value={tab} onChange={setTab} options={[{ value: 'look', label: "Ko'rinish", icon: Palette }, { value: 'cards', label: 'Kartalar', icon: Sparkles }, { value: 'avatar', label: 'Avatar', icon: UserRound }]} />
      <div className="mt-5 space-y-5">
        {tab === 'look' && (<>
          <section>
            <h3 className="mb-2 text-sm font-extrabold uppercase tracking-widest text-muted">Appearance</h3>
            <Segmented value={mode} onChange={setMode} options={[{ value: 'light', label: 'Light', icon: Sun }, { value: 'dark', label: 'Dark', icon: Moon }, { value: 'system', label: 'System', icon: Monitor }]} />
          </section>
          <section>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold uppercase tracking-widest text-muted">Custom Theme</h3>
              <Button size="sm" variant="secondary" icon={RotateCcw} disabled={!custom} onClick={resetCustom}>Avatar paletasi</Button>
            </div>
            <p className="mb-3 text-xs text-muted">Boshlang'ich ranglar avatar rangingizdan avtomatik hosil bo'ladi. Istalganini o'zgartiring — natija darhol ko'rinadi va profilingizga saqlanadi.</p>
            <Preview />
            <div className="mt-3 grid gap-2 sm:grid-cols-2">{ROWS.map(([k, l, h]) => <ColorRow key={k} k={k} label={l} hint={h} />)}</div>
          </section>
        </>)}
        {tab === 'cards' && (
          <section>
            <p className="mb-3 text-sm text-muted">Sevimli maxsus kartalaringiz yangi xona yaratishda boshlang'ich tanlov bo'ladi. Har bir xona uchun alohida o'zgartirish mumkin. Standart holatda hammasi o'chiq.</p>
            <CustomCardsPicker value={favoriteCards} onChange={setFavoriteCards} />
          </section>
        )}
        {tab === 'avatar' && (
          <section>
            <p className="mb-3 text-sm text-muted">Avatar rangi sizning shaxsiy rangingiz: profil, lobby va o'yinda bir xil ko'rinadi. Maxsus tema o'rnatmagan bo'lsangiz, interfeys ranglari ham shunga moslashadi.</p>
            {user && <AvatarColorPicker uid={user.uid} profile={profile} />}
          </section>
        )}
      </div>
    </Modal>
  );
}
