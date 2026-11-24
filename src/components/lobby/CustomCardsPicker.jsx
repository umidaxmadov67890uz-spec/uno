import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Info } from 'lucide-react';
import { Switch } from '../common/ui';
import UnoCard from '../game/UnoCard';
import { CUSTOM_LIST } from '../../constants/customCards';

const COLORS = ['red', 'blue', 'green', 'yellow'];
const sample = (key, i) => ({ id: 1000 + i, color: key === 'roulette' ? 'wild' : COLORS[i % 4], value: key });

/** Maxsus kartalarni yoqish/o'chirish: umumiy ON/OFF va har bir karta uchun alohida toggle. */
export default function CustomCardsPicker({ value = [], onChange, readOnly }) {
  const [enabled, setEnabled] = useState(value.length > 0);
  const [info, setInfo] = useState(null);
  const set = new Set(value);
  const toggle = (k) => onChange(CUSTOM_LIST.map((c) => c.key).filter((x) => (x === k ? !set.has(k) : set.has(x))));
  const master = (on) => { setEnabled(on); if (!on) onChange([]); };
  return (
    <div className="panel-inset p-3.5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-display text-base font-extrabold">Custom Cards</p>
          <p className="text-xs text-muted">{enabled ? `${value.length} / ${CUSTOM_LIST.length} karta yoqilgan` : "Standart UNO (maxsus kartalar o'chiq)"}</p>
        </div>
        {!readOnly && <Switch checked={enabled} onChange={master} label="Custom Cards" />}
      </div>
      <AnimatePresence initial={false}>
        {(enabled || readOnly) && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            {!readOnly && (
              <div className="flex gap-2 pb-2 pt-3">
                <button type="button" className="chip hover:brightness-125" onClick={() => onChange(CUSTOM_LIST.map((c) => c.key))}>Hammasi</button>
                <button type="button" className="chip hover:brightness-125" onClick={() => onChange([])}>Tozalash</button>
              </div>
            )}
            <ul className="space-y-2 pt-2">
              {CUSTOM_LIST.filter((c) => !readOnly || set.has(c.key)).map((c, i) => (
                <li key={c.key} className={`rounded-2xl border p-2.5 transition ${set.has(c.key) ? 'border-[color:var(--c-primary)] bg-[color-mix(in_srgb,var(--c-primary)_10%,transparent)]' : 'border-[color:var(--line)]'}`}>
                  <div className="flex items-center gap-3">
                    <UnoCard card={sample(c.key, i)} w={42} className="!shadow-md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold">{c.name} <span className="font-medium text-muted">· {c.title}</span></p>
                      <p className="text-xs leading-snug text-muted">{c.short}</p>
                    </div>
                    <button type="button" aria-label="Qoida" className="icon-btn sm" onClick={() => setInfo(info === c.key ? null : c.key)}>{info === c.key ? <ChevronDown /> : <Info />}</button>
                    {!readOnly && <Switch checked={set.has(c.key)} onChange={() => toggle(c.key)} label={c.name} />}
                  </div>
                  {info === c.key && <p className="mt-2 rounded-xl bg-[var(--surface-2)] p-2.5 text-xs leading-relaxed">{c.rule}</p>}
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
