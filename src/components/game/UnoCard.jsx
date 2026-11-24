import { memo } from 'react';
import { COLOR_HEX } from '../../constants/game';
import { CUSTOM_CARD_INFO } from '../../constants/customCards';

const SYMBOL = { skip: '⊘', reverse: '⇄', draw2: '+2', wild: '', wild4: '+4' };
const SIZES = { xs: 30, sm: 38, md: 68, lg: 96 };

function Quad() {
  return (
    <div className="grid h-full w-full grid-cols-2 grid-rows-2 overflow-hidden rounded-[50%]" style={{ transform: 'rotate(-20deg)' }}>
      <span style={{ background: COLOR_HEX.red }} /><span style={{ background: COLOR_HEX.blue }} />
      <span style={{ background: COLOR_HEX.yellow }} /><span style={{ background: COLOR_HEX.green }} />
    </div>
  );
}

/**
 * UNO kartasi. `w` — piksel kengligi (balandlik 1.5x). Matn/ikonkalar kenglikka proporsional.
 * Maxsus kartalar: oltin hoshiya, qora oval ichida ikonka va nomi — standart kartalardan oson ajraladi.
 */
function UnoCardBase({ card, back, w, size = 'md', playable = false, dim = false, onClick, className = '', style, ...rest }) {
  const W = w ?? SIZES[size];
  const box = { width: W, height: W * 1.5, borderRadius: W * 0.14, fontSize: W * 0.4, ...style };
  const base = `relative select-none shrink-0 shadow-lg ${className}`;
  const Tag = onClick ? 'button' : 'div';
  const btn = onClick ? { onClick, type: 'button', 'aria-label': back ? 'Karta' : `${card.color} ${card.value}` } : {};
  const border = `${Math.max(2, W * 0.045)}px solid #fff`;

  if (back) {
    return (
      <Tag className={`${base} grid place-items-center`} style={{ ...box, background: '#17171c', border }} {...btn} {...rest}>
        <div className="grid place-items-center" style={{ width: '88%', height: '68%', borderRadius: '50%', background: 'linear-gradient(135deg,#ff4d3d,#c81e1e)', transform: 'rotate(-20deg)' }}>
          <span className="font-display font-black italic" style={{ transform: 'rotate(20deg)', color: '#ffe45c', fontSize: W * 0.27, letterSpacing: '-.03em' }}>UNO</span>
        </div>
      </Tag>
    );
  }

  const info = CUSTOM_CARD_INFO[card.value];
  const wild = card.color === 'wild';
  const bg = COLOR_HEX[card.color];
  const corner = { position: 'absolute', fontSize: W * 0.17, fontWeight: 900, color: '#fff', lineHeight: 1 };
  const common = { ...box, border, background: bg, opacity: dim ? 0.5 : 1, filter: dim ? 'saturate(.55)' : undefined, cursor: playable ? 'pointer' : onClick ? 'not-allowed' : undefined };

  if (info) {
    const Icon = info.icon;
    return (
      <Tag className={`${base} grid place-items-center overflow-hidden`} style={{ ...common, boxShadow: `0 0 0 ${W * 0.02}px #f5c542, 0 6px 16px rgba(0,0,0,.35)` }} {...btn} {...rest}>
        <span aria-hidden className="absolute inset-0" style={{ background: 'repeating-linear-gradient(135deg, rgba(255,255,255,.12) 0 3px, transparent 3px 9px)' }} />
        <div className="relative grid place-items-center" style={{ width: '82%', height: '66%', borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #3a3a52, #12121c)', transform: 'rotate(-20deg)', boxShadow: 'inset 0 0 0 2px rgba(245,197,66,.85)' }}>
          <div style={{ transform: 'rotate(20deg)', display: 'grid', placeItems: 'center', gap: W * 0.02 }}>
            <Icon style={{ width: W * 0.38, height: W * 0.38, color: '#ffd45a' }} strokeWidth={2.4} />
            {W >= 60 && <span className="font-display font-extrabold uppercase" style={{ fontSize: W * 0.095, color: '#fff', letterSpacing: '.04em', lineHeight: 1 }}>{info.name.split(' ')[0]}</span>}
          </div>
        </div>
        <span style={{ ...corner, left: W * 0.07, top: W * 0.06, color: '#ffd45a' }}>★</span>
        <span style={{ ...corner, right: W * 0.07, bottom: W * 0.06, color: '#ffd45a', transform: 'rotate(180deg)' }}>★</span>
      </Tag>
    );
  }

  const sym = SYMBOL[card.value] ?? card.value;
  return (
    <Tag className={`${base} grid place-items-center`} style={common} {...btn} {...rest}>
      <div className="grid place-items-center" style={{ width: '84%', height: '70%', borderRadius: '50%', background: 'rgba(255,255,255,.96)', transform: 'rotate(-20deg)' }}>
        {wild && card.value === 'wild' ? <Quad /> : (
          <span className="font-display font-black" style={{ transform: 'rotate(20deg)', color: wild ? '#17171c' : bg, textShadow: '0 1px 0 rgba(0,0,0,.08)' }}>{sym}</span>
        )}
      </div>
      {wild && card.value === 'wild4' && <span style={{ ...corner, left: W * 0.08, top: W * 0.05 }}>+4</span>}
      {!wild && <span style={{ ...corner, left: W * 0.08, top: W * 0.05 }}>{sym}</span>}
      {!wild && <span style={{ ...corner, right: W * 0.08, bottom: W * 0.05, transform: 'rotate(180deg)' }}>{sym}</span>}
    </Tag>
  );
}
export default memo(UnoCardBase);
