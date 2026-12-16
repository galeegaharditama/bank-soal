# Question Bank

A question bank for practice: `index.html` is the editor, `quiz.html` is for the student.
Questions live in Supabase instead of Google Sheets, and the app follows PRD *Bank Soal SD* v1:
one free flow (skip, back, number strip), corrections only at the end, 5/10/20 questions.

## Setup (once)

1. Create a project at supabase.com (free plan is enough).
2. SQL Editor → paste all of `schema.sql` → Run. The script is safe to run again; it recreates the
   policies and keeps the existing rows. An existing database must run it again once to add the
   `stories` table and the story columns on `questions`.
   Coming from the older flat table (`subject`/`chapter` text columns)? **Export `questions` to CSV
   first**, then run `schema.sql`, then `migration-relations.sql` (it prints two counts that must both
   be 0), and finally `migration-drop-legacy.sql`.
3. Authentication → Users → **Add user** (email + password, confirm it). This is the editor login.
   Then Authentication → **Sign In / Providers** → Email → disable *Allow new users to sign up*.
4. Settings → **API Keys** (the old "Settings → API" page is gone). Copy **Project URL** from the top
   of that page and the **publishable key** (`sb_publishable_…`) into
   `src/data/remote/util/provider/supabase/config.js`.
   The secret key (`sb_secret_…`) never goes in this file — it bypasses row level security.
5. Install dependencies and start the dev server: `npm install`, then `npm run dev` → http://localhost:5173.
   `npm run build` writes the static site to `dist/`, and `npm run preview` serves that build.
   Opening the HTML by double-click still will not work; use the dev server or preview.

## Data model

- `subjects` — mapel. `name` is unique case-insensitively.
- `chapters` — bab, one per mapel + kelas (`subject_id`, `grade`, `name`, unique per mapel+kelas).
- `questions` — soal; stores `subject_id`, `grade` and an optional `chapter_id`. A composite foreign
  key makes it impossible to point a kelas-3 question at a kelas-4 chapter.
- `stories` — satu teks cerita milik satu mapel + kelas (+ bab opsional). Pertanyaan anggota
  menunjuk `story_id` dan menyimpan `story_position` sebagai urutan.

The editor, the quiz and the CSV import speak Indonesian (`mapel, kelas, bab, tipe, soal, gambar,
opsi_a…d, jawaban, pembahasan, aktif`); the tables keep English column names and store ids instead of
copying names around. The Supabase provider under `src/data/remote/util/provider/supabase/`
and `src/data/csv/QuestionCsv.js` translate.

Rules from PRD 6, enforced in `src/domain/model/question/Question.js`:

- `mapel` must exist (chosen from the list), `bab` is optional.
- `kelas` is 1–6, `tipe` is `pg` or `isian`.
- `pg` needs at least two options and `jawaban` must point to a filled option.
- `pembahasan` is required.
- A row saved with **Aktif** unchecked is a draft: it may be incomplete and never reaches the quiz.

## Mapel & Bab (`taxonomy.html`)

Rename once and every question follows, because questions point at ids.

- Add, rename or delete a mapel; add, rename or delete a bab per mapel + kelas.
- Deleting something still in use is refused with the count ("masih dipakai 12 soal") — move or delete
  those questions first.
- New mapel/bab can also be created by the CSV import (see below).

## Editor (`index.html`)

- **Mapel** and **Bab** are dropdowns. The bab list follows the chosen mapel + kelas and stays disabled
  until both are picked; **+ Mapel / Bab** lives on the taxonomy page.
- **Tambah soal** at the top opens the editor in a modal dialog; clicking a row (or **Edit**) opens
  the same dialog filled in, so the list keeps its filters and scroll position.
- Unsaved changes ask for confirmation on Esc, backdrop click, close or **Batal**.
- **Simpan & tambah lagi** keeps the dialog opening fresh for a typing session.
- The toolbar stays visible while scrolling: search by question text, filter by mapel/kelas.
- Each row has an **Aktif** switch (publish without opening the dialog), **Duplikat** (saves a copy as
  a draft) and **Hapus** with a 5-second **Urungkan** toast.
- Tick rows (or the header box) for bulk **Aktifkan / Nonaktifkan / Hapus**, also undoable.
- Below 760 px the list becomes cards instead of a table.
- Unchecked *Aktif* = draft, so half-written rows save without complaints.

## Soal cerita (`index.html`, `quiz.html`)

- **Buat soal cerita** di header membuka dialog khusus: isi mapel, kelas, bab (opsional) dan teks
  cerita, lalu isi satu atau beberapa blok pertanyaan. Blok bisa ditambah, dihapus (kecuali yang
  terakhir), dan digeser Naik/Turun. Satu switch **Tampilkan di latihan siswa** berlaku untuk
  cerita dan semua pertanyaannya; mati berarti semuanya tersimpan sebagai draf.
- Satu Simpan membuat cerita sekali lalu semua pertanyaan dengan urutan blok 1..N.
- Di dialog soal biasa, bagian **Soal cerita (opsional)** menawarkan *Tanpa cerita*, cerita yang
  sudah ada untuk mapel + kelas tersebut, atau *+ Cerita baru*. Memilih cerita yang ada mengunci
  mapel, kelas, dan bab mengikuti cerita. Teks cerita bisa diubah dari anggota mana pun dan
  berlaku untuk semua anggota. Isian **Pertanyaan ke-** default ke nomor terakhir + 1.
- Baris daftar soal menampilkan `Soal cerita · pertanyaan 2`, dan kotak cari ikut mencocokkan teks
  cerita. Duplikat soal anggota ikut cerita yang sama di nomor terakhir. Menghapus pertanyaan
  tidak menghapus ceritanya; cerita tanpa pertanyaan tetap bisa dipilih lagi.
- Kuis memilih cerita sebagai satu blok utuh: anggota selalu berurutan dan tidak diacak; blok yang
  tidak muat di sisa jumlah dilewati, kecuali sesi masih kosong (maka blok diambil utuh dan total
  bisa melebihi jumlah yang diminta). Urutan sesi: blok cerita, lalu soal lepas pilihan ganda,
  lalu isian. Bacaan tampil di atas pertanyaan pada setiap anggota; review punya bagian lipat
  **Bacaan**. **Ulangi semua** dan **Ulangi yang salah** menjaga blok tetap utuh dan berurutan.
- Ekspor dan impor CSV membawa keanggotaan cerita lewat kolom `cerita` dan `urutan` (lihat bagian
  CSV di bawah).

## Quiz (`quiz.html`)

1. Pick mapel, kelas and one or more bab (tap the chapter chips), then how many questions: type a
   number, or tap 5/10/20. Asking for more than the bank holds is fine — everything available is used,
   and the line under the button says how many (`12 soal tersedia (8 pilihan ganda, 4 isian) — 12 akan
   dipakai`). Empty filter → message instead of an empty screen.
2. Multiple choice comes first, then written answers. 75% of the count (rounded) is taken from `pg`,
   the rest from `isian`; when one type runs out the other fills the gap, so 20 questions on a balanced
   bank is 15 `pg` + 5 `isian`. The share lives in `PG_SHARE` (`src/domain/model/question/Selection.js`).
3. One question per card. **Lanjut** without answering skips it, **Kembali** returns, the number strip
   jumps anywhere, and answers can change until **Selesai**. No right/wrong mark or explanation yet.
4. **Selesai** with open questions asks for confirmation and names the count.
5. Result: score, then the full review (your answer, key, explanation) plus
   **Ulangi semua**, **Ulangi yang salah**, **Ganti pilihan**. Both retries keep the same questions,
   only reordered multiple choice first.
6. The last 5 sessions stay on the device (localStorage, 20 kept). The header shows
   `Data per <date>` from the newest `updated_at`.

## Import many questions (CSV)

In the editor, **Impor CSV** → **Unduh template** gives you a ready-to-fill file (header plus one
`pg` and one `isian` example, plus a two-row story example, all saved as drafts). Then choose the
file → **Periksa file**. Nothing is written until you press **Impor N soal**, and every rejected row
is listed with its line number and the reason. `sample-import.csv` in this folder is another working
example.

- Export the sheet as CSV: **File → Download → Comma-separated values** (Excel in Indonesian locale
  may save `;` instead of `,` — both work).
- Headers may be Indonesian (`mapel`, `kelas`, `soal`, …) or English (`subject`, `grade`, `prompt`, …).
  `mapel` and `soal` are required; `mapel, kelas, bab, cerita, urutan, tipe, soal, gambar,
  opsi_a…opsi_d, jawaban, pembahasan, aktif` is the full set. Common aliases (`Mata Pelajaran`,
  `Type`, `Answer`, `Story`, `Urutan`, …) work too.
- `cerita` and `urutan` mark a story member: paste the shared story text in `cerita` on every member
  row and give each row its integer `urutan` (starting at 1). Rows with the same mapel + kelas + bab +
  story text become one new story; members are ordered by `urutan`. Leave both columns empty for a
  standalone question. A story row without mapel, kelas, a valid `urutan`, or with `urutan` but no
  `cerita` is rejected.
- `tipe` accepts `pg` / `pilihan ganda` / `isian`. Unknown values reject the row.
- `aktif` accepts `ya`/`tidak` (`true`/`1` too). Missing column or blank cell means published.
- `gambar` may be an image URL from the sheet, or left empty.
- Mapel and bab that do not exist yet are **created automatically**, after the preview lists them
  ("Mapel baru akan dibuat: IPA. Bab baru akan dibuat: IPA kelas 3 · Wujud Benda."). The preview also
  says how many stories will be created ("2 cerita akan dibuat dari 4 soal.").
- Rows are validated with the same PRD rules, so invalid rows never enter the database.

Re-importing the same file creates duplicates (questions and stories) - there is no de-duplication
by `id` yet, so delete the previous batch in the editor first if you need to redo an import.

## Export questions (CSV)

Two ways, both produce a file the importer above reads back unchanged:

- **Ekspor CSV** in the toolbar exports every row that matches the current mapel/kelas filter and search box.
- Tick rows first, then **Ekspor** in the bulk bar to export only those.

Columns are the Indonesian set (`mapel, kelas, bab, cerita, urutan, tipe, soal, gambar,
opsi_a...opsi_d, jawaban, pembahasan, aktif`), separated by `;` so Excel in an Indonesian locale
opens it in columns, with a UTF-8 BOM. Story members carry their story text in `cerita` and their
order in `urutan`; standalone questions leave both empty. Export then import keeps the story
grouping and order. Drafts are included and stay `aktif = tidak`, so an export also works as a
backup before the migrations. `gambar` holds the storage path, not a full URL.

## Structure

```
src/domain/model          entities and rules (no I/O, no DOM)
src/domain/repository     repository contracts (I*Repository)
src/data/datasource       data source contracts (IRemote*DataSource, ILocal*DataSource)
src/data/gateway          IRemoteTableGateway: the only contract a provider implements for CRUD
src/data/remote           remote data sources, response shapes, mappers' input, provider folder
src/data/local            localStorage data sources
src/data/mapper           response <-> domain entity
src/data/repository       repository implementations
src/data/csv              CSV parse/export/template
src/data/container.js     composition root: the only place that picks a provider
src/features/shared       feedback store, RequireAuth, LoginForm, Topbar, Icon, ui helpers, styles
src/features/manage       editor page: App, QuestionList/Row, QuestionEditor, StoryComposer, CsvPanel
src/features/quiz         student page: App, QuizStart, QuizSession, QuizResult, HistoryList
src/features/taxonomy     mapel & bab page: App, TaxonomyItem
.github/workflows         build + deploy to GitHub Pages
```

Dependencies point inward: `features` -> `domain` contracts, and only
`src/data/container.js` knows which provider is installed. To change backend, add a folder
under `src/data/remote/util/provider/` implementing the gateways, then change one import in
`container.js`. Domain, mappers, repositories, and features stay untouched.

Tech stack, layer rules, data flow, and the provider swap guide are in
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

The UI is Svelte 5 built with Vite. The domain and data layers stay framework-free; GitHub Pages
serves the static `dist/` output.

## Checks

`npm run check` runs every `*.test.mjs` under `src`: domain rules, answer matching, taxonomy
planning, CSV round-trip, mapper, and the interface contract tests (a repository or data source
that misses a method fails). `npm run check:svelte` checks the Svelte components, and
`npm run build` verifies the production bundle.

## Publish (GitHub Pages, free)

Pages on a free GitHub account needs a **public** repository. That is fine here:
the repository holds code only — the questions stay in Supabase.

1. Create a public repository on github.com, for example `question-bank`.
2. From this folder, point it at the new repository and push:

   ```
   git remote add origin https://github.com/<your-username>/<repo>.git
   git push -u origin main
   ```

3. Repository → Settings → Pages → Source: **GitHub Actions**. The workflow in
   `.github/workflows/deploy.yml` builds `dist/` on every push to `main` and deploys it.
4. After the workflow finishes: `https://<your-username>.github.io/<repo>/` and `/quiz.html`.
   Vite uses `base: './'`, so every asset path stays relative and the subfolder URL works without changes.

### About the key in the provider config

`src/data/remote/util/provider/supabase/config.js` is downloaded by the browser, so its content
is public. The publishable key is meant to be public; the guard is the row level security in
`schema.sql` (anyone may read, only a signed-in editor may write). Wrapping it in an env variable
would not hide it either: a static site has no server, and a build step would only inline the
value into the same JS.

## Not in this version

Offline use (service worker), the report-a-question button, and any server-side scoring are PRD
v1.1/v2 items and are not implemented here.

## Free plan limits to know

- **Turn off new user sign-ups** (step 3): the publishable key is public, so anyone could
  otherwise create an account, become `authenticated` and write through RLS.
- **Pauses after 7 days without activity**; resume it from the dashboard (data is kept).
- No automatic backups: export the table to CSV now and then.
- Anyone with the quiz link can read the questions, including the `answer` column (PRD 4.2 accepts
  this for self-practice).
