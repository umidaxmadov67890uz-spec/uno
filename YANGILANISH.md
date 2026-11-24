# UNO Multiplayer — v2 yangilanish qo'llanmasi

> Bu hujjat: (1) arxitektura xulosasi, (2) o'zgarishlar hisoboti, (3) Windows PowerShell'da yangilash tartibi.

## 1. Mavjud arxitektura (o'zgartirilmadi)

| Qatlam | Qayerda | Vazifasi |
|---|---|---|
| Frontend | `src/` (React + Vite + Tailwind 4 + Framer Motion) | UI; Firestore'ni real vaqtda tinglaydi |
| Brauzer -> server | `src/services/game/api.js` | Buyruqni `actions` kolleksiyasiga yozadi va natijani kutadi (15 s) |
| Backend ("Hakam") | `functions/local-server.js` | `actions` ni tinglaydi, Admin SDK (`serviceAccountKey.json`) bilan bajaradi |
| Buyruqlar mantiqi | `functions/src/server/commands.js` (**yangi modul**) | Avval `local-server.js` ichida edi; test qilish uchun ajratildi, xatti-harakat bir xil |
| O'yin qoidalari | `functions/src/game/engine.js` | Sof funksiyalar; frontend ham (`@engine`) shuni ishlatadi |
| Ma'lumotlar | Firestore: `users`, `games` (+`hands/{uid}` yopiq qo'l, `secret/engine` deste), `gameHistory`, `roomCodes`, `actions` | |
| Xavfsizlik | `firebase/firestore.rules` | Klient o'yin holatini yoza olmaydi; qo'l faqat egasiga |

`functions/src/index.js` (Cloud Functions varianti) **ishlatilmaydi va o'zgartirilmadi** (Blaze tarifi kerak). `src/routes/game/api.js` yo'q — haqiqiy fayl `src/services/game/api.js`.

## 2. Qaysi jarayonni qayta ishga tushirish kerak?

| Jarayon | Qayta ishga tushirish? | Sabab |
|---|---|---|
| `npm run dev` (Vite) | **Ha** | yangi kutubxona (`react-icons`), `vite.config.js` (alias `@shared`), yangi fayllar |
| `functions/local-server.js` | **Ha** | backend o'zgardi (yangi buyruqlar, maxsus kartalar, server taymeri) |
| Firestore Security Rules | **Deploy kerak** | `avatarColor` va `settings` ni profilga yozish uchun |
| Firebase Cloud Functions | Yo'q | ishlatilmaydi, o'zgarmagan |
| Firebase Hosting | Faqat saytni internetga chiqarmoqchi bo'lsangiz | `npm run build` + `firebase deploy --only hosting` |
| Firestore indekslari | Yo'q | so'rovlar o'zgarmagan |
| Firebase Console | Yangi sozlama kerak emas | Auth provayderlari va Firestore o'zgarmagan |

Mavjud ma'lumotlar (foydalanuvchilar, xonalar, tarix) o'chirilmaydi. Eski profil birinchi kirishda barqaror avatar rangini oladi; eski xonalar `customCards` siz ham ishlaydi.

## 3. Windows PowerShell — yangilash

Quyida `C:\Loyihalar\uno` — hozirgi ishlayotgan loyihangiz papkasi (o'zingiznikiga almashtiring).

**1-terminal (hozir ishlayotgan serverni to'xtatish):** `node functions/local-server.js` ishlayotgan oynada `Ctrl + C`. Vite (`npm run dev`) oynasida ham `Ctrl + C`.

**2-terminal — fayllarni almashtirish (zaxira bilan):**
```powershell
cd C:\Loyihalar
Copy-Item -Recurse .\uno .\uno_zaxira                       # 1) zaxira nusxa
Expand-Archive -Path "$HOME\Downloads\uno-multiplayer-v2.zip" -DestinationPath .\uno_v2 -Force
# 2) yangi fayllarni ustiga ko'chirish. .env, serviceAccountKey.json, .firebase va node_modules TEGILMAYDI:
robocopy .\uno_v2\uno .\uno /E /XF .env serviceAccountKey.json /XD node_modules .firebase
cd .\uno
npm install                                                  # react-icons o'rnatiladi
```
(ZIP ichida `.env`, `serviceAccountKey.json` va `.firebase` ataylab **yo'q** — sizning haqiqiy fayllaringiz o'z joyida qoladi.)

**Firebase qoidalarini yuborish (bir marta):**
```powershell
firebase deploy --only firestore:rules
```

**Serverlarni ishga tushirish:**
```powershell
# 1-oyna (Hakam serveri — backend):
cd C:\Loyihalar\uno
npm run server            # yoki: node functions/local-server.js

# 2-oyna (frontend):
cd C:\Loyihalar\uno
npm run dev
```

**Tekshirish (ixtiyoriy):**
```powershell
npm test                  # engine + server testlari (Firebase kerak emas)
npm run build             # dist/ yangilanadi
```

**Internetga chiqarish (ixtiyoriy):**
```powershell
npm run build
firebase deploy --only hosting
```
Eslatma: o'yin faqat `local-server.js` ishlab turgan kompyuter yoqiq bo'lganda ishlaydi (avvalgidek).

## 4. Fon rasmlari

`public/images/` papkasiga joylang (hozir faqat `README.txt` bor; rasm bo'lmasa gradient fon ishlaydi):

- `public/images/login-bg.jpg` — Login/Register
- `public/images/dashboard-bg.jpg` — Dashboard

Keyin: `npm run build` (yoki dev rejimida avtomatik).

## 5. Yangi maxsus kartalar (hammasi standart holatda O'CHIQ)

Xona yaratishda **Custom Cards** yoqiladi; Sozlamalar -> Kartalar da sevimlilar boshlang'ich tanlov bo'ladi. O'yin boshlangach ro'yxat o'zgarmaydi. Barcha mexanika `engine.js` da, server tekshiradi.

| Karta | Rangi/turi | Effekt va qoidalar |
|---|---|---|
| **Swap Hands** | rangli, 2 ta | Raqibni tanlaysiz — qo'llar (soni bilan) almashadi. O'zini tanlab bo'lmaydi; oxirgi karta sifatida tashlab bo'lmaydi. Navbat keyingiga. |
| **Hand Rotation** | rangli, 2 ta | Hamma qo'lini o'yin yo'nalishi bo'yicha keyingiga uzatadi (atomar). Navbat keyingiga. |
| **Shield** | rangli, 4 ta | O'zingizga himoya (hammaga ko'rinadi). +2, +4, Hammaga 1 tadan, Roulette, Card Steal hujumlarining **birinchisini** bekor qiladi (karta olmaysiz, navbat o'tkazilishi saqlanadi), so'ng sarflanadi. Wild +4 da e'tiroz bosqichi ham o'tkazib yuboriladi. UNO jarimasi, o'zi karta olishi va +4 e'tiroz jarimasiga qarshi **ishlamaydi**. Bittadan ortiq bo'lmaydi. |
| **Double Turn** | rangli, 4 ta | Yana bitta navbat. Qo'shimcha navbatda yana Double Turn tashlansa — yangi navbat yo'q (zanjir yo'q). |
| **Everyone Draw 1** | rangli, 2 ta | Boshqa hamma 1 tadan oladi (navbati o'tkazilmaydi); himoyalanganlar olmaydi. |
| **Card Steal** | rangli, 2 ta | Raqibni tanlaysiz; **server** uning qo'lidan tasodifiy kartani sizga beradi (qaysi ekanini boshqalar ko'rmaydi). |
| **Color Lock** | rangli, 4 ta | Rang tanlaysiz; keyingi o'yinchi o'z navbatida shu rangdagi kartani tashlay olmaydi (Wild mumkin). Mos karta bo'lmasa karta oladi. Faqat bitta navbat. |
| **Discard Two** | rangli, 4 ta | Faol rangdagi yana ko'pi bilan 2 ta karta (effektsiz) tashlaysiz; xohlamasangiz "Tayyor". G'alaba hamma effektdan keyin tekshiriladi. |
| **Reverse Skip** | rangli, 4 ta | Yo'nalish teskari + yangi yo'nalishdagi keyingi o'tkaziladi (2 kishida navbat o'zingizga qaytadi). |
| **Wild Roulette** | wild, 2 ta | Rang tanlaysiz; keyingi o'yinchi server tanlagan 1–4 ta karta oladi va navbati o'tkaziladi. |

## 6. Xona egasi boshqaruvi

Game Controls (yuqori o'ng): **Pause / Resume / End Game / Room Info**. Pauza serverda saqlanadi: taymer to'xtaydi, harakatlar rad etiladi, davom ettirilganda qolgan vaqt tiklanadi. **End Game**: g'olib yo'q, `status: 'ended'`, tarixga "tugatilgan" deb yoziladi, **statistika o'zgarmaydi**. Barchasi serverda `NOT_HOST` bilan tekshiriladi.

## 7. Taymer (server nazoratida)

`local-server.js` o'yin muddatlarini (faqat o'zgarishlarni tinglab, o'qish kvotasini tejab) kuzatadi va muddat o'tganda `autoMove` ni o'zi bajaradi. Brauzer soatiga ishonilmaydi: mijoz `time` buyrug'i bilan server soatiga moslashadi (har 60 s). Pauzadagi o'yinlarga tegilmaydi.

## 8. Ma'lumotlar bazasi o'zgarishlari (orqaga moslik bilan)

- `users`: `avatarColor` (yangi akkaunt: tasodifiy; eski: birinchi kirishda barqaror), `settings` {`themeMode`, `customTheme`, `favoriteCards`}.
- `games`: `settings.customCards`, `customCards`, `paused`, `pausedRemaining`, `shields`, `lock`, `pendingDiscard`, `extraTurn`, `serverTime`, `endedBy`, `endedEarly`; `players[].avatarColor`. Yo'q bo'lsa default qiymatlar ishlatiladi.
- `gameHistory`: `endedEarly`, `endedBy`, `winnerId: null` (tugatilgan o'yinlar).
- `actions`: qayta ishlanganlari 10 daqiqadan keyin avtomatik tozalanadi.
- Rules: `users` yangilanishida `avatarColor` (12 ta ruxsat etilgan qiymat) va `settings` (qat'iy kalitlar) qo'shildi; qolgan hamma qoidalar (siz o'zgartirgan `actions` bloki ham) saqlandi.
