# Quatvelope 🍊🧧

Web app pembagian **angpao Imlek digital** interaktif berbasis 3D (Three.js + Vite + Node.js 24 + Express + SQLite).

Penerima login memakai ID & password, menggoyang HP untuk menjatuhkan jeruk dari pohon emas di atas pot **Yuanbao Caishen**, memilih 1 jeruk, memutar 360°, lalu menarik dengan **2 jari ke arah berlawanan** untuk membelah jeruk dan membuka gulungan ucapan Imlek beserta link **ShopeePay THR**.

## Fitur Utama

- **Pohon Kumquat Emas 3D & Pot Yuanbao Caishen:** batang dan cabang emas bertekstur, daun hijau giok, relief awan 祥云 3D, tumpukan koin/emas, lentera menyala, koin berkilau, dan hujan konfeti emas/merah.
- **Suasana Malam & Kembang Api:** mode malam permanen dengan gerbang bulan, chunlian merah-emas, kembang api meluncur dan meledak di langit, serta efek suara (ambient taman, daun bergoyang, jeruk mendarat, ledakan kembang api, magic reveal, dan kertas gulungan).
- **Sensor Goyang HP & Multi-Drop:** goyangan fisik kuat dengan durasi acak menjatuhkan hingga 5 jeruk sesuai sisa jeruk yang belum diklaim.
- **Lootbox 3D:** pilih 1 jeruk jatuh, zoom-in dengan tekstur pori kulit jeruk realistis, putar 360° dengan 1 jari, lalu belah dengan tarikan 2 jari.
- **1x Klaim THR + Main Nonstop:** tiap akun maksimal 1x klaim link ShopeePay THR (mode **Fixed** mendapat jeruk emas glowing & gulungan spesial; mode **RNG** mengambil acak dari pool link admin). Setelah klaim, user tetap bisa menggoyang pohon terus untuk mendapatkan ramalan hoki Imlek.
- **Panel Admin (`/admin`):** kelola akun penerima (Fixed/RNG), tombol **Salin Undangan**, reset klaim, kelola pool link RNG (single/bulk paste + kuota), dan daftar ucapan Imlek.

## Menjalankan Secara Lokal

Prasyarat: **Node.js >= 24** (menggunakan `node:sqlite` bawaan).

```sh
npm install
cp .env.example .env
```

> **Penting:** Ubah `ADMIN_PASSWORD` di file `.env` sebelum menjalankan server publik.

### Mode Production (direkomendasikan untuk ngrok)

```sh
npm run serve
```

Di terminal lain, buka tunnel HTTPS agar sensor gerak di HP berfungsi:

```sh
ngrok http 3001
```

### Mode Development

```sh
npm run dev
```

- Halaman penerima: `http://localhost:5173` (atau `http://localhost:3001` saat production)
- Panel admin: `/admin`

## Perintah Tersedia

- `npm run dev` — jalankan server Express + Vite dev server
- `npm run serve` — type-check, build, lalu jalankan server production di port `3001`
- `npm run check` — pemeriksaan TypeScript (`tsc --noEmit`)
- `npm test` — jalankan tes integrasi API (Vitest)
- `npm run build` — build frontend ke `dist/client`

## Kredit

Fondasi visual 3D pohon, courtyard moon gate, dan efek kembang api diadaptasi dari [YuLiangGoh/huat-tree](https://github.com/YuLiangGoh/huat-tree) (lisensi MIT, disertakan di [`public/huat-tree-LICENSE.txt`](public/huat-tree-LICENSE.txt)).
