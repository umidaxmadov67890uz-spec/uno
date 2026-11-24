import { ArrowLeftRight, RefreshCw, ShieldCheck, Zap, Users, Hand, Lock, Trash2, Rewind, Dices } from 'lucide-react';
import { CUSTOM_KEYS } from '@engine';

/** 10 ta maxsus karta: nomi, qisqa ta'rif, to'liq qoida va ikonka. (Mexanika: functions/src/game/engine.js) */
export const CUSTOM_CARD_INFO = {
  swap: { name: 'Swap Hands', title: "Qo'llarni almashtirish", icon: ArrowLeftRight, short: "Raqib bilan barcha kartalaringizni almashtiring.", rule: "Boshqa o'yinchini tanlaysiz — ikkalangizning barcha kartalaringiz (soni bilan) almashadi. Oxirgi karta sifatida tashlab bo'lmaydi." },
  rotate: { name: 'Hand Rotation', title: "Qo'llarni aylantirish", icon: RefreshCw, short: "Hamma qo'lini keyingi o'yinchiga uzatadi.", rule: "Barcha o'yinchilar bir vaqtda qo'lidagi kartalarni o'yin yo'nalishi bo'yicha keyingi o'yinchiga beradi." },
  shield: { name: 'Shield', title: 'Himoya', icon: ShieldCheck, short: "Keyingi jarima hujumini bekor qiladi.", rule: "O'zingizga himoya o'rnatadi (hammaga ko'rinadi). +2, +4, Hammaga bittadan, Roulette yoki Card Steal hujumini bir marta bekor qiladi, so'ng sarflanadi. UNO jarimasiga qarshi ishlamaydi." },
  double: { name: 'Double Turn', title: 'Ikki karra navbat', icon: Zap, short: "Yana bir marta navbat olasiz.", rule: "Bitta qo'shimcha navbat. Qo'shimcha navbatda yana Double Turn tashlansa, yangi navbat berilmaydi (cheksiz zanjir yo'q)." },
  drawall: { name: 'Everyone Draw 1', title: 'Hammaga bittadan', icon: Users, short: "Boshqa hamma bittadan karta oladi.", rule: "Siz tashqari barcha o'yinchilar 1 tadan karta oladi (navbati o'tkazilmaydi). Himoyalangan o'yinchi olmaydi." },
  steal: { name: 'Card Steal', title: "Karta o'g'irlash", icon: Hand, short: "Raqibdan tasodifiy 1 ta karta olasiz.", rule: "Raqibni tanlaysiz; server uning qo'lidan tasodifiy kartani sizga beradi. Qaysi karta ekanini tanlay olmaysiz va boshqalar ko'rmaydi." },
  lock: { name: 'Color Lock', title: 'Rangni bloklash', icon: Lock, short: "Keyingi o'yinchi tanlangan rangni tashlay olmaydi.", rule: "Rang tanlaysiz. Keyingi o'yinchi o'z navbatida shu rangdagi kartani tashlay olmaydi (Wild bundan mustasno). Faqat bitta navbat uchun." },
  discard2: { name: 'Discard Two', title: 'Ikkita kartadan qutulish', icon: Trash2, short: "Faol rangdagi yana 2 tagacha kartani tashlaysiz.", rule: "Faol rangga mos ko'pi bilan 2 ta qo'shimcha karta (effektsiz) tashlaysiz. Mos karta bo'lmasa yoki xohlamasangiz, navbat o'tadi." },
  revskip: { name: 'Reverse Skip', title: "Yo'nalish + o'tkazish", icon: Rewind, short: "Yo'nalishni o'zgartiradi va keyingini o'tkazadi.", rule: "O'yin yo'nalishi teskari bo'ladi va yangi yo'nalishdagi keyingi o'yinchining navbati o'tkazib yuboriladi (2 kishida navbat sizga qaytadi)." },
  roulette: { name: 'Wild Roulette', title: 'Tasodifiy jarima', icon: Dices, short: "Rang tanlang; keyingi 1–4 ta karta oladi.", rule: "Yangi rang tanlaysiz. Keyingi o'yinchi serverda tasodifiy tanlangan 1–4 ta karta oladi va navbati o'tkazib yuboriladi." },
};
export const CUSTOM_LIST = CUSTOM_KEYS.map((key) => ({ key, ...CUSTOM_CARD_INFO[key] }));
