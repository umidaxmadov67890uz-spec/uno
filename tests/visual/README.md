# Vizual / responsive / animatsiya sinovlari (ixtiyoriy, Python + Playwright)

Bu sinovlar Firebase'siz, dev-only `/__preview` sahifasi (`src/preview/Preview.jsx`) orqali ishlaydi.

```powershell
pip install playwright ; python -m playwright install chromium
npm run dev -- --port 5199          # bir terminalda
python tests/visual/responsive.py   # boshqa terminalda: 9 ta kenglik x 10 ta ko'rinish (gorizontal scroll, ekrandan chiqish)
python tests/visual/functional.py   # formalar, modallar, tema, Custom Cards, boshqaruv
python tests/visual/animations.py   # karta uchishi, e'lonlar, challenge, g'olib oynasi
```
(Skriptlardagi `/tmp/shots` yo'lini Windows uchun o'zgartiring.)
