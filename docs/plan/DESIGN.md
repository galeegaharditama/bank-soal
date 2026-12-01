# DESIGN.md: Bank Soal SD

Arah desain: **ruang kelas tenang**. Satu warna aksen (hijau tinta), kertas netral
hangat, tipografi yang naik-turun dengan jelas, banyak ruang kosong, tanpa gradien,
tanpa maskot, tanpa animasi yang memperlambat. Menarik karena rapi dan mudah dibaca,
bukan karena hiasan.

Dokumen ini menggantikan semua warna, ukuran huruf dan jarak yang ditulis langsung di
`src/presentation/style.css`. Kalau ada nilai di luar token di bawah, itu bug.

Dua audiens, dua shell, satu sistem visual:

| Shell | Halaman | Pemakai | Alat | Baseline |
|---|---|---|---|---|
| Guru | `index.html`, `taxonomy.html` | guru di laptop/tablet | mouse + keyboard | 1280 px |
| Siswa | `quiz.html` | anak SD di HP, kadang dibantu orang tua | jempol | 390 px |

---

## 1. Token

Semua di `:root` `style.css`. Nama lama dipertahankan supaya diff tetap kecil.

```css
:root {
  /* permukaan & teks */
  --bg: #f7f6f3;          /* kertas hangat, bukan abu biru */
  --card: #ffffff;
  --tint: #f3f2ee;        /* isian sekunder: chip, kolom nomor, tombol netral */
  --tint-hover: #ecebe6;
  --text: #1b1f23;
  --muted: #5f6b70;       /* 5.08:1 di atas --bg, 5.49:1 di atas --card */
  --border: #e5e3dd;
  --border-strong: #c9c7c0; /* hanya untuk kotak centang & garis fokus */

  /* aksen */
  --accent: #1f6f4a;      /* 6.12:1 dengan putih */
  --accent-hover: #185a3c;
  --accent-soft: #e7f1ec;
  --accent-ink: #175c3c;  /* teks di atas --accent-soft, 6.91:1 */
  --success: var(--accent);
  --success-soft: var(--accent-soft);

  /* status */
  --danger: #b3261e;      /* 6.54:1 */
  --danger-soft: #fdeceb;
  --warning: #8a5300;
  --warning-soft: #fff7e6;
  --info: #1f5f8b;
  --info-soft: #eaf2f8;

  /* bentuk */
  --radius: 14px;         /* kartu, dialog */
  --radius-sm: 10px;      /* tombol, input, opsi */
  --ring: 0 0 0 3px rgba(31, 111, 74, 0.18);
  --shadow: 0 1px 2px rgba(27, 31, 35, 0.04), 0 12px 32px rgba(27, 31, 35, 0.10);

  /* ukuran & jarak */
  --tap: 48px;            /* siswa, dan semua tombol primer/sekunder */
  --tap-sm: 40px;         /* aksi baris di layar guru */
  --measure: 640px;       /* teks panjang, hasil latihan */
  --wide: 1120px;         /* daftar soal di layar guru */
  --font-sans: "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
}
```

Aturan pakai:
- Hijau = aksi dan status baik. Merah = hapus dan salah. **Tidak ada warna lain** untuk
  menandai sesuatu yang penting. Status tidak pernah hanya warna: selalu ada kata.
- `--accent-soft` hanya untuk latar terpilih/aktif, tidak pernah untuk teks.
- `#eef0f3`, `#fafbfc`, `#d5d9df`, `#f7f8fa`, `#e4e7ec`, `#9fd0b8`, `rgba(16,20,24,...)` di
  CSS lama diganti token di atas.

## 2. Tipografi

Satu keluarga huruf: **Plus Jakarta Sans** (400/500/600/700) dari Google Fonts,
`display=swap`, jatuh ke `system-ui`. Kalau suatu saat mau nol permintaan jaringan,
self-host `woff2`-nya; jangan ganti ke font kedua.

```html
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap">
```

| Token | px / line-height | Dipakai untuk |
|---|---|---|
| `--text-xs` | 12 / 16, 600, uppercase, `letter-spacing: .06em` | label kolom, badge |
| `--text-sm` | 13 / 20 | meta soal, keterangan, bantuan |
| `--text-base` | 16 / 26 | isi, label form |
| `--text-md` | 18 / 28 | judul kartu, judul dialog |
| `--text-lg` | 22 / 30 | judul bagian |
| `--text-xl` | 28 / 34, 700, `letter-spacing: -0.02em` | judul halaman |
| `--text-score` | 40 / 44, 700, `tabular-nums` | skor hasil |

- Judul: 600-700, `letter-spacing: -0.01em`. Jangan 400.
- Angka yang dibandingkan (skor, "3 dari 5", nomor soal): `font-variant-numeric: tabular-nums`.
- Teks soal di sesi: 19/27, 600, satu tingkat di atas isi biasa.
- Panjang baris di hasil/review maksimal `--measure`.
- Jangan pernah teks isi di bawah 14 px, jangan teks abu di atas abu.

## 3. Jarak, radius, bayangan

- Skala jarak: 4, 8, 12, 16, 24, 32, 48. Tidak ada 10, 14, 18.
- `main` padding: 24 px (>=620 px), 16 px (HP). Jarak antar blok: 24. Di dalam kartu: 20,
  di HP 16.
- Radius: kartu/dialog `--radius`, kontrol `--radius-sm`, chip `999px`. Jangan campur 12
  dan 14 dalam satu layar.
- Bayangan hanya untuk lapisan yang benar-benar mengapung: dialog, toast, bilah bawah
  sesi. Kartu memakai garis `1px var(--border)`, tanpa bayangan.

## 4. Komponen

**Tombol**: satu set, tiga tingkat.

```css
button { min-height: var(--tap); padding: 0 16px; border-radius: var(--radius-sm);
         font: 600 15px/1 var(--font-sans); border: 1px solid transparent; }
button.primary   { background: var(--accent); color: #fff; }
button.primary:hover { background: var(--accent-hover); }
button.secondary { background: var(--card); border-color: var(--border); color: var(--text); }
button.secondary:hover { background: var(--tint); }
button.ghost     { background: transparent; color: var(--muted); min-height: var(--tap-sm); }
button.ghost:hover { background: var(--tint); color: var(--text); }
button.danger    { color: var(--danger); }     /* teks saja, bukan blok merah */
button.block     { width: 100%; }
```

- Satu tombol primer per layar/bagian. Di sesi soal, primernya **Lanjut**, bukan Selesai.
- Tombol hapus tidak pernah jadi tombol besar berwarna merah penuh. Hapus massal:
  `danger` ghost di bilah pilihan. Konfirmasi: dialog.
- Fokus: `outline: 2px solid var(--accent); outline-offset: 2px` (tetap, wajib).
- Ikon: SVG inline 18 px, `stroke-width: 2`, `aria-hidden="true"`, dan label teks.
  Boleh hanya ikon kalau ada `aria-label` dan area sentuh 44 px.

**Isian**

```css
label { font: 500 13px/20px var(--font-sans); color: var(--muted); margin-bottom: 12px; }
input, select, textarea { min-height: 44px; padding: 10px 12px; margin-top: 6px;
  border: 1px solid var(--border); border-radius: var(--radius-sm);
  background: var(--card); font: 400 16px/24px var(--font-sans); color: var(--text); }
input:focus-visible, select:focus-visible, textarea:focus-visible {
  outline: none; border-color: var(--accent); box-shadow: var(--ring); }
```

- Label selalu terlihat di atas isian. Placeholder bukan pengganti label.
- Galat: teks `--danger` 13 px di bawah isian, `aria-describedby`; ringkasan galat di atas
  form `role="alert" tabindex="-1"` dan fokus dipindah ke sana (sudah ada, pertahankan).
- Input angka memakai `inputmode="numeric"`.

**Kartu**: `background: var(--card); border: 1px solid var(--border); border-radius: var(--radius); padding: 20px;` tanpa bayangan.

**Badge**: 12 px 600, radius 999, `active/correct` = `--accent-ink` di `--accent-soft`,
`draft/wrong` = `--danger` di `--danger-soft`, `empty` = `--muted` di `--tint`. Selalu
ada kata ("Aktif", "Draf", "Benar", "Salah", "Tidak dijawab").

**Chip bab** (quiz): `min-height 48px`, radius 999, latar `--tint`, terpilih = `--accent`
+ `OK ` di depan (bentuk berubah, bukan hanya warna). Wadah `max-height: 38vh;
overflow-y: auto` + bayangan pudar di bawah supaya 26 chip tidak mendorong tombol Mulai
keluar layar.

**Switch**: 44x24, thumb 18, warna `--accent-soft`/`--accent`; label kata di sebelahnya,
selalu ikut berubah. Area sentuh dibungkus `min-height: 40px`.

**Toast**: `--text` background, teks putih 14 px, radius `--radius-sm`, `--shadow`,
tengah bawah, maksimal 6 detik kalau ada aksi "Urungkan". Dipakai di layar yang punya aksi
bisa dibatalkan (editor). Halaman latihan memakai baris `.status` di bawah tombol, karena
tidak ada aksi yang bisa dibatalkan di sana.

## 5. Shell

```
[ Bank Soal  ·  Kelola ]                 Soal   Mapel & Bab      Buka latihan   Keluar
----------------------------------------------------------------------------------------
```

- Tinggi 56 px, latar `--card`, garis bawah `--border`. Nama produk 15/600, bagian aktif
  15/500 `--muted` dipisah `·`.
- **Shell guru** (`index.html`, `taxonomy.html`): navigasi `Soal` / `Mapel & Bab` sebagai
  tab dengan garis bawah `2px var(--accent)` pada yang aktif, `aria-current="page"`.
  `Buka latihan` = tombol `secondary`, `Keluar` = `ghost`. Judul halaman ada di dalam
  `main` (28 px), bukan di topbar, supaya topbar tidak berubah tiap halaman.
- **Shell siswa** (`quiz.html`): hanya nama produk + `Data per <tanggal>` di kanan. Tidak
  ada tautan ke halaman guru. Siswa yang membuka `quiz.html` tidak boleh melihat pintu ke
  area kelola.
- `main` guru pakai `--wide`; `main` siswa pakai `--measure`.

### Masuk

- Kartu 400 px di tengah layar (`margin: 8vh auto 0`), bukan menempel ke kiri.
- Satu `<h1>Masuk</h1>` dan satu kalimat `Masuk dengan akun sekolah untuk mengubah soal.`
  Petunjuk teknis (Supabase, cara membuat user) tinggal di README.
- Isian memakai `<label for>` di atas input, tombol `Masuk` selebar kartu.
- Navigasi guru disembunyikan sampai sesi ada; yang terlihat hanya nama produk.

## 6. Layar

### Latihan: mulai

1. Satu kartu, satu kolom. Mapel dan Kelas berdampingan di >=620 px.
2. Bab: chip, dengan chip pertama `Semua bab` yang mengosongkan pilihan.
3. Jumlah soal: tiga preset `5 / 10 / 20` + satu isian `Lainnya`. Kontrol angka terpisah
   di samping preset adalah duplikat, hapus.
4. Di bawah tombol Mulai: satu baris 13 px `1000 soal tersedia · 662 pilihan ganda · 338
   isian, 10 akan dipakai`. Kalau kosong: `Belum ada soal untuk pilihan ini` + Mulai
   `disabled`. Jangan pernah kartu kosong tanpa alasan.
5. Riwayat: maksimal 5 baris `Matematika · Kelas 1 · 8/10 · 25 Nov`, tanpa kartu baru kalau
   kosong.

### Latihan: sesi

- Urutan dari atas: `Soal 2 dari 5` + `1 terjawab` (13 px), bilah progres 4 px, deret nomor,
  kartu soal, bilah aksi.
- Deret nomor: 48 px (target jempol PRD), tiga keadaan yang bisa dibedakan tanpa warna:
  kosong = garis, terjawab = latar `--accent-soft` + angka lebih tebal, sekarang =
  `box-shadow: 0 0 0 2px var(--accent)` + `aria-current="step"`.
- Opsi: 56 px, `role="radiogroup"` + `role="radio"` + `aria-checked`, panah atas/bawah
  memindah pilihan, `Enter`/`Spasi` memilih. Terpilih: garis `--accent`, latar
  `--accent-soft`, huruf terisi, centang di kanan. Hover: `--tint`.
- Aksi: `Kembali` ghost, `Lanjut` primer, `Selesai` tautan 13 px yang menyebut sisa
  (`Selesai · 3 belum`). Di HP bilah ini `position: sticky; bottom: 0` dengan latar
  `--card`, garis atas, dan `padding-bottom: env(safe-area-inset-bottom)`.
- Jangan tampilkan benar/salah atau pembahasan sampai Selesai.
- Keluar di tengah sesi: `confirm()` bawaan boleh (jarang, dan tindakannya membuang kerja).

### Latihan: hasil

- Skor 40 px + `dari 5 soal` 16 px `--muted` di baris yang sama, `tabular-nums`.
- Satu kalimat penilaian (yang sekarang sudah ada), lalu aksi: `Ulangi yang salah` primer
  kalau ada yang salah, `Ulangi semua` sekunder, `Ganti pilihan` ghost.
- Review: saring `Semua (5)` / `Salah (2)` sebagai chip di atas daftar. Tiap butir: nomor
  + badge + soal, lalu `Jawabanmu` dan `Kunci` sebagai dua baris berlabel (bukan prosa),
  pembahasan di kotak `--tint` 14 px. Gambar hilang sendiri kalau gagal (sudah benar).
- Tanpa perayaan palsu, tanpa skor animasi, tanpa badge yang tidak bisa dibuktikan.

### Kelola: daftar

- Toolbar: satu baris, `sticky`, latar `--bg` (bukan putih) supaya input putih terpisah
  dari kartu di bawahnya, tanpa garis bawah. Isi: cari (fleksibel), Mapel, Kelas, `Impor CSV`
  sekunder, `Ekspor` sekunder, `Tambah soal` primer di kanan. Hitungan `880 soal` 13 px
  `--muted` di kanan judul halaman, sebaris dengan `<h1>`.
- Di bawah 620 px: cari selebar baris, Mapel/Kelas berdampingan, `Impor CSV`/`Ekspor`
  berdampingan, `Tambah soal` selebar baris.
- Impor: jadi `<details>` "Impor CSV" yang tertutup secara default; di dalamnya petunjuk
  kolom 13 px, input file, `Unduh template`, `Periksa file`, laporan.
- Baris soal adalah **dua baris**, bukan delapan kolom:

  ```
  [ ] Bilangan sebelum 6 adalah ...                         [Aktif]   ···
      Matematika · Kelas 1 · Bab 2 · Pilihan ganda
  ```

  Baris 1: soal 15/600, satu baris dengan elipsis. Baris 2: meta 13 px `--muted`.
  Kanan: switch + satu tombol `···` (`aria-label="Aksi untuk soal ..."`). Menu berisi
  Edit, Duplikat, Hapus (hapus `--danger`).
- Klik di mana saja pada baris tetap membuka editor (sudah begitu). Baris terpilih =
  `--accent-soft`, baris hover = `--card` + garis.
- Kepala kolom tabel dihapus; diganti `<h2>Soal</h2>` 18 px di atas daftar.
- Di bawah 760 px: kartu per soal, switch tetap terlihat, menu `···` 44 px.
- Bilah pilihan massal: `sticky` di bawah toolbar, satu baris: `3 dipilih` + `Aktifkan`
  `Nonaktifkan` `Ekspor` `Hapus` `Batal`, semua kecuali Hapus berjenis sekunder.
- Keadaan kosong memuat tombol aksinya: `Belum ada soal.` + `Tambah soal` primer +
  `Impor CSV` tautan. Kosong karena filter: `Tidak ada soal yang cocok.` + `Hapus filter`.

### Kelola: dialog soal

- Lebar `min(660px, 100% - 24px)`, radius `--radius`, kepala 20 px, isi 20 px, kaki
  `sticky` dengan garis atas. Urutan aksi kaki dari kanan: `Simpan` primer, `Simpan &
  tambah lagi` sekunder, `Batal` ghost. (Sekarang primer di kiri, terbalik dari arah baca.)
- Grid 2 kolom di >=620 px, satu kolom di bawahnya. `Mapel` dan `Kelas` dulu, `Bab` setelah
  keduanya terisi (sudah benar, pertahankan perilaku `disabled` + alasannya).
- Tipe soal mengubah isian: `Pilihan ganda` menampilkan A-D, `Isian` menyembunyikannya
  (sudah benar). Jawaban isian menampilkan contoh `mencair|melebur` sebagai bantuan 13 px,
  bukan hanya placeholder.
- Di HP dialog jadi layar penuh (sudah benar).

### Mapel & Bab

- Satu kolom, `--measure`. Dua kartu: `Mapel`, `Bab`.
- Baris daftar 48 px: nama 15/500 di kiri, `Ganti nama` / `Hapus` ghost di kanan, muncul
  saat hover/fokus; di sentuh selalu terlihat.
- Ganti nama **di tempat**: nama berubah jadi input, `Enter` simpan, `Esc` batal. Jangan
  `window.prompt()`.
- Hapus yang masih dipakai: tampilkan jumlahnya di baris itu (`dipakai 12 soal`), bukan
  baris status di atas halaman.

## 7. Keadaan

Setiap layar yang mengambil data punya empat keadaan, dan tidak ada yang berupa layar kosong:

| Keadaan | Tampilan |
|---|---|
| Memuat | 3-5 baris kerangka abu (`--tint`, radius 8, tinggi 44) + teks `Memuat soal...` untuk pembaca layar |
| Kosong | Satu kalimat + satu aksi utama (tombol), bukan kalimat pasif |
| Galat | Kartu `--danger-soft`: kalimat penyebab + `Coba lagi` sekunder |
| Berhasil | Toast 14 px, hilang sendiri; aksi terakhir yang bisa dibatalkan punya `Urungkan` |

Konfigurasi Supabase belum diisi atau jaringan mati: kartu galat penuh di tengah, bukan
satu baris merah di atas halaman.

## 8. Aksesibilitas (tidak bisa ditawar)

- Target sentuh >=48 px untuk siswa, >=40 px untuk aksi baris guru; jarak antar target >=8 px.
- Semua kontrol punya label teks yang terlihat; ikon `aria-hidden`.
- `focus-visible` terlihat di setiap kontrol, jangan dihapus.
- Status tidak pernah warna saja: selalu ada kata (Aktif/Draf, Benar/Salah).
- Deret nomor: `aria-current="step"`, label `Soal 3, sudah dijawab`.
- Toast dan status: `role="status" aria-live="polite"`; ringkasan galat `role="alert"`.
- `prefers-reduced-motion: reduce` mematikan transisi (progres, switch, hover).
- Kontras minimum 4.5:1; pasangan yang disetujui ada di tabel token di atas.
- `lang="id"` di semua halaman (sudah ada).

## 9. Jangan

- Gradien, glassmorphism, claymorphism, bayangan berlapis, emoji sebagai ikon.
- Dua keluarga huruf, huruf di bawah 13 px untuk teks yang harus dibaca.
- Warna aksen kedua untuk "variasi"; hijau tetap satu-satunya aksen.
- Angka, testimoni, atau klaim yang tidak bisa dibuktikan (jumlah pengguna, "terbaik",
  "tercepat"). Tanpa data, jangan tampilkan.
- Tombol tanpa aksi nyata, tautan mati, atau aksi yang hanya menghias.
- Animasi masuk per elemen, parallax, transisi lebih dari 200 ms.
- `window.prompt()` untuk apa pun.

## 10. Urutan pengerjaan

1. Token + tipografi + font di `style.css` (satu perubahan, seluruh app ikut rapi).
2. Shell: topbar guru dengan tab aktif, topbar siswa tanpa tautan guru, `main` lebar.
3. Daftar soal: dua baris + menu `···` + toolbar `sticky` putih.
4. Sesi soal: deret nomor, opsi radiogroup, bilah aksi (Lanjut primer, Selesai tautan).
5. Hasil: skor sebaris, saring Semua/Salah, baris label Jawabanmu/Kunci.
6. Mulai latihan: preset jumlah + `Lainnya`, chip `Semua bab`, keterangan ketersediaan.
7. Mapel & Bab: ganti nama di tempat, hapus `prompt()`.
8. Keadaan memuat/kosong/galat di ketiga halaman.

Setiap langkah harus lolos `npm run check` dan dicek di 390 px dan 1280 px.

## 11. Di luar cakupan

Mode gelap, ilustrasi/maskot, ikon library, font kedua, framework, animasi halaman,
PWA/service worker, dan fitur baru apa pun. Dokumen ini hanya soal tampilan yang sudah
ada.
