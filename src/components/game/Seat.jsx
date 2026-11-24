import { ShieldCheck, Lock, Zap, Crown } from 'lucide-react';
import { Avatar } from '../common/ui';
import TimerRing from './TimerRing';
import UnoCard from './UnoCard';
import { COLOR_HEX } from '../../constants/game';

/** Stol atrofidagi (yoki pastdagi o'zimizning) o'yinchi o'rindig'i: avatar + taymer + karta soni + holatlar. */
export default function Seat({ player, game, active, fraction, secs, paused, size = 52, isMe, compact, innerRef }) {
  const n = game.counts?.[player.uid] ?? player.cardCount ?? 0;
  const shield = game.shields?.includes(player.uid);
  const locked = game.lock?.target === player.uid ? game.lock.color : null;
  const extra = game.extraTurn === player.uid;
  const uno = game.unoPending === player.uid;
  const host = game.hostId === player.uid;
  return (
    <div className={`flex ${isMe ? 'flex-row items-center gap-3' : 'flex-col items-center gap-1'}`} style={{ maxWidth: isMe ? undefined : 96 }}>
      <div ref={innerRef} className="relative">
        <TimerRing size={size} fraction={fraction} secs={secs} active={active} paused={paused}>
          <Avatar src={player.photoURL} name={player.name} size={size} user={player} ring={false} />
        </TimerRing>
        <div className="absolute -right-1 -top-1 flex flex-col gap-0.5">
          {shield && <span title="Himoya" className="grid h-5 w-5 place-items-center rounded-full bg-cyan-500 text-white shadow ring-2 ring-black/30"><ShieldCheck className="h-3 w-3" /></span>}
          {locked && <span title="Rang bloklangan" className="grid h-5 w-5 place-items-center rounded-full text-white shadow ring-2 ring-black/30" style={{ background: COLOR_HEX[locked] }}><Lock className="h-3 w-3" /></span>}
          {extra && <span title="Qo'shimcha navbat" className="grid h-5 w-5 place-items-center rounded-full bg-amber-400 text-black shadow ring-2 ring-black/30"><Zap className="h-3 w-3" /></span>}
        </div>
      </div>
      <div className={`min-w-0 ${isMe ? '' : 'text-center'}`}>
        <p className="flex items-center justify-center gap-1 truncate text-[.78rem] font-extrabold leading-tight text-white drop-shadow sm:text-sm" style={{ maxWidth: isMe ? 160 : 88 }}>
          {host && <Crown className="h-3 w-3 shrink-0 text-amber-300" />}<span className="truncate">{isMe ? 'Siz' : player.name}</span>
        </p>
        <div className={`mt-0.5 flex items-center gap-1 ${isMe ? '' : 'justify-center'}`}>
          {!isMe && !compact && n > 0 && <div className="flex -space-x-5">{Array.from({ length: Math.min(n, 5) }).map((_, i) => <UnoCard key={i} back w={20} className="!border-[1.5px] !shadow" />)}</div>}
          <span className={`rounded-full px-2 text-[.7rem] font-black leading-5 text-white ${uno ? 'animate-pulse bg-rose-600' : 'bg-black/45'}`}>{uno ? `UNO? · ${n}` : `${n} karta`}</span>
        </div>
      </div>
    </div>
  );
}
