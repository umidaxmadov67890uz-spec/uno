# 🃏 UNO Online — Multiplayer UNO (React + Firebase)

> **v3 yangilanishi:** backend endi kompyuteringizga bog'liq emas — bepul serverless funksiya (`api/command.js`, Vercel). Joylashtirish, sozlash va limitlar uchun **[YANGILANISH.md](./YANGILANISH.md)** ning 0-bo'limiga qarang. (Bu README'dagi Cloud Functions bo'limlari ixtiyoriy Blaze-variantga tegishli va ishlatilmaydi; `firebase deploy` o'rniga `npm run deploy` ishlating — u faqat hosting va qoidalarni yuboradi, pullik xizmat talab qilmaydi.)


Haqiqiy vaqt rejimida 2–4 kishi internet orqali o'ynaydigan UNO. Barcha o'yin qoidalari **serverda** (Cloud Functions) tekshiriladi; har bir o'yinchi faqat **o'z kartalarini** ko'ra oladi.

## 1. Loyiha haqida
- Ro'yxatdan o'tish, email/parol va Google orqali kirish, parolni tiklash, profil va statistika
- Xona yaratish (public/private), xona kodi, xonalarni qidirish, lobby (tayyorlik, chiqarish, sozlamalar)
- To'liq UNO: raqamli, Skip, Reverse, +2, Wild, Wild +4 (challenge bilan), UNO tugmasi va jarima, navbat vaqti
- Dark/light mode, animatsiyalar (`prefers-reduced-motion` hisobga olingan), mobil uchun moslashtirilgan

## 2. Texnologiyalar
React 18, Vite, Tailwind CSS 4, React Router 6, Framer Motion, Lucide, Zustand, React Hook Form + Zod,
Firebase Auth, Cloud Firestore, Cloud Functions (2-avlod, Node 20), Firestore Security Rules. (JavaScript, ESM.)

## 3. Papka strukturasi
```
src/                    frontend (components, pages, hooks, context, services, store, utils, constants, styles)
functions/src/index.js  Cloud Functions (xona va o'yin harakatlari, tranzaksiyalar)
functions/src/game/engine.js   UNO Game Engine (sof funksiyalar; frontend ham ishlatadi: alias @engine)
functions/tests/        Game Engine unit testlari
firebase/               firestore.rules, firestore.indexes.json
tests/rules.test.js     Security Rules testlari (Emulator kerak)
```

## 4. Xavfsizlik modeli
| Ma'lumot | Qayerda | Kim o'qiydi |
|---|---|---|
| Stol holati (yuqoridagi karta, navbat, o'yinchilar, kartalar soni) | `games/{id}` | a'zolar (public xonani hamma) |
| Qo'l | `games/{id}/hands/{uid}` | faqat egasi |
| Deste + barcha qo'llar | `games/{id}/secret/engine` | hech kim (faqat Admin SDK) |
| Statistika, tarix | `users`, `gameHistory` | faqat server yozadi |

Klient Firestore'ga o'yin ma'lumotini **yoza olmaydi**; hamma harakat `gameAction` funksiyasi orqali, Firestore tranzaksiyasi ichida bajariladi (bir vaqtdagi ikki harakat to'qnashmaydi).

## 5. Kerakli dasturlar
- **Node.js 20** (LTS) va npm — https://nodejs.org
- Firebase CLI: `npm i -g firebase-tools` (yoki loyiha ichidagi `npx firebase`)
- Emulator uchun **Java 17+** (ixtiyoriy, faqat lokal sinov uchun)
- Cloud Functions deploy qilish uchun Firebase **Blaze (pay-as-you-go)** tarifi kerak (kichik hajmda bepul kvota ichida qoladi)

## 6. Firebase loyihasini yaratish
1. https://console.firebase.google.com → **Add project** → nom bering → Create.
2. **Project settings → General → Your apps → Web (`</>`)** → ilova nomini kiriting → **Register app**.
3. Chiqqan `firebaseConfig` qiymatlarini keyingi qadamlarda `.env` ga ko'chirasiz.

## 7. Authentication
**Build → Authentication → Get started → Sign-in method**: **Email/Password** ni yoqing.

## 8. Google Authentication
Shu yerda **Google** → Enable → qo'llab-quvvatlash emailini tanlang → Save.
Deploy qilgandan keyin **Authentication → Settings → Authorized domains** ga o'z domeningiz qo'shilganini tekshiring (`*.web.app` avtomatik bor).

## 9. Firestore Database
**Build → Firestore Database → Create database** → Production mode → hududni tanlang → Enable.

## 10. Security Rules va indekslar
```bash
firebase login
firebase use --add          # yaratgan loyihangizni tanlang
firebase deploy --only firestore
```
Bu `firebase/firestore.rules` va `firebase/firestore.indexes.json` ni joylaydi. (Indekslar qurilishi bir necha daqiqa olishi mumkin.)

## 11. Cloud Functions
```bash
cd functions && npm install && cd ..
firebase deploy --only functions
```
Funksiyalar hududi: `us-central1` (o'zgartirsangiz `functions/src/index.js` dagi `REGION` va `src/services/firebase/firebase.js` dagi `getFunctions(app, '...')` ni ham o'zgartiring).

## 12–13. Firebase konfiguratsiyasi va `.env`
```bash
cp .env.example .env
```
`.env` ni oching va 6-qadamdagi qiymatlar bilan to'ldiring (`VITE_FIREBASE_API_KEY` va hokazo). `.env` `.gitignore` da — GitHub'ga ketmaydi. Admin SDK kalitlari frontendda umuman ishlatilmaydi.

## 14. Lokal ishga tushirish
```bash
npm install
npm run dev            # http://localhost:5173
```
**Emulator bilan (Firebase hisobisiz):** `.env` da `VITE_USE_EMULATORS=true`, so'ng ikkita terminalda:
```bash
npm run emulators      # Auth, Firestore, Functions
npm run dev
```
Google kirish emulatorda test akkaunt oynasi bilan ishlaydi.

## 15. Deploy
```bash
npm run build
firebase deploy        # firestore + functions + hosting
```

## Testlar
```bash
npm test               # Game Engine unit testlari (Java/Emulator shart emas)
npm run test:rules     # Security Rules testlari (Emulator + Java kerak)
```

## Ma'lum cheklovlar
- O'yinchining "oflayn" bo'lishi alohida aniqlanmaydi: u navbat vaqti tugagach avtomatik harakat qiladi (navbat vaqtini "Cheksiz" qilmang).
- Wild +4 oxirgi karta bo'lsa, o'yin darhol tugaydi (e'tiroz bosqichisiz).
- Auth, xona yaratish/qo'shilish va real-time oqimlari uchun avtomatik E2E testlar yozilmagan; ularni Emulator bilan qo'lda sinab ko'ring.
