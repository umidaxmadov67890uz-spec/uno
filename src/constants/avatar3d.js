export const AVATAR_OPTIONS = {
  gender: [
    { id: 'male', label: 'Erkak' },
    { id: 'female', label: 'Ayol' },
  ],
  skinColor: [
    { id: 'porcelain', label: 'Och', hex: '#fde2c8' },
    { id: 'peach', label: 'Shaftoli', hex: '#f1c27d' },
    { id: 'olive', label: 'Zaytun', hex: '#e0ac69' },
    { id: 'tan', label: 'Bug\'doy', hex: '#c68642' },
    { id: 'brown', label: 'Jigarrang', hex: '#8d5524' },
    { id: 'deep', label: 'To\'q', hex: '#5c3818' },
  ],
  faceShape: [
    { id: 'round', label: 'Dumaloq' },
    { id: 'oval', label: 'Oval' },
    { id: 'square', label: 'Kvadrat' },
    { id: 'heart', label: 'Yuraksimon' },
    { id: 'diamond', label: 'Olmos' },
  ],
  eyes: [
    { id: 'classic', label: 'Oddiy' },
    { id: 'happy', label: 'Quvnoq' },
    { id: 'cool', label: 'Jiddiy' },
    { id: 'wide', label: 'Katta' },
    { id: 'wink', label: 'Qisilgan' },
  ],
  hairStyle: [
    { id: 'short', label: 'Kalta' },
    { id: 'spiky', label: 'Tik' },
    { id: 'curly', label: 'Jingalak' },
    { id: 'long', label: 'Uzun' },
    { id: 'bob', label: 'Kare' },
    { id: 'ponytail', label: 'Dumli' },
    { id: 'mohawk', label: 'Irokez' },
    { id: 'bald', label: 'Sochsiz' },
  ],
  hairColor: [
    { id: 'black', label: 'Qora', hex: '#18181b' },
    { id: 'brown', label: 'Jigarrang', hex: '#5c3a21' },
    { id: 'blonde', label: 'Sariq', hex: '#eab308' },
    { id: 'red', label: 'Qizil', hex: '#dc2626' },
    { id: 'blue', label: 'Ko\'k', hex: '#2563eb' },
    { id: 'silver', label: 'Kumush', hex: '#cbd5e1' },
  ],
  outfit: [
    { id: 'tshirt', label: 'Futbolka' },
    { id: 'hoodie', label: 'Xudi' },
    { id: 'suit', label: 'Kostyum' },
    { id: 'jacket', label: 'Kurtka' },
    { id: 'sweater', label: 'Sviter' },
    { id: 'polo', label: 'Polo' },
    { id: 'vest', label: 'Jilet' },
    { id: 'sport', label: 'Sport' },
  ],
  outfitColor: [
    { id: 'crimson', label: 'Qizil', hex: '#e11d48' },
    { id: 'cobalt', label: 'Ko\'k', hex: '#2563eb' },
    { id: 'emerald', label: 'Yashil', hex: '#16a34a' },
    { id: 'amber', label: 'Sariq', hex: '#d97706' },
    { id: 'violet', label: 'Binafsha', hex: '#7c3aed' },
    { id: 'slate', label: 'Kulrang', hex: '#334155' },
  ],
  beard: [
    { id: 'none', label: 'Yo\'q' },
    { id: 'stubble', label: 'Qisqa' },
    { id: 'goatee', label: 'Echki soqol' },
    { id: 'full', label: 'To\'liq' },
    { id: 'boxed', label: 'Ramka' },
  ],
  mustache: [
    { id: 'none', label: 'Yo\'q' },
    { id: 'classic', label: 'Oddiy' },
    { id: 'handlebar', label: 'Qayrilgan' },
    { id: 'thin', label: 'Ingichka' },
    { id: 'thick', label: 'Qalin' },
  ],
  glasses: [
    { id: 'none', label: 'Yo\'q' },
    { id: 'round', label: 'Dumaloq' },
    { id: 'square', label: 'Kvadrat' },
    { id: 'aviator', label: 'Aviator' },
    { id: 'cyber', label: 'Kiber' },
  ],
};

export const DEFAULT_AVATAR_3D = {
  gender: 'male',
  skinColor: 'peach',
  faceShape: 'oval',
  eyes: 'classic',
  hairStyle: 'short',
  hairColor: 'black',
  outfit: 'hoodie',
  outfitColor: 'cobalt',
  beard: 'none',
  mustache: 'none',
  glasses: 'none',
};

export function randomAvatar3D() {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)].id;
  const gender = pick(AVATAR_OPTIONS.gender);
  return {
    gender,
    skinColor: pick(AVATAR_OPTIONS.skinColor),
    faceShape: pick(AVATAR_OPTIONS.faceShape),
    eyes: pick(AVATAR_OPTIONS.eyes),
    hairStyle: pick(AVATAR_OPTIONS.hairStyle),
    hairColor: pick(AVATAR_OPTIONS.hairColor),
    outfit: pick(AVATAR_OPTIONS.outfit),
    outfitColor: pick(AVATAR_OPTIONS.outfitColor),
    beard: gender === 'female' ? 'none' : pick(AVATAR_OPTIONS.beard),
    mustache: gender === 'female' ? 'none' : pick(AVATAR_OPTIONS.mustache),
    glasses: pick(AVATAR_OPTIONS.glasses),
  };
}
