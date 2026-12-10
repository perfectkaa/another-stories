# Another Stories — Reader

Situs pembaca statis (tanpa framework) untuk koleksi cerita di folder `stories/`.
A static, zero-dependency reader site for the stories in `stories/`.

## Fitur / Features
- Perpustakaan dengan pencarian, halaman cerita, dan mode baca.
- Tema terang / sepia / gelap, ukuran & jenis huruf, jarak baris.
- Progres baca tersimpan di `localStorage` ("Lanjutkan Bab N").
- Navigasi ← / → dan hash routing (`#/read/<slug>/<n>`) — deep link aman di GitHub Pages.

## Jalankan lokal / Run locally
```bash
npm run dev        # buat stories.json + server di http://localhost:3000 (tanpa dependensi)
```

## Deploy ke Vercel
1. Import repo di vercel.com → Framework Preset: **Other**.
2. Deploy. `vercel.json` sudah mengatur build (`node scripts/build-manifest.mjs`) dan output `.`.

## Deploy ke GitHub Pages
1. Repo **Settings → Pages → Source: GitHub Actions**.
2. Push ke `main`. Workflow `.github/workflows/pages.yml` membangun manifest dan men-deploy otomatis.

## Menambah cerita / Adding a story
1. Buat folder `stories/<Judul>/chapters/chapter-1.md`, `chapter-2.md`, …
2. (Opsional) `stories/<Judul>/meta.json`: `{ "genres": ["Drama"], "synopsis": "..." }`
3. Jalankan `node scripts/build-manifest.mjs` (atau cukup push — CI akan membangunnya).

## Testing / Pengujian

`npm test` menjalankan dua pengecekan / runs two checks:
- `scripts/smoke-test.mjs` — semua bab di `stories.json` ada dan ter-render bersih / every chapter exists and renders cleanly.
- `scripts/http-check.mjs` — menyalakan server lokal dan memastikan semua halaman, aset, dan URL bab (yang di-encode) mengembalikan 200 / starts the local server and checks every page, asset and encoded chapter URL returns 200.
