const AUTH = {
  'auth/invalid-credential': "Email yoki parol noto'g'ri",
  'auth/wrong-password': "Parol noto'g'ri",
  'auth/user-not-found': 'Bunday foydalanuvchi topilmadi',
  'auth/invalid-email': "Email manzili noto'g'ri",
  'auth/email-already-in-use': "Bu email allaqachon ro'yxatdan o'tgan",
  'auth/weak-password': 'Parol juda oddiy (kamida 6 belgi)',
  'auth/too-many-requests': "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring",
  'auth/popup-closed-by-user': 'Google oynasi yopildi',
  'auth/popup-blocked': 'Brauzer Google oynasini blokladi. Ruxsat bering',
  'auth/network-request-failed': "Internet aloqasi yo'q",
  'auth/operation-not-allowed': "Bu kirish usuli Firebase'da yoqilmagan",
  'auth/unauthorized-domain': "Bu domen Firebase Authentication'da ruxsat etilmagan",
};
const GAME = {
  ROOM_NOT_FOUND: 'Bunday xona topilmadi',
  ROOM_FULL: "Xona to'lib qolgan",
  ROOM_CLOSED: 'Xona egasi xonani yopgan',
  GAME_STARTED: "O'yin allaqachon boshlangan",
  NOT_HOST: 'Bu amalni faqat xona egasi bajara oladi',
  NOT_ENOUGH_PLAYERS: "Boshlash uchun kamida 2 ta o'yinchi kerak",
  NOT_READY: "Hamma o'yinchi tayyor bo'lishi kerak",
  NOT_YOUR_TURN: 'Hozir sizning navbatingiz emas',
  ILLEGAL_CARD: "Bu kartani hozir tashlab bo'lmaydi",
  MUST_RESPOND: 'Avval Wild +4 ga javob bering',
  NOT_STARTED: "O'yin hali boshlanmadi",
  NOT_EXPIRED: 'Vaqt hali tugamagan',
  INVALID_INPUT: "Kiritilgan ma'lumotlar noto'g'ri",
  PAUSED: "O'yin pauzada. Xona egasi davom ettirishini kuting",
  MUST_FINISH_DISCARD: "Avval qo'shimcha tashlashni yakunlang",
  BAD_TARGET: "O'yinchini to'g'ri tanlang",
  TARGET_EMPTY: "Tanlangan o'yinchida karta yo'q",
  ALREADY_SHIELDED: 'Sizda allaqachon himoya bor',
  COLOR_LOCKED: 'Bu rang bloklangan',
  CANNOT_FINISH_WITH: "Bu kartani oxirgi karta sifatida tashlab bo'lmaydi",
  LOCK_COLOR_REQUIRED: 'Bloklanadigan rangni tanlang',
  COLOR_REQUIRED: 'Rang tanlang',
  GAME_OVER: "O'yin tugagan yoki davom etmayapti",
  NOT_IN_GAME: "Siz bu o'yinda qatnashmayapsiz",
  TOO_MANY_PLAYERS: "Xonada hozirgi o'yinchilardan kam joy belgilab bo'lmaydi",
  PLAY_DRAWN_OR_PASS: "Faqat olingan kartani tashlang yoki navbatni o'tkazing",
  ALREADY_DREW: 'Siz allaqachon karta oldingiz',
  MUST_DRAW_FIRST: "Navbatni o'tkazishdan oldin karta oling",
  UNO_NOT_ALLOWED: 'UNO deyish uchun 1 ta karta qolishi kerak',
  NOTHING_TO_CATCH: "Ushlaydigan narsa yo'q",
  SERVER_ERROR: "Server xatosi. Birozdan keyin qayta urinib ko'ring",
  RATE_LIMITED: "Juda ko'p so'rov yuborildi. Bir necha soniya kuting",
  SERVER_MISCONFIGURED: "Server hali sozlanmagan (Vercel'da FIREBASE_SERVICE_ACCOUNT kerak)",
  UNKNOWN_COMMAND: "Noma'lum buyruq",
};

/** Texnik xatoni foydalanuvchiga tushunarli matnga aylantiradi. */
export function friendlyError(e) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return "Internet aloqasi yo'q. Ulanishni tekshiring";
  const code = e?.code || '';
  if (AUTH[code]) return AUTH[code];
  const gcode = e?.details?.code;
  if (gcode && GAME[gcode]) return GAME[gcode];
  if (code === 'functions/unavailable' || code === 'unavailable') return "Server bilan aloqa o'rnatib bo'lmadi. Birozdan keyin qayta urinib ko'ring";
  if (code === 'functions/unauthenticated' || code === 'unauthenticated') return 'Sessiya tugagan. Qayta kiring';
  if (code === 'functions/permission-denied' || code === 'permission-denied') return "Bu amal uchun ruxsat yo'q";
  if (code === 'functions/not-found') return 'Server funksiyasi topilmadi. Cloud Functions deploy qilinganini tekshiring';
  if (code === 'functions/internal' || code === 'functions/unknown') return "Server xatosi. Birozdan keyin qayta urinib ko'ring";
  if (code.startsWith('functions/') && e.message) return e.message;
  return "Kutilmagan xatolik yuz berdi. Qayta urinib ko'ring";
}
