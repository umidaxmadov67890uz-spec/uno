import * as THREE from 'three';

const COLOR_MAP = {
  red: '#e11d48',
  blue: '#2563eb',
  green: '#16a34a',
  yellow: '#eab308',
  wild: '#18181b',
};

const LABEL_MAP = {
  skip: '⊘',
  reverse: '⇄',
  draw2: '+2',
  wild: 'W',
  wild4: '+4',
  swap: '⇄👤',
  rotate: '↻',
  shield: '🛡️',
  double: '×2',
  everyoneDraw: '+1👥',
  steal: '🤏',
  colorLock: '🔒',
  discardTwo: '-2',
  reverseSkip: '⇄⊘',
  wildRoulette: '🎲',
};

const textureCache = new Map();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function getCardFrontTexture(card) {
  if (!card) return getCardBackTexture();
  const key = `${card.color}_${card.value}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  // White border
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, 0, 0, 256, 384, 24);
  ctx.fill();

  // Inner colored background
  const bg = COLOR_MAP[card.color] || '#18181b';
  ctx.fillStyle = bg;
  roundRect(ctx, 12, 12, 232, 360, 16);
  ctx.fill();

  // Wild 4-color quadrants
  if (card.color === 'wild') {
    const cx = 128;
    const cy = 192;
    const r = 78;
    const cols = ['#e11d48', '#2563eb', '#eab308', '#16a34a'];
    cols.forEach((c, i) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2);
      ctx.closePath();
      ctx.fillStyle = c;
      ctx.fill();
    });
  } else {
    // Tilted white oval
    ctx.save();
    ctx.translate(128, 192);
    ctx.rotate(-0.35);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 118, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const label = LABEL_MAP[card.value] ?? String(card.value ?? '?');

  // Center symbol
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${label.length > 2 ? 56 : 84}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8;
  ctx.fillText(label, 128, 194);
  ctx.shadowBlur = 0;

  // Corner indices
  ctx.font = `800 ${label.length > 2 ? 24 : 32}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(label, 24, 24);

  ctx.save();
  ctx.translate(232, 360);
  ctx.rotate(Math.PI);
  ctx.fillText(label, 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  textureCache.set(key, tex);
  return tex;
}

export function getCardBackTexture() {
  if (textureCache.has('__back__')) return textureCache.get('__back__');

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  roundRect(ctx, 0, 0, 256, 384, 24);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  roundRect(ctx, 12, 12, 232, 360, 16);
  ctx.fill();

  // Red tilted oval
  ctx.save();
  ctx.translate(128, 192);
  ctx.rotate(-0.35);
  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.ellipse(0, 0, 72, 114, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // UNO text
  ctx.save();
  ctx.translate(128, 192);
  ctx.rotate(-0.25);
  ctx.fillStyle = '#facc15';
  ctx.font = '900 58px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 8;
  ctx.fillText('UNO', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  textureCache.set('__back__', tex);
  return tex;
}
