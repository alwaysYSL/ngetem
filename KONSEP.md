# Ngetem: Puzzle Angkot (konsep v0.2)

Game puzzle kasual gratis untuk Android, bergaya 3D low poly. Mekanik "bus jam"
yang sudah terbukti laku (Bus Fever Party, top 5 unduhan dunia Nov 2026),
dibungkus budaya angkot Indonesia.

## Aturan inti

1. Parkiran berisi angkot yang menghadap ke satu arah (ditunjukkan panah di atap).
2. Pemain mengetuk angkot. Angkot hanya bisa keluar kalau jalan di depannya kosong
   sampai tepi parkiran. Kalau terhalang, angkot maju sedikit, menabrak, lalu
   klakson "tin tin".
3. Angkot yang keluar memutar lewat jalan keliling lalu masuk ke **jalur ngetem**
   (5 jalur, jalur ke-6 dibuka lewat iklan).
4. Penumpang terdepan naik otomatis ke angkot di jalur ngetem yang warnanya sama
   dengan baju penumpang.
5. Angkot penuh (8 penumpang) langsung berangkat dan jalurnya kosong lagi.
6. **Menang:** semua penumpang terangkut ("SETORAN LUNAS!").
   **Kalah:** semua jalur terisi dan penumpang terdepan tidak punya angkot yang
   warnanya sama ("MACET TOTAL!").

## Enam jenis angkot

Setiap jenis punya warna **dan** siluet atap berbeda, jadi tetap bisa dibedakan
oleh pemain buta warna.

| Angkot | Asal | Ciri khas |
|---|---|---|
| Si Biru | Jakarta | Papan trayek "M01" di atap, strip putih-oranye, bumper krom |
| Si Hijau | Bogor | Rak atap dari pipa, "tanduk" krom di depan |
| Si Merah | Padang | Full stiker, spoiler besar, velg krom besar, terompet klakson, lampu sorot, lampu bawah biru |
| Si Kuning | Kampus | Dua warna kuning-hijau, rak atap berisi koper/ransel/kardus, tangga belakang |
| Si Oranye | Pasar | Atap penuh karung beras, keranjang sayur, pisang, tali pengikat; penahan lumpur |
| Si Ungu | Malam | Kaca gelap, kotak sound system di atap, lampu neon ungu dan biru |

## Level

- 30 level, 6 kota (5 level per kota): Jakarta, Bogor, Bandung, Yogyakarta,
  Surabaya, Padang. Tiap kota punya nama terminal sendiri.
- Ukuran parkiran naik dari 4x4 (3 angkot) sampai 7x9 (23 angkot).
- Jenis angkot bertambah bertahap dari 2 sampai 6.
- Level 10, 15, 20, 25, 30 adalah **level sulit**.
- Semua level dijamin bisa diselesaikan (diuji otomatis). Kesulitan disetel
  dengan pemain simulasi, lihat README.

## Monetisasi (game tetap gratis, belum ada di prototipe)

1. **Iklan rewarded (utama, pemain memilih sendiri):** +1 jalur saat gagal
   (tombolnya sudah ada di prototipe, sementara gratis), x3 koin setelah menang,
   booster gratis.
2. **Iklan interstitial (dibatasi):** mulai level 10, maksimal 1 kali per 3 level,
   tidak pernah di tengah permainan.
3. **Pembelian opsional:** "Hapus iklan paksa" (sekali bayar) dan skin angkot.

## Sumber viral

- Tema yang langsung dikenali: angkot ngetem, terminal, angkot Padang full
  stiker, angkot pasar penuh karung.
- Gameplay bisa dimengerti dari video 5 detik, cocok untuk TikTok dan Reels.
- Rencana: tombol "bagikan replay", event musiman (mudik Lebaran, 17 Agustus).

## Sudah ada di prototipe v0.1

Gameplay inti 3D, 30 level, 6 model angkot, 5 variasi penumpang, garasi untuk
melihat semua angkot, menu, pilih level, simpan progres, layar menang/kalah,
+1 jalur saat kalah, suara sintetis, petunjuk di level 1–2.

## Belum ada (tahap berikutnya)

Booster (Kenek, Klakson, Derek), koin dan toko skin, iklan (AdMob), suara asli
(klakson, kenek teriak), musik, efek partikel, versi APK Android.
