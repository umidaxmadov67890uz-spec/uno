const COLOR_ORDER = { red: 0, blue: 1, green: 2, yellow: 3, wild: 4 };
const ACTION_VALUES = new Set(['skip', 'reverse', 'draw2', 'wild', 'wild4']);

function cardCategory(c) {
  if (c.color === 'wild') return 3;
  if (/^\d+$/.test(String(c.value))) return 0;
  if (ACTION_VALUES.has(c.value)) return 1;
  return 2; // custom special cards
}

function valueRank(v) {
  const s = String(v);
  if (/^\d+$/.test(s)) return Number(s);
  const map = { skip: 10, reverse: 11, draw2: 12, wild: 20, wild4: 21 };
  return map[s] ?? 15;
}

export function sortCards(cards, mode = 'color', manualOrder = []) {
  if (!Array.isArray(cards)) return [];
  const copy = [...cards];

  if (mode === 'manual') {
    const idxMap = new Map(manualOrder.map((id, idx) => [id, idx]));
    return copy.sort((a, b) => {
      const ia = idxMap.has(a.id) ? idxMap.get(a.id) : 9999;
      const ib = idxMap.has(b.id) ? idxMap.get(b.id) : 9999;
      return ia - ib;
    });
  }

  if (mode === 'number') {
    return copy.sort((a, b) => {
      const vr = valueRank(a.value) - valueRank(b.value);
      if (vr !== 0) return vr;
      return (COLOR_ORDER[a.color] ?? 9) - (COLOR_ORDER[b.color] ?? 9);
    });
  }

  if (mode === 'type') {
    return copy.sort((a, b) => {
      const cat = cardCategory(a) - cardCategory(b);
      if (cat !== 0) return cat;
      const co = (COLOR_ORDER[a.color] ?? 9) - (COLOR_ORDER[b.color] ?? 9);
      if (co !== 0) return co;
      return valueRank(a.value) - valueRank(b.value);
    });
  }

  // default: 'color'
  return copy.sort((a, b) => {
    const co = (COLOR_ORDER[a.color] ?? 9) - (COLOR_ORDER[b.color] ?? 9);
    if (co !== 0) return co;
    return valueRank(a.value) - valueRank(b.value);
  });
}
