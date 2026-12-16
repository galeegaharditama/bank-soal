# DESIGN.md: Bank Soal SD

Arah desain: **meja kerja guru**. Kertas netral hangat, tinta grafit, satu aksen hijau
daun. Chrome dibuat tenang, sedangkan kejelasan datang dari hierarki, jarak yang konsisten,
dan alur yang singkat. Tanpa gradien, tanpa maskot, tanpa animasi yang mengganggu.

Dokumen ini mengikuti implementasi di `src/features/shared/style.css`. Kalau ada nilai
di luar token di bawah, itu bug.

Dua audiens, dua shell, satu sistem visual:

| Shell | Halaman | Pemakai | Alat | Baseline |
|---|---|---|---|---|
| Guru | `index.html`, `taxonomy.html` | guru di laptop/tablet | mouse + keyboard | 1280 px |
| Siswa | `quiz.html` | anak SD di HP, kadang dibantu orang tua | jempol | 390 px |

---

## 1. Token

```css
:root {
  /* permukaan & teks */
  --bg: #f5f4f0;
  --card: #ffffff;
  --tint: #f1f0eb;
  --tint-hover: #e9e7e0;
  --text: #1a211d;
  --muted: #5c6761;
  --border: #e4e1d8;
  --border-strong: #c9c5ba;

  /* aksen */
  --accent: #1f6f4a;
  --accent-hover: #17583a;
  --accent-soft: #e8f1ec;
  --accent-ink: #17573a;
  --success: var(--accent);
  --success-soft: var(--accent-soft);

  /* status */
  --danger: #b3261e;
  --danger-soft: #fdeceb;
  --warning: #8a5300;
  --warning-soft: #fff7e6;
  --info: #1f5f8b;
  --info-soft: #eaf2f8;

  /* bentuk */
  --radius: 16px;          /* kartu, dialog */
  --radius-sm: 10px;       /* tombol, input, opsi */
  --ring: 0 0 0 3px rgba(31, 111, 74, 0.18);
  --shadow: 0 1px 2px rgba(26, 33, 29, 0.05), 0 12px 32px rgba(26, 33, 29, 0.12);

  /* ukuran & jarak */
  --topbar-h: 60px;
  --tap: 48px;
  --tap-sm: 40px;
  --measure: 640px;
  --wide: 1160px;
  --ease: 140ms ease;
  --font-sans: "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
}
```

Aturan pakai:
- Hijau = aksi dan status baik. Merah = hapus, salah, atau galat. Status tidak pernah
  hanya warna: selalu ada kata (`Aktif`/`Draf`, `Benar`/`Salah`).
- `--accent-soft` hanya untuk latar terpilih/aktif. Teks di atasnya memakai `--accent-ink`.
- Latar halaman, kartu, border, dan teks tetap netral. Warna hanya di aksen, status, dan
  isi soal.
- Fokus keyboard: `outline: 2px solid var(--accent); outline-offset: 2px` untuk tombol,
  link, summary; input memakai border aksen + `--ring`.

## 2. Tipografi

Satu keluarga: **Plus Jakarta Sans** (400/500/600) dari Google Fonts, `display=swap`.
Bobot maksimal 600; tidak ada 700 ke atas.

| Peran | Ukuran / line-height | Bobot |
|---|---|---|
| Judul halaman `h1` | 28 / 36, tracking -0.02em | 600 |
| Judul bagian `h2` | 18 / 26, tracking -0.01em | 600 |
| Label section `.section-label` | 13 / 20 | 600 |
| Isi | 16 / 26 | 400 |
| Baris soal | 15 / 22 | 600 |
| Meta, bantuan, badge | 13 / 20 | 400-500 |
| Hitungan halaman `.page-count` | 14 / 20, `tabular-nums` | 500 |

- Sentence case di semua label. Tidak ada uppercase dengan tracking lebar.
- Tidak ada italic untuk penekanan, tidak ada gradient text.
- Angka yang dibandingkan (hitungan, skor, nomor soal) memakai `font-variant-numeric:
  tabular-nums`.
- Teks isi tidak di bawah 13 px; teks yang harus dibaca di layar guru 13 px ke atas.

## 3. Jarak, radius, bayangan

- Skala jarak 4 px: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Komponen memakai 8/12/16/24.
- `main`: padding 32 px 24 px 64 px di desktop, 20 px 16 px 40 px di HP.
- Kartu: padding 24 px desktop, 20 px HP. Kartu daftar dan dialog: 0.
- Radius: kartu & dialog 16, kontrol & tombol 10, panel menu 14 dengan item radius 10,
  switch dan chip 999.
- Bayangan hanya untuk lapisan mengapung: menu, bilah pilihan, toast, dialog. Kartu memakai
  garis `1px var(--border)`.

## 4. Ikon

- Satu set inline SVG, viewBox 24, ukuran 18 px, stroke 1.75, `aria-hidden="true"`.
- Ikon dirender oleh komponen `Icon.svelte` dengan prop `name`.
- Ikon yang tersedia: `plus`, `search`, `upload`, `download`, `more`, `x`, `check`,
  `chevron-left`, `chevron-right`, `chevron-up`, `chevron-down`.
- Tombol dengan ikon tetap punya label teks. Tombol ikon saja wajib `aria-label` dan
  target 40 px (44 px di HP).
- Tidak ada emoji di antarmuka.

## 5. Shell

```
Bank Soal | Kelola               Soal   Cerita   Mapel & Bab   [ Buka latihan ]   Keluar
```
- Topbar sticky, tinggi 60 px, latar `--card`, garis bawah `--border`.
- Nama produk 15/600; bagian aktif dipisah garis vertikal tipis 14/500 `--muted`.
- Shell guru (`body.admin`): tab `Soal` / `Cerita` / `Mapel & Bab`, garis bawah 2 px `--accent`
  untuk tab aktif (`aria-current="page"`), `Buka latihan` tombol sekunder 40 px, `Keluar`
  ghost. Navigasi disembunyikan sampai login.
- Shell siswa (`body.student`): hanya nama produk + `Data per <tanggal>`. Lebar `main`
  688 px; shell guru `--wide` (1160 px) untuk semua halaman admin.
- Mobile (<= 620 px): `Buka latihan` dan `Kelola` disembunyikan; link tab 14 px.

## 6. Komponen

### Tombol
- Dasar: tinggi minimum 48 px, padding 0 16 px, radius 10, font 600 15 px, ikon + teks
  dengan gap 8. Di area admin yang padat (toolbar, aksi halaman, footer dialog, baris)
  tinggi minimum 44 px (40 px untuk aksi baris desktop).
- `.primary`: latar `--accent`, teks putih. `.secondary`: latar kartu, border hairline.
  `.ghost`: teks `--muted`, tanpa latar. `.link`: teks `--muted` tanpa latar.
  `.danger`: teks `--danger`, hover `--danger-soft`. `.icon-btn`: 40×40, satu ikon.
- Satu tombol primer per area. Hapus tidak pernah berupa blok merah penuh.
- `.push-left` mendorong tombol ke kiri di footer dialog.
- Hover hanya mengubah warna latar/border/teks. Focus ring selalu terlihat.

### Isian
- Label selalu terlihat di atas isian (13/500 `--muted`), jarak ke kontrol 8 px. Input
  inline sempit di Mapel & Bab boleh memakai placeholder singkat + label `.sr-only`.
- Kontrol: tinggi minimum 44 px, padding 10 px 12 px, radius 10, border hairline, font
  16 px. Select memakai chevron SVG di kanan.
- Disabled: latar `--tint`, teks `--muted`, kursor `not-allowed`; selalu beri alasan teks.
- Galat: `.form-error` (danger-soft, 13 px) di dekat aksi; ringkasan galat form editor di
  atas isi dialog (`role="alert"`, fokus dipindah ke sana).
- `input[type=file]` memakai tombol file bawaan yang dirapikan.

### Switch
- 42×24 px, thumb 18 px, latar `--border-strong` / `--accent`, transisi warna & transform
  140 ms. Area sentuh label minimum 44 px.
- Label teks selalu ikut: `Aktif` / `Draf` dengan titik status 6 px di depannya.

### Kartu
- Latar kartu, border hairline, radius 16, padding 24 (20 di HP), tanpa bayangan.
- `.card-head`: judul kiri, hitungan tenang (13 px `--muted`, `tabular-nums`) di kanan.
- `.list-card`: padding 0; header daftar `.list-head` berlatar `--tint`.

### Baris soal (halaman Soal)
- Dua baris: teks soal 15/600 satu baris elipsis (dua baris di HP), meta 13 px `--muted`
  dengan pemisah `·`.
- Kiri: checkbox 18 px dengan area klik 40 px (`.cell-check`). Kanan: switch status dan
  tombol menu 40 px (44 px di HP) berisi ikon `more`.
- Hover `--tint`; terpilih `--accent-soft` + garis kiri 3 px `--accent` + checkbox tercentang.
- Klik mana pun di baris membuka editor.
- Menu `···`: panel mengapung radius 14, item 40 px (44 px di HP), `Hapus` warna danger.
- Halaman Soal hanya memuat soal lepas; anggota cerita dikelola di halaman Cerita.
- Baris tinggi minimum 76 px di desktop. Di HP (<= 760 px): teks dan meta mengambil baris
  sendiri, switch turun ke baris ketiga sejajar teks soal.

### Bilah pilihan massal
- Muncul saat ada baris dipilih: `.bulk-bar` fixed di tengah bawah, lebar maksimal 720 px,
  latar kartu, border, radius 14, bayangan.
- Isi: hitungan tabular, `Aktifkan`, `Nonaktifkan`, `Ekspor`, `Hapus` (danger), `Batal pilih`.
- Di HP menjadi grid 2 kolom: baris pertama hitungan + `Batal pilih`, lalu tombol aksi
  2×2 selebar sel.

### Dialog
- `dialog.modal`: radius 16, lebar 720 px (editor) / 560 px (impor), `height: fit-content`,
  `max-height: 90vh`, bayangan, backdrop `rgba(26,33,29,.45)`.
- Struktur: `.dialog-head` (judul + tombol tutup ikon 40 px), `.dialog-body` (scroll),
  `.dialog-foot` (garis atas, tombol 44 px, primary paling kanan).
- Editor di HP menjadi layar penuh (`height: 100%`), body mengisi sisa tinggi, footer
  menempel bawah dengan safe-area inset.
- Dialog impor di HP tetap kartu mengapung; footer grid 2 kolom, `Unduh template` di baris
  atas rata kiri, `Impor N soal` selebar penuh.

### Editor soal
- Section berurutan: **Klasifikasi**, **Soal**, **Jawaban**, **Pembahasan**; dipisah garis
  atas tipis. Grid 2 kolom (1 kolom di HP).
- Tipe soal memakai `.type-toggle`: dua tombol 44 px `Pilihan ganda` / `Isian` dengan
  `aria-pressed`; nilai disimpan di input hidden `#type`.
- Field Bab disabled menampilkan `Pilih mapel dan kelas dulu.`; hint hilang saat aktif.
- Jawaban isian menampilkan hint format `mencair|melebur`; pilihan ganda menampilkan hint
  huruf opsi.
- Status aktif memakai `.toggle-row`: judul + penjelasan di kiri, switch di kanan.
- Footer: `Batal` kiri (`.push-left`), `Simpan & tambah lagi` sekunder, `Simpan` primer.
- Editor ini hanya untuk soal lepas; tidak ada pilihan cerita di dalamnya.

### Halaman Cerita
- Tab `Cerita` di topbar membuka `cerita.html`. Header berisi judul `Soal cerita`, hitungan
  `N cerita`, dan tombol primer `Buat soal cerita`. Toolbar berisi cari teks/mapel/bab,
  filter mapel, dan filter kelas.
- Baris `.story-row` menampilkan cuplikan cerita 2 baris (15/600), meta
  `Mapel · Kelas · Bab · N pertanyaan` atau `Belum ada pertanyaan`, switch status cerita
  (`Aktif` / `Draf` / `Sebagian` / `Kosong`; `Kosong` nonaktif), dan menu `Edit` / `Hapus`.
  Klik baris membuka workspace. Switch dan hapus berlaku untuk seluruh anggota cerita; hapus
  meminta konfirmasi lalu bisa `Urungkan`.
- Tinggi minimum 88 px di desktop; di HP (<= 760 px) meta dan status turun ke baris sendiri.
- Loading memakai 3 baris `.skeleton-row`, kosong memakai `.empty-state` dengan aksi utama.

### Workspace soal cerita
- Dialog `.story-workspace` berukuran `min(1160px, 100vw - 48px)` x `100vh - 48px`, dipakai
  untuk buat dan edit. Di HP (<= 620 px) menjadi layar penuh.
- Header berisi judul, subjudul klasifikasi (mode edit), switch status cerita, dan tombol tutup.
  Error summary ada di atas isi; footer berisi `Batal` kiri dan `Simpan` / `Simpan perubahan`
  kanan.
- Desktop: dua kolom, kiri `.story-workspace-story` berisi klasifikasi (field saat buat, meta
  read-only saat edit) dan teks cerita; kanan `.story-workspace-questions` berisi daftar
  pertanyaan accordion. Pada <= 900 px menjadi satu panel dengan tab `Cerita` / `Pertanyaan (n)`.
- Daftar pertanyaan memakai `.story-qlist` dengan nomor `.story-qnum` 28 px. Baris tertutup
  menampilkan ringkasan teks soal dan `Pilihan ganda · Kunci B` / `Isian · Kunci 8`; tombol
  naik/turun 40 px (44 px di HP) memakai `aria-label`. Satu blok terbuka dalam satu waktu;
  tombol `Tutup` menciutkan blok.
- Blok terbuka memakai field editor yang sama: toggle tipe, teks soal, pembahasan, dan gambar
  yang dilipat di balik `Tambah gambar` sampai dipilih. Pilihan ganda memakai
  `.answer-options` (2 kolom desktop, 1 kolom di HP) dengan radio `Kunci` di kanan tiap opsi
  untuk memilih jawaban benar; isian memakai input jawaban dengan hint `|`.
- Validasi memakai `validateWorkspace`; galat ditampilkan di ringkasan atas dengan awalan
  `Pertanyaan <n>:` dan di blok terkait. Blok pertama yang salah otomatis terbuka. Status draf
  tetap membolehkan pertanyaan belum lengkap, tetapi blok tersimpan tidak pernah dibuang diam-diam.
- Simpan membuat cerita lalu `createMany` anggotanya, atau memperbarui teks cerita, mengubah /
  menambah pertanyaan, menghapus anggota yang dibuang, menomori ulang posisi `1..n`, dan
  menyamakan status aktif semua anggota. Upload gambar dilakukan sebelum penulisan data.

### Impor CSV
- Pemicu tunggal di header halaman membuka dialog impor (tidak ada kartu impor di halaman).
- Isi: daftar kolom dalam blok `--tint`, petunjuk singkat, field file, laporan pratinjau,
  dan galat inline (`.form-error`) di dalam dialog.
- Footer: `Unduh template` kiri, `Batal`, `Periksa file`, lalu `Impor N soal` primer saat
  ada baris siap. Setelah impor berhasil dialog ditutup dan toast muncul.

### Halaman Mapel & Bab
- Dua kolom di desktop: Mapel 380 px, Bab fleksibel dalam `--wide`. Di bawah 820 px
  menumpuk satu kolom.
- Form tambah inline satu baris: input + tombol `Tambah` 44 px; galat tampil di bawah form.
- Filter Bab memakai label terlihat `Mapel` dan `Kelas` di atas select; di HP menumpuk.
- Baris daftar tinggi minimum 56 px: nama kiri, aksi `Ganti nama` / `Hapus` kanan (muncul
  saat hover/fokus; selalu terlihat di layar sentuh). Catatan baris `.item-note` muncul saat
  item masih dipakai (`dipakai N soal`, warna warning) atau gagal.
- Rename inline: `Enter` simpan, `Esc`/blur batal. Tidak memakai `window.prompt()`.
- Loading memakai 3 baris kerangka di dalam kartu; konten grid disembunyikan sampai selesai.

### Feedback
- Toast: fixed tengah bawah, latar `--text` (error: `--danger`), teks putih 14 px, radius
  10, bayangan, hilang otomatis 3,5 dtk (6 dtk jika ada `Urungkan`).
- `.status` hanya untuk galat muat halaman / konfigurasi backend: kartu `--danger-soft`
  dengan tombol `Coba lagi` bila bisa diulang.
- Galat login tampil di dalam kartu form (`#login-error`); tombol menampilkan `Masuk...`
  dan disabled selama proses.
- Export, impor, simpan, hapus, rename, tambah mapel/bab memakai toast untuk sukses dan
  galat aksi; validasi form tambah memakai galat inline di form tersebut.

### Login
- Kartu 400 px di tengah (`margin: 10vh auto 0`, 6vh di HP), padding 28/24.
- Satu `<h1>Masuk</h1>` dan satu kalimat identik di kedua halaman:
  `Masuk dengan akun sekolah untuk mengubah soal.`
- Label `Email` dan `Kata sandi`, tombol `Masuk` selebar kartu. Navigasi guru tersembunyi
  sampai sesi ada.

### Halaman siswa (shared tokens)
- Token, font, tombol, input, kartu, dan topbar mengikuti sistem ini.
- Mulai: pilihan bab memakai ikon centang SVG saat aktif; tombol `Mulai` disembunyikan
  saat tidak ada soal yang cocok dan diganti catatan `.hint.empty-note` yang menyebut
  langkah berikutnya.
- Menjawab: opsi jawaban rata kiri, ikon centang SVG di kanan saat terpilih, target
  sentuh 56 px, jarak antar opsi 12 px. Progress bar memakai `transform: scaleX()`.
  Di HP (<= 620 px) bilah `Kembali` / `Selesai` / `Lanjut` menempel bawah layar
  (`position: fixed`, padding safe-area), dan `#session-view` diberi ruang bawah 84 px.
- Hasil: skor `tabular-nums`; hanya jawaban yang dijawab dan salah yang dihitung di
  `Salah (n)` dan `Ulangi yang salah`. Jika tidak ada yang salah, filter disembunyikan.
  Chip filter tinggi minimal 44 px (48 px di HP). Pembahasan memakai label `Jawabanmu`
  dan `Kunci` sejajar; jawaban kosong berlabel `Tidak dijawab`.
- Loading memakai kartu `.quiz-loading` dengan 4 baris `.skeleton-line` dan teks
  pembaca layar. Navigasi kuis memakai ikon SVG `chevron-left` / `chevron-right` / `check`.
- Soal cerita: bacaan tampil di `.story-reading` di atas `.prompt` untuk setiap soal anggota,
  memakai latar `--tint`, garis `--border`, radius 10, padding 16, label `Bacaan` 13 px `--muted`,
  dan isi 16/26 `white-space: pre-wrap`. Kartu soal tetap satu kartu; bacaan tidak memakai
  kartu kedua berlatar putih, bayangan, atau warna aksen tambahan. Meta soal anggota memuat
  teks `Soal cerita` sebelum tipe.
- Review hasil: tiap soal anggota punya `<details class="review-story">` berlabel `Bacaan`;
  `summary` tinggi minimal 44 px dan panel isi memakai `--tint` radius 10. Teks cerita tidak
  ditampilkan untuk soal lepas.

## 7. Keadaan halaman

| Keadaan | Tampilan |
|---|---|
| Memuat | Kerangka baris `.skeleton-row` (`--tint`) + teks untuk pembaca layar, `aria-busy` di daftar soal; kuis memakai `.quiz-loading` + `.skeleton-line` |
| Kosong | Satu kalimat + aksi utama (tombol), misalnya `Belum ada soal.` + `Tambah soal` |
| Galat | Kartu `--danger-soft` berisi penyebab + `Coba lagi`; galat aksi memakai toast merah |
| Berhasil | Toast singkat; aksi yang bisa dibatalkan punya `Urungkan` |

## 8. Aksesibilitas

- Target sentuh: >= 44 px untuk siswa dan kontrol admin di HP; >= 40 px untuk aksi baris
  desktop (switch, menu, checkbox, tombol baris).
- Semua kontrol punya nama aksesibel; ikon `aria-hidden`; tombol ikon saja punya
  `aria-label`.
- Fokus terlihat di semua kontrol: `input`, `select`, `textarea`, `button`, `a`, `summary`,
  checkbox.
- Status tidak pernah warna saja: switch selalu berlabel kata, badge/nota selalu bertext.
- Toast dan status memakai `role="status" aria-live="polite"`; galat form memakai
  `role="alert"`.
- Kontras teks minimal 4.5:1; pasangan yang dipakai ada di tabel token.
- `prefers-reduced-motion: reduce` mematikan semua transisi.

## 9. Gerak

- Transisi hanya `background-color`, `border-color`, `color`, `opacity`, dan `transform`,
  durasi 140 ms (switch/progress 120 ms).
- Tidak ada `transition-all`, hover scale, parallax, animasi loop, atau entrance per elemen.
- Progress bar kuis memakai `transform: scaleX()` (120 ms linear), bukan animasi `width`.

## 10. Jangan

- Gradien, glassmorphism, glow, bayangan berlapis, emoji sebagai ikon.
- Dua keluarga huruf, bobot 700+, uppercase dengan tracking lebar, teks di bawah 13 px.
- Warna aksen kedua untuk variasi; hijau tetap satu-satunya aksen.
- Angka, testimoni, atau klaim yang tidak bisa dibuktikan.
- Tombol tanpa aksi nyata, tautan mati, `window.prompt()`, ikon tanpa label.
- Animasi masuk per elemen, parallax, transisi lebih dari 200 ms.

## 11. Verifikasi

Setiap perubahan UI dicek dengan:
- `npm run check`.
- Render 1280 px dan 390 px untuk `index.html`, `cerita.html`, `taxonomy.html`, dan `quiz.html`.
- Alur: login (galat & sukses), cari/filter, toggle aktif, tambah/edit/duplikat/hapus,
  pilih massal, impor CSV (galat, pratinjau, impor), ekspor, tambah/rename/hapus mapel &
  bab, buat/edit soal cerita di halaman Cerita (tambah/hapus/geser blok, kunci opsi,
  validasi, draf, hapus + Urungkan, status cerita), serta sesi kuis dengan blok cerita,
  review, dan ulangi.
