# Ngetem: Puzzle Angkot

Prototipe game puzzle 3D bergaya mainan tentang angkot yang ngetem di terminal.
Konsep lengkap ada di [KONSEP.md](KONSEP.md).

## Teknologi

- **Three.js** (WebGL), JavaScript murni tanpa bundler. Library disalin ke
  `vendor/` supaya game bisa langsung dijalankan sebagai file statis.
- Semua model 3D dan tekstur dibuat lewat kode (`src/render/`), tanpa file aset.
  Tiap model digabung per material (doff, cat mengilap, kaca, lampu) supaya
  ringan di HP.
- Seluruh UI (menu, HUD, tombol, popup) digambar di canvas WebGL (`src/ui/`),
  tanpa elemen HTML. Font: Baloo 2 (lisensi OFL), disalin ke `vendor/fonts/`.
- Performa: tiap angkot satu draw call, semua orang satu `BatchedMesh`, peta
  bayangan hanya dihitung ulang saat angkot bergerak, 30 fps saat diam, dan
  resolusi turun otomatis di HP yang lambat.
- Rencana rilis Android: dibungkus dengan Capacitor, iklan lewat plugin AdMob.

## Menjalankan

Game harus dibuka lewat server HTTP (bukan `file://`) karena memakai ES module.

```bash
npm install        # sekali saja, untuk tes dan menyalin three.js + font (npm run vendor)
npx serve .        # atau: python3 -m http.server 8080
```

Lalu buka `http://localhost:8080` (atau alamat dari `serve`). Di GitHub Pages,
cukup aktifkan Pages untuk branch utama; tidak ada langkah build.

Parameter URL untuk pengembangan:

| Parameter | Fungsi |
|---|---|
| `?level=12` | Langsung masuk ke level 12 |
| `?screen=garage` | Buka garasi |
| `?debug=1` | Aktifkan `window.__ngetem` untuk pengujian otomatis |

`dev/preview-angkot.html` menampilkan keenam angkot sekaligus
(`?view=34`, `?view=top`, `?view=back`, `?view=side`) atau semua variasi orang
(`?what=orang`).

## Tes

```bash
npm test
```

Tes memeriksa bahwa ke-30 level valid, bisa diselesaikan dengan 5 jalur,
deterministik, dan kesulitannya naik.

## Menyetel kesulitan level

Level dibuat oleh generator (`src/game/levels.js`) dari seed. Seed tiap level
dipilih oleh `scripts/tune-levels.mjs`: skrip ini mencoba 16 seed per level,
memainkan masing-masing 60 kali dengan pemain simulasi, lalu memilih seed yang
peluang menangnya paling dekat dengan target. Hasilnya disimpan di
`src/game/level-seeds.js`.

Jalankan ulang setelah mengubah aturan atau parameter level:

```bash
node scripts/tune-levels.mjs
npm test
```

## Struktur

```
index.html, css/        halaman berisi satu canvas
src/ui/                 UI game: lapisan sprite (layer.js), gambar (art.js),
                        isi tiap layar (screens.js)
src/main.js             pengendali game: scene, input, animasi, alur layar
src/game/               logika murni (tanpa grafik), bisa diuji di Node
  state.js              aturan: angkot keluar, slot, boarding, menang/kalah
  levels.js             generator level + parameter kesulitan
  solver.js             pemain simulasi untuk tes dan penyetelan
  types.js              katalog 6 jenis angkot
src/render/             model 3D dan dunia
  kit.js                pembuat model: kotak membulat, loft, penggabung mesh
  stage.js              renderer, cahaya, pantulan langit
  textures.js           tekstur canvas: aspal, ubin, rumput, papan teks
  angkot.js             model 6 angkot
  people.js             model penumpang dan orang lalu lalang
  props.js              pohon, palem, gerobak, motor, bangku, lampu, dll.
  world.js              parkiran, jalan, gedung terminal, penataan dekorasi
  layout.js             koordinat dan rute
tests/                  tes logika (node --test)
scripts/                penyetel level, penyalin three.js
dev/                    halaman pratinjau model
docs/                   gambar referensi desain dan tangkapan layar
docs/mockup-2d-v0/      mockup 2D awal (nama lama "Angkot Jam")
```
