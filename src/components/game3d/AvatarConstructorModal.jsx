import { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Shuffle, Save } from 'lucide-react';
import { Button, Modal } from '../common/ui';
import Avatar3D from './Avatar3D';
import { AVATAR_OPTIONS, DEFAULT_AVATAR_3D, randomAvatar3D } from '../../constants/avatar3d';

const CATEGORIES = [
  { key: 'gender', label: 'Jins' },
  { key: 'skinColor', label: 'Teri rangi' },
  { key: 'faceShape', label: 'Yuz shakli' },
  { key: 'eyes', label: 'Ko\'z' },
  { key: 'hairStyle', label: 'Soch turmagi' },
  { key: 'hairColor', label: 'Soch rangi' },
  { key: 'outfit', label: 'Kiyim' },
  { key: 'outfitColor', label: 'Kiyim rangi' },
  { key: 'beard', label: 'Soqol' },
  { key: 'mustache', label: 'Mo\'ylov' },
  { key: 'glasses', label: 'Ko\'zoynak' },
];

export default function AvatarConstructorModal({ open, onClose, initialConfig, onSave }) {
  const [cfg, setCfg] = useState(() => ({ ...DEFAULT_AVATAR_3D, ...(initialConfig || {}) }));
  const [tab, setTab] = useState('gender');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave?.(cfg);
      onClose?.();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="3D Avatar Konstruktori" maxWidth="max-w-2xl">
      <div className="grid gap-4 md:grid-cols-[240px_1fr]">
        {/* 3D Preview */}
        <div className="relative h-64 rounded-2xl bg-slate-900/90 border border-white/10 overflow-hidden">
          <Canvas camera={{ position: [0, 1.1, 2.5], fov: 40 }}>
            <ambientLight intensity={0.85} />
            <directionalLight position={[2, 4, 3]} intensity={1.2} />
            <Avatar3D config={cfg} position={[0, -0.55, 0]} spin={true} />
          </Canvas>
          <button
            type="button"
            onClick={() => setCfg(randomAvatar3D())}
            className="absolute bottom-2 right-2 flex items-center gap-1.5 rounded-xl bg-slate-800/90 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 border border-white/10"
          >
            <Shuffle className="h-3.5 w-3.5" /> Tasodifiy
          </button>
        </div>

        {/* Category Tabs & Options */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pb-1">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setTab(c.key)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  tab === c.key
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto pr-1">
            {(AVATAR_OPTIONS[tab] || []).map((opt) => {
              const active = cfg[tab] === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCfg((prev) => ({ ...prev, [tab]: opt.id }))}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                    active
                      ? 'border-amber-400 bg-amber-500/20 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {opt.hex && (
                    <span
                      className="h-4 w-4 rounded-full border border-white/20 shrink-0"
                      style={{ backgroundColor: opt.hex }}
                    />
                  )}
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-auto flex justify-end gap-2 pt-2 border-t border-white/10">
            <Button variant="ghost" onClick={onClose}>Bekor qilish</Button>
            <Button onClick={handleSave} disabled={saving}>
              <Save className="h-4 w-4 mr-1.5" />
              {saving ? 'Saqlanmoqda...' : 'Saqlash'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
