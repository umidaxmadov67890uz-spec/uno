// Rang yordamchilari: HEX <-> HSL va avatar rangidan mos tema palitrasi yasash.
export const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgbToHex = (r, g, b) => `#${[r, g, b].map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('')}`;

export function hexToHsl(hex) {
  const [r, g, b] = hexToRgb(hex).map((x) => x / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}
export function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

export const THEME_KEYS = ['primary', 'secondary', 'accent', 'button', 'buttonHover', 'border', 'text', 'shadow'];

/** Bitta asosiy rangdan bir-biriga mos 8 ta rangli palitra (avatar rangi -> dastlabki tema). */
export function paletteFromColor(baseHex, dark = true) {
  const [h, s] = hexToHsl(baseHex);
  const sat = Math.max(0.55, Math.min(0.9, s));
  const primary = hslToHex(h, sat, dark ? 0.62 : 0.5);
  return {
    primary,
    secondary: hslToHex(h + 38, Math.min(0.85, sat), dark ? 0.62 : 0.5),
    accent: hslToHex(h + 165, 0.85, dark ? 0.62 : 0.5),
    button: hslToHex(h, sat, dark ? 0.55 : 0.46),
    buttonHover: hslToHex(h, sat, dark ? 0.64 : 0.54),
    border: hslToHex(h, 0.45, dark ? 0.7 : 0.45),
    text: dark ? hslToHex(h, 0.35, 0.96) : hslToHex(h, 0.35, 0.13),
    shadow: hslToHex(h, 0.9, 0.55),
  };
}
/** Tugma ustidagi matn rangi (oq yoki to'q) — kontrastga qarab. */
export function onColor(hex) {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b > 168 ? '#14112b' : '#ffffff';
}
