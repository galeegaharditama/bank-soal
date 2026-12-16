# Arsitektur & Tech Stack

Dokumen ini menjelaskan apa yang dipakai project ini, bagaimana lapisannya bekerja,
dan di mana boleh menambah kode. Untuk aturan produk lihat `PRD.md`; untuk arah visual
lihat `docs/DESIGN.md`.

## Ringkasan

Bank Soal SD adalah aplikasi web statis tiga halaman yang dibangun dengan Svelte 5 dan Vite:

- `index.html` untuk editor (login, CRUD soal, impor/ekspor CSV).
- `quiz.html` untuk siswa (latihan, penilaian, pembahasan, riwayat lokal).
- `taxonomy.html` untuk mengelola mapel dan bab.

Aplikasi berjalan di browser sebagai komponen Svelte. Data disimpan di Supabase
(Postgres, Auth, Storage). Tidak ada server aplikasi sendiri dan tidak ada SSR.

## Tech stack

| Bagian | Dipakai | Catatan |
|---|---|---|
| Bahasa | JavaScript (ES modules) + komponen Svelte 5 | Tanpa TypeScript, tanpa SSR |
| Markup | HTML entry + komponen `.svelte` | Tiga halaman, path relatif |
| Styling | CSS biasa + custom properties | Token warna di `src/features/shared/style.css` |
| Database | Supabase Postgres | Skema di `schema.sql`, RLS aktif |
| Auth | Supabase Auth | Akun editor dibuat dari dashboard, pendaftaran publik dimatikan |
| File | Supabase Storage | Bucket publik `question-images` |
| SDK | `@supabase/supabase-js` dari npm | Di-import hanya di folder provider |
| Framework | Svelte 5 (runes) + Vite 8 | Tanpa SvelteKit |
| Build | `npm run build` | Output statis di `dist/` |
| Dev server | `npm run dev` | Vite, port 5173; `npm run preview` untuk hasil build |
| Hosting | GitHub Pages via GitHub Actions | Workflow `.github/workflows/deploy.yml` |
| Test | `node --test` + `svelte-check` | Tanpa dependency test tambahan |
| Dependency | npm + `package-lock.json` | `svelte`, `vite`, `@supabase/supabase-js` |

Node yang dipakai untuk development: Node 24 dengan npm. Test memakai glob `src/**/*.test.mjs`.

## Prinsip

1. **Dependency rule.** `domain` tidak tahu I/O, DOM, atau Supabase. `data` mengimplementasi
   kontrak domain. `features` adalah komponen Svelte yang merender UI dan memanggil kontrak.
2. **Interface dulu.** Setiap repository, data source, dan gateway punya kontrak `I*`.
   Implementasi dipilih di satu composition root.
3. **Satu tanggung jawab per file.** Mapper hanya memetakan, datasource hanya mengambil data,
   repository hanya menyusun, view hanya merender.
4. **KISS dan DRY.** Helper UI dan logika domain yang dipakai dua halaman tinggal di satu tempat,
   bukan disalin.
5. **Ganti provider tanpa menyentuh UI.** Semua detail SDK terkurung di
   `src/data/remote/util/provider/`.

## Lapisan

```mermaid
flowchart LR
  F[features<br/>komponen Svelte] --> C[data/container.js<br/>composition root]
  C --> R[data/repository<br/>implementasi kontrak]
  R --> M[data/mapper<br/>response ke entity]
  R --> DS[data/datasource<br/>kontrak sumber data]
  DS --> G[data/gateway<br/>kontrak provider]
  G -. implementasi .-> P[data/remote/util/provider/supabase<br/>SDK Supabase]
  R --> D[domain/repository<br/>kontrak I*Repository]
  D --> DM[domain/model<br/>entity + aturan]
```

Aturan arah import:

```
features -> domain/model, domain/repository, data/container
data/repository -> domain, data/mapper, data/datasource
data/remote/{feature} -> data/datasource, data/gateway, data/remote/response
data/remote/util/provider/{provider} -> data/gateway, SDK provider
domain -> tidak mengimpor apa pun dari data atau features
```

Hanya `src/data/container.js` yang memilih provider. Tidak ada `new Supabase*` atau
import SDK di `features` maupun `domain`.

## Struktur folder

```
index.html, quiz.html, taxonomy.html   entry Vite
vite.config.js, svelte.config.js, jsconfig.json
.github/workflows/deploy.yml           build + deploy Pages
src/
  domain/
    model/
      question/Question.js        entity, options, validasi PRD
      question/Answer.js          normalisasi jawaban + angka Indonesia
      question/Selection.js       filter, shuffle, pemilihan soal kuis
      taxonomy/Taxonomy.js        normalizeName, nameKey, chapterKey, validateName
      taxonomy/TaxonomyPlan.js    rencana impor mapel/bab (murni)
    repository/
      question/IQuestionRepository.js
      taxonomy/ITaxonomyRepository.js
      auth/IAuthRepository.js
      image/IImageRepository.js
      history/IHistoryRepository.js
  data/
    datasource/                   kontrak sumber data
      question/IRemoteQuestionDataSource.js
      taxonomy/IRemoteTaxonomyDataSource.js
      auth/IRemoteAuthDataSource.js
      image/IRemoteImageDataSource.js
      history/ILocalHistoryDataSource.js
    gateway/                      kontrak kemampuan provider
      IRemoteTableGateway.js
      IRemoteAuthGateway.js
      IRemoteStorageGateway.js
    remote/
      question/RemoteQuestionDataSource.js
      taxonomy/RemoteTaxonomyDataSource.js
      auth/RemoteAuthDataSource.js
      image/RemoteImageDataSource.js
      response/                   bentuk data netral dari remote
        QuestionResponse.js
        SubjectResponse.js
        ChapterResponse.js
        AuthUserResponse.js
      errors.js                   terjemahan error provider
      util/provider/supabase/     satu-satunya tempat SDK Supabase
        config.js
        supabaseClient.js
        SupabaseTableGateway.js
        SupabaseAuthGateway.js
        SupabaseStorageGateway.js
        index.js
    mapper/
      QuestionMapper.js           response <-> entity
      TaxonomyMapper.js
    local/
      history/LocalStorageHistoryDataSource.js
    repository/
      question/QuestionRepository.js
      taxonomy/TaxonomyRepository.js
      auth/AuthRepository.js
      image/ImageRepository.js
      history/HistoryRepository.js
    csv/
      CsvParser.js
      QuestionCsv.js
      CsvTemplate.js
    container.js                  perakitan dependency
  features/
    shared/
      ui.js                       TYPE_LABELS, unique, tanggal, downloadText
      feedback.svelte.js          state status + toast
      RequireAuth.svelte          gate login, topbar, status, toast
      LoginForm.svelte
      Topbar.svelte
      StatusBar.svelte
      Toast.svelte
      Icon.svelte
      style.css
    manage/                       halaman editor
      main.js                     entry Vite, mount App
      App.svelte                  state daftar, filter, bulk, aksi
      QuestionList.svelte
      QuestionRow.svelte
      QuestionEditor.svelte
      CsvPanel.svelte
    quiz/                         halaman siswa
      main.js
      App.svelte                  boot, view, simpan riwayat
      QuizStart.svelte
      HistoryList.svelte
      QuizSession.svelte
      QuizResult.svelte
    taxonomy/                     halaman mapel & bab
      main.js
      App.svelte
      TaxonomyItem.svelte
```

Test diletakkan di samping file yang diuji dengan akhiran `*.test.mjs`. Alias `$lib` di Vite
menunjuk ke `src/`.

## Alur baca dan tulis

Contoh `questionRepository.list()`:

```mermaid
sequenceDiagram
  participant UI as features/manage
  participant Repo as QuestionRepository
  participant DS as RemoteQuestionDataSource
  participant GW as IRemoteTableGateway
  participant DB as Supabase
  UI->>Repo: list({ activeOnly })
  Repo->>DS: list(filter)
  DS->>GW: select questions + subjects + chapters
  GW->>DB: PostgREST
  DB-->>GW: rows snake_case
  GW-->>DS: rows camelCase
  DS-->>Repo: QuestionResponse[]
  Repo-->>UI: Question[] + nama mapel/bab
```

Penulisan memakai arah sebaliknya:

1. `features` membuat entity lewat `createQuestion`.
2. `QuestionRepository` mengubah entity menjadi row lewat `QuestionMapper.toRow`.
3. `RemoteQuestionDataSource` memanggil gateway.
4. `SupabaseTableGateway` mengubah camelCase ke snake_case dan mengirim ke Supabase.

## Kontrak dan penamaan

| Peran | Nama | Contoh |
|---|---|---|
| Kontrak repository (domain) | `I{Feature}Repository` | `IQuestionRepository` |
| Implementasi repository | `{Feature}Repository` | `QuestionRepository` |
| Kontrak data source | `I{Remote\|Local}{Feature}DataSource` | `IRemoteQuestionDataSource` |
| Implementasi remote | `{Feature}DataSource` | `RemoteQuestionDataSource` |
| Implementasi lokal | `{Storage}{Feature}DataSource` | `LocalStorageHistoryDataSource` |
| Kontrak gateway | `I{Remote}{Capability}Gateway` | `IRemoteTableGateway` |
| Implementasi provider | `{Provider}{Capability}Gateway` | `SupabaseTableGateway` |
| Bentuk data remote | `{Model}Response` | `QuestionResponse` |
| Mapper | `toEntity`, `toRow`, `toSubject`, `toChapter` | `QuestionMapper.toEntity` |

Karena tidak ada TypeScript, interface ditulis sebagai class dengan method yang melempar
error, ditambah JSDoc `@typedef`. `src/data/contracts.test.mjs` memastikan setiap method
kontrak benar-benar di-override implementasinya.

## Gateway dan provider

`IRemoteTableGateway` adalah satu-satunya kontrak CRUD yang harus dipenuhi provider:

```js
select(table, { where, whereIn, order, limit })
count(table, { where, whereIn })
insert(table, rows)
update(table, patch, { where, whereIn })
remove(table, { where, whereIn })
```

Row memakai nama field camelCase logis (`subjectId`, `imagePath`, `updatedAt`).
Provider yang menerjemahkan ke bentuk aslinya. Untuk Supabase, konversi
`subject_id <-> subjectId` dilakukan otomatis di gateway.

Gateway lain sengaja dipisah sesuai kemampuan:

- `IRemoteAuthGateway`: `signIn`, `signOut`, `currentUser`.
- `IRemoteStorageGateway`: `upload`, `publicUrl`.

Pemisahan ini mengikuti Interface Segregation: satu perubahan kecil tidak memaksa
consumer bergantung pada method yang tidak dipakainya.

## Data model

| Tabel | Isi | Aturan penting |
|---|---|---|
| `subjects` | mapel | `name` unik case-insensitive |
| `chapters` | bab per mapel + kelas | unik per `subject_id`, `grade`, `name` |
| `questions` | soal | `subject_id`, `grade`, `chapter_id` opsional |

Detail kolom ada di `schema.sql`. Poin yang memengaruhi kode:

- FK komposit `questions (chapter_id, subject_id, grade)` memastikan bab harus satu mapel
  dan satu kelas dengan soalnya.
- `active = false` berarti draf: boleh belum lengkap dan tidak muncul di kuis.
- Trigger `touch_updated_at` mengisi `updated_at`; header kuis menampilkan tanggal terbaru.
- RLS: siapa pun boleh `select`; hanya user terautentikasi yang boleh menulis.
- Kolom `answer` ikut terbaca publik. Ini diterima PRD 4.2 untuk latihan mandiri.

## Keamanan

- `config.js` berisi **publishable key**, memang publik. Jangan pernah menaruh
  `sb_secret_...` di browser.
- Penjaga sebenarnya adalah RLS di `schema.sql`.
- Pendaftaran pengguna publik harus dimatikan di dashboard Supabase, karena key publik
  bisa dipakai siapa saja untuk mendaftar jika fitur itu aktif.
- Bucket gambar bersifat publik untuk dibaca, tulis hanya untuk user terautentikasi.

## Alur per halaman

### Editor (`features/manage`)

1. `RequireAuth` memeriksa `isBackendConfigured`, lalu `authRepository.currentUser()`.
2. Login ditangani `LoginForm`; sesi tersimpan oleh Supabase.
3. Setelah login, `App.svelte` memuat semua soal + mapel + bab lewat `refresh`, lalu merender
   filter, daftar, dan isi dropdown editor.
4. `QuestionEditor.svelte` menangani dialog tambah/edit/duplikat, validasi, upload gambar,
   dan dirty check sebelum menutup.
5. `QuestionList.svelte` dan `QuestionRow.svelte` merender baris; semua aksi diberikan dari
   `App.svelte`.
6. `CsvPanel.svelte` menangani pratinjau impor, pembuatan mapel/bab, impor, template, dan ekspor.
7. Bulk aktif/nonaktif/hapus serta undo ada di `App.svelte` karena mengubah state halaman.

### Kuis (`features/quiz`)

1. `App.svelte` memuat soal aktif dan `latestUpdate` saat mount.
2. `QuizStart.svelte` mengisi filter mapel/kelas/bab, jumlah soal, dan ketersediaan.
   `HistoryList.svelte` membaca 5 sesi terakhir dari localStorage.
3. `QuizSession.svelte` memiliki state sesi (jawaban, indeks), navigasi, konfirmasi keluar, dan
   penjaga `beforeunload`.
4. Saat selesai, `QuizSession` menilai dengan `isCorrect`; `App.svelte` menyimpan riwayat lalu
   `QuizResult.svelte` menampilkan skor dan pembahasan.

### Mapel & Bab (`features/taxonomy`)

1. `App.svelte` memuat mapel, mengisi filter, lalu mengambil bab untuk mapel + kelas terpilih.
2. `TaxonomyItem.svelte` menangani rename inline. Enter menyimpan, Escape/blur membatalkan.
3. Rename yang gagal mengembalikan tombol baris (bug lama sudah diperbaiki).
4. Hapus mapel/bab ditolak jika masih dipakai soal; jumlahnya dihitung lewat
   `questionRepository.count`.

## CSV

- Parser: `CsvParser.js`, mendukung kutip ganda, newline di dalam kutip, koma atau titik koma,
  dan BOM.
- Import: `QuestionCsv.rowsToQuestions` memetakan header (Indonesia atau alias Inggris),
  membuat entity, lalu memvalidasi dengan aturan yang sama seperti editor.
- Preview impor memakai `taxonomyRepository.plan`; eksekusi memakai `ensure`, lalu
  `questionRepository.createMany`.
- Ekspor: `questionsToCsv` memakai titik koma dan BOM agar Excel locale Indonesia membuka
  kolom dengan benar. Hasil ekspor bisa diimpor kembali tanpa perubahan.
- Template: `CsvTemplate.buildTemplateCsv`, header diambil dari `CSV_COLUMNS` supaya tidak
  pernah berbeda dengan ekspor.

## Error handling

- Error tabel provider diterjemahkan di `data/remote/errors.js` sebelum keluar dari gateway.
  Contoh: `23505` menjadi "Nama itu sudah dipakai."
- UI menampilkan `error.message` lewat `setStatus` dan `showToast` di `feedback.svelte.js`;
  `StatusBar` dan `Toast` merender state itu. UI tidak pernah melihat kode Postgres.
- Error jaringan pada boot menampilkan tombol "Coba lagi" yang memanggil ulang boot.
- Operasi yang gagal tidak mengubah state lokal; misalnya toggle aktif dikembalikan ke nilai
  sebelumnya.

## Testing

`npm run check` menjalankan semua test domain dan data. `npm run check:svelte` menjalankan
`svelte-check` untuk komponen dan JSDoc. `npm run build` memastikan bundle Vite dapat dibuat.

| File | Yang dijaga |
|---|---|
| `domain/model/question/Question.test.mjs` | entity, validasi, pencocokan jawaban |
| `domain/model/question/Selection.test.mjs` | komposisi pg/isian, filter, shuffle |
| `domain/model/taxonomy/Taxonomy.test.mjs` | normalisasi nama dan key |
| `domain/model/taxonomy/TaxonomyPlan.test.mjs` | rencana impor, duplikat, case |
| `data/csv/QuestionCsv.test.mjs` | parser, impor, ekspor, round-trip template |
| `data/mapper/QuestionMapper.test.mjs` | response ke entity dan entity ke row |
| `data/contracts.test.mjs` | semua method `I*` di-override |
| `data/repository/RepositoryIntegration.test.mjs` | alur CRUD + impor dengan gateway in-memory |

`RepositoryIntegration.test.mjs` memakai `MemoryTable` yang mengimplementasi
`IRemoteTableGateway`, jadi seluruh data path bisa diuji tanpa jaringan atau Supabase.

Yang tidak tercakup test otomatis: interaksi komponen Svelte di browser, RLS Supabase, dan alur
tulis ke Supabase sungguhan. Itu perlu diverifikasi manual lewat browser setelah login.

## Mengganti provider

1. Buat folder `src/data/remote/util/provider/{provider}/`.
2. Implementasi `IRemoteTableGateway`, `IRemoteAuthGateway`, dan `IRemoteStorageGateway`.
3. Tambah `config.js` dan `index.js` yang mengekspor `createRemoteGateways()`.
4. Ubah satu import di `src/data/container.js`.
5. Tidak ada perubahan di `domain`, `mapper`, `repository`, atau `features`.

Kalau provider baru tidak punya unique index (misalnya Firestore), validasi nama unik
tidak bisa bergantung pada error database. Tambahkan pengecekan di repository dengan
`nameKey` sebelum create/rename. Batas lain yang perlu dicek: ukuran `in` untuk bulk update,
dukungan count, dan penanganan timestamp server.

## Menambah fitur

1. Tambah model dan aturan di `domain/model/{fitur}/`.
2. Tambah kontrak repository di `domain/repository/{fitur}/`.
3. Tambah kontrak data source di `data/datasource/{fitur}/`.
4. Tambah response, remote data source, dan mapper bila perlu.
5. Implementasi repository di `data/repository/{fitur}/`.
6. Rakit di `data/container.js`.
7. Buat fitur di `features/{fitur}/`; state lintas view tetap di `App.svelte`, state view di komponennya.
8. Tambah test untuk aturan dan alur data.

## Konvensi kode

- Nama variabel, fungsi, file, dan tabel: bahasa Inggris. Teks UI: bahasa Indonesia.
- Import antar-file project memakai path relatif atau alias `$lib` (Vite) dengan ekstensi `.js`
  untuk modul JavaScript.
- Helper JavaScript memakai named export; komponen Svelte berada di file `.svelte`.
- Satu file satu peran. Kalau sebuah file mulai mengurus lebih dari satu hal, pecah.
- Jangan mengimpor SDK provider di luar `data/remote/util/provider/`.
- Jangan memanggil `new *Repository` di view; gunakan instance dari `container.js`.
- State yang dipakai lintas view (daftar soal editor, pilihan bulk) tinggal di `App.svelte`.
  State milik satu view (sesi kuis, filter hasil) boleh tinggal di komponen view itu sendiri.
- Ikon memakai `Icon.svelte`; status dan toast memakai `feedback.svelte.js`.
- Tidak ada SvelteKit atau SSR; semua rendering terjadi di browser.
- Komentar hanya untuk "kenapa", bukan "apa".

## Batasan versi ini

- Satu provider aktif pada satu waktu. Tidak ada pemilihan provider saat runtime.
- Tidak ada SSR atau server; situs statis hasil `npm run build`.
- Belum ada cache offline atau service worker.
- Skor hanya dihitung di browser; belum ada penilaian server-side.
- Impor ulang file yang sama akan membuat duplikat; belum ada deduplikasi.
- Riwayat latihan hanya di perangkat itu, maksimal 20 entri.
- Belum ada fitur lapor soal.

## Dokumen terkait

- `PRD.md`: kebutuhan produk dan aturan soal.
- `docs/DESIGN.md`: arah visual dan token desain.
- `README.md`: setup, operasional harian, dan cara publish.
