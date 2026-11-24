import { ShieldCheck, Users, Timer, Layers, Swords, Hash, Eye } from 'lucide-react';
import { Avatar, Button, Modal } from '../common/ui';
import { COLOR_HEX, COLOR_NAMES } from '../../constants/game';
import { CUSTOM_CARD_INFO } from '../../constants/customCards';

/** Rang tanlash (Wild, Wild Roulette, Color Lock uchun). */
export function ColorModal({ open, title = 'Rangni tanlang', hint, onPick, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      {hint && <p className="mb-3 text-sm text-muted">{hint}</p>}
      <div className="grid grid-cols-2 gap-3">
        {Object.keys(COLOR_NAMES).map((c) => (
          <button key={c} onClick={() => onPick(c)} style={{ background: `linear-gradient(145deg, ${COLOR_HEX[c]}, color-mix(in srgb, ${COLOR_HEX[c]} 70%, #000))` }}
            className="h-24 rounded-2xl text-lg font-black text-white shadow-lg ring-2 ring-white/20 transition hover:brightness-110 active:scale-95">{COLOR_NAMES[c]}</button>
        ))}
      </div>
    </Modal>
  );
}

/** O'yinchi tanlash (Swap Hands, Card Steal uchun). */
export function PlayerModal({ open, title, hint, players, game, onPick, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      {hint && <p className="mb-3 text-sm text-muted">{hint}</p>}
      <ul className="space-y-2">
        {players.map((p) => (
          <li key={p.uid}>
            <button onClick={() => onPick(p.uid)} className="panel-inset flex w-full items-center gap-3 p-3 text-left transition hover:brightness-125 active:scale-[.98]">
              <Avatar src={p.photoURL} name={p.name} size={44} user={p} />
              <span className="min-w-0 flex-1"><span className="block truncate font-extrabold">{p.name}</span><span className="text-xs text-muted">{game.counts?.[p.uid] ?? p.cardCount} karta</span></span>
              {game.shields?.includes(p.uid) && <span className="chip !text-cyan-400"><ShieldCheck />Himoyali</span>}
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

/** Wild +4 ga javob: yopib bo'lmaydi — o'yinchi qaror qilishi shart. */
export function ChallengeModal({ open, by, busy, onRespond }) {
  return (
    <Modal open={open} title="Wild +4!" size="sm" dismissible={false}>
      <p className="mb-4 text-sm leading-relaxed text-muted"><b className="text-[var(--c-text)]">{by}</b> sizga Wild +4 tashladi. E'tiroz bildirsangiz: agar u noto'g'ri tashlagan bo'lsa u 4 ta karta oladi, aks holda siz 6 ta olasiz. Yoki 4 ta kartani qabul qiling.</p>
      <div className="grid gap-2.5"><Button variant="danger" size="lg" disabled={busy} onClick={() => onRespond(true)}>E'tiroz bildirish</Button><Button variant="secondary" size="lg" disabled={busy} onClick={() => onRespond(false)}>4 ta karta olish</Button></div>
    </Modal>
  );
}

const Row = ({ icon: I, label, value }) => <div className="flex items-center justify-between gap-3 py-2"><span className="flex items-center gap-2 text-sm text-muted"><I className="h-4 w-4" />{label}</span><span className="text-sm font-extrabold">{value}</span></div>;

/** Xona haqida ma'lumot: qoidalar va yoqilgan maxsus kartalar (o'yin davomida o'zgarmaydi). */
export function RoomInfo({ game }) {
  const s = game.settings || {};
  const custom = game.customCards || s.customCards || [];
  return (
    <div>
      <div className="divide-y" style={{ '--tw-divide-opacity': 1 }}>
        <Row icon={Hash} label="Xona kodi" value={<span className="font-mono tracking-widest">{game.roomCode}</span>} />
        <Row icon={Users} label="O'yinchilar" value={`${game.players.length}/${game.maxPlayers}`} />
        <Row icon={Timer} label="Navbat vaqti" value={s.turnTime ? `${s.turnTime} soniya` : 'Cheksiz'} />
        <Row icon={Layers} label="Boshlang'ich kartalar" value={`${s.handSize ?? 7} ta`} />
        <Row icon={Swords} label="Wild +4 e'tiroz" value={s.challengeWild4 === false ? "Yo'q" : 'Bor'} />
        <Row icon={Eye} label="Xona turi" value={game.visibility === 'public' ? 'Ochiq' : 'Yopiq'} />
      </div>
      <h3 className="mb-2 mt-4 text-xs font-extrabold uppercase tracking-widest text-muted">Maxsus kartalar</h3>
      {custom.length === 0 ? <p className="text-sm text-muted">Yoqilmagan — standart UNO.</p> : (
        <ul className="space-y-2">
          {custom.map((k) => { const i = CUSTOM_CARD_INFO[k]; if (!i) return null; const I = i.icon; return (
            <li key={k} className="panel-inset flex gap-3 p-2.5"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#14141f] text-amber-300"><I className="h-5 w-5" /></span><div><p className="text-sm font-extrabold">{i.name}</p><p className="text-xs leading-snug text-muted">{i.rule}</p></div></li>
          ); })}
        </ul>
      )}
    </div>
  );
}
