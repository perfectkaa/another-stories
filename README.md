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
node scripts/build-manifest.mjs   # buat stories.json
npx serve .                       # atau: python3 -m http.server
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

Jalankan `npm test` untuk memverifikasi bahwa semua 144 bab terdaftar di `stories.json`, file-nya ada, dan ter-render bersih (tanpa tag script atau placeholder yang bocor). Server lokal tidak wajib untuk tes ini.

Run `npm test` to verify all 144 chapters are listed in `stories.json`, exist on disk, and render cleanly (no script tags or leaked placeholders). A local server is not required for this test.
