// Katalog jenis angkot. Warna dipakai untuk mencocokkan penumpang,
// tapi tiap jenis juga punya siluet atap yang berbeda supaya tetap
// bisa dibedakan oleh pemain buta warna.
export const ANGKOT_TYPES = [
  {
    id: "biru",
    name: "Si Biru",
    origin: "Jakarta",
    code: "M01",
    body: 0x2f7fe0,
    trait: "Papan trayek di atap, strip putih-oranye, bumper krom",
  },
  {
    id: "hijau",
    name: "Si Hijau",
    origin: "Bogor",
    code: "02",
    body: 0x22a04b,
    trait: "Rak atap dari pipa, tanduk krom di depan",
  },
  {
    id: "merah",
    name: "Si Merah",
    origin: "Padang",
    code: "PDG",
    body: 0xe0323f,
    trait: "Full stiker, spoiler besar, velg krom, terompet klakson, lampu bawah",
  },
  {
    id: "kuning",
    name: "Si Kuning",
    origin: "Kampus",
    code: "K12",
    body: 0xf7c21b,
    trait: "Dua warna kuning-hijau, rak atap berisi tas, tangga belakang",
  },
  {
    id: "oranye",
    name: "Si Oranye",
    origin: "Pasar",
    code: "PSR",
    body: 0xf57c1f,
    trait: "Atap penuh karung, keranjang sayur, dan pisang; penahan lumpur",
  },
  {
    id: "ungu",
    name: "Si Ungu",
    origin: "Malam",
    code: "MLM",
    body: 0x8a3fe0,
    trait: "Kaca gelap, kotak sound system di atap, lampu neon bawah",
  },
];

export const TYPE_COUNT = ANGKOT_TYPES.length;
