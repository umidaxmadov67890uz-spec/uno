import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Gamepad2 } from 'lucide-react';
import { Button, Field, Switch, TextInput } from '../common/ui';
import CustomCardsPicker from './CustomCardsPicker';
import { DEFAULT_SETTINGS, START_DELAYS, TURN_TIMES } from '../../constants/game';
import { useTheme } from '../../store/themeStore';

const schema = z.object({
  roomName: z.string().trim().min(3, 'Kamida 3 ta belgi').max(30, "Ko'pi bilan 30 ta belgi"),
  maxPlayers: z.coerce.number().int().min(2).max(4),
  visibility: z.enum(['public', 'private']),
  turnTime: z.coerce.number(),
  handSize: z.coerce.number().int().min(5).max(10),
  startDelay: z.coerce.number(),
});

/** Xona yaratish va sozlamalarini o'zgartirish uchun umumiy forma (Custom Cards bilan). */
export default function RoomForm({ initial, onSubmit, submitLabel, loading, minPlayers = 2 }) {
  const favorites = useTheme((s) => s.favoriteCards);
  const [customCards, setCustomCards] = useState(initial ? initial.settings?.customCards ?? [] : favorites); // yangi xona: sevimli kartalar boshlang'ich tanlov
  const [challenge, setChallenge] = useState(initial?.settings?.challengeWild4 ?? DEFAULT_SETTINGS.challengeWild4);
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { roomName: initial?.roomName ?? '', maxPlayers: initial?.maxPlayers ?? 4, visibility: initial?.visibility ?? 'public', ...DEFAULT_SETTINGS, ...(initial?.settings ?? {}) },
  });
  const submit = handleSubmit(({ roomName, maxPlayers, visibility, ...s }) => onSubmit({ roomName, maxPlayers, visibility, settings: { ...s, challengeWild4: challenge, customCards } }));
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Xona nomi" error={errors.roomName?.message}><TextInput icon={Gamepad2} placeholder="Masalan: Do'stlar davrasi" error={errors.roomName} {...register('roomName')} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="O'yinchilar"><select className="input" {...register('maxPlayers')}>{[2, 3, 4].filter((n) => n >= minPlayers).map((n) => <option key={n} value={n}>{n} kishi</option>)}</select></Field>
        <Field label="Xona turi"><select className="input" {...register('visibility')}><option value="public">Public (ochiq)</option><option value="private">Private (kod)</option></select></Field>
        <Field label="Navbat vaqti"><select className="input" {...register('turnTime')}>{TURN_TIMES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select></Field>
        <Field label="Boshlanishdan oldin"><select className="input" {...register('startDelay')}>{START_DELAYS.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select></Field>
        <Field label="Boshlang'ich kartalar" error={errors.handSize?.message}><select className="input" {...register('handSize')}>{[5, 6, 7, 8, 9, 10].map((n) => <option key={n} value={n}>{n} ta</option>)}</select></Field>
        <div className="flex items-end justify-between gap-2 rounded-2xl pb-1.5"><span className="text-sm font-bold leading-tight">Wild +4 ga e'tiroz</span><Switch checked={challenge} onChange={setChallenge} label="Wild +4 e'tiroz" /></div>
      </div>
      <CustomCardsPicker value={customCards} onChange={setCustomCards} />
      <Button type="submit" size="lg" block loading={loading}>{submitLabel}</Button>
    </form>
  );
}
