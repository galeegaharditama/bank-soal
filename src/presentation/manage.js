import { createQuestion, validateQuestion, GRADES } from '../domain/Question.js';
import { SupabaseQuestionRepository } from '../data/SupabaseQuestionRepository.js';
import { SupabaseTaxonomyRepository } from '../data/SupabaseTaxonomyRepository.js';
import { uploadImage } from '../data/imageStorage.js';
import { rowsToQuestions, questionsToCsv } from '../data/csv.js';
import { buildTemplateCsv, TEMPLATE_FILE_NAME } from '../data/csvTemplate.js';
import { signIn, signOut, currentUser } from '../data/auth.js';
import { fillSelect, fillOptions, unique } from './dom.js';
import { SUPABASE_URL } from '../config.js';

const repository = new SupabaseQuestionRepository();
const taxonomy = new SupabaseTaxonomyRepository();
const $ = (id) => document.getElementById(id);
const dialog = $('editor-dialog');

const TYPE_LABELS = { pg: 'Pilihan ganda', isian: 'Isian' };

let allQuestions = [];
let visibleQuestions = [];
let subjects = [];
let chapters = [];
let selectedIds = new Set();
let editingId = null;
let editingImagePath = null;
let editorMode = 'add';
let opener = null;
let snapshot = '';
let toastTimer = 0;
let pendingImport = [];

/* ---------- page status & toast ---------- */

function setStatus(message, tone = 'info', retry = null) {
  const status = $('status');
  status.replaceChildren();
  status.textContent = message;
  status.dataset.tone = tone;
  status.hidden = !message;
  if (!retry) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'secondary';
  button.textContent = 'Coba lagi';
  button.addEventListener('click', retry);
  status.append(button);
}

function showToast(message, action = null) {
  const toast = $('toast');
  toast.replaceChildren();

  const text = document.createElement('span');
  text.textContent = message;
  toast.append(text);

  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'link';
    button.textContent = action.label;
    button.addEventListener('click', () => {
      toast.hidden = true;
      action.run();
    });
    toast.append(button);
  }

  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, action ? 6000 : 3500);
}

/* ---------- auth ---------- */

function showLogin() {
  if (dialog.open) dialog.close();
  $('login-view').hidden = false;
  $('app-view').hidden = true;
  $('topbar-nav').hidden = true;
  $('sign-out').hidden = true;
}

async function showApp() {
  $('login-view').hidden = true;
  $('app-view').hidden = false;
  $('topbar-nav').hidden = false;
  $('sign-out').hidden = false;
  await refresh({ skeleton: true });
}

/* ---------- filters & list ---------- */

function renderFilters() {
  const subjectNames = unique(subjects.map((subject) => subject.name).filter(Boolean));

  fillSelect($('subject-filter'), subjectNames, 'Semua mapel');
  fillSelect($('grade-filter'), GRADES, 'Semua kelas', (grade) => `Kelas ${grade}`);

  fillOptions($('subject'), subjects, '— Pilih mapel —', (subject) => subject.id, (subject) => subject.name);
  refreshChapterOptions();
}

function refreshChapterOptions(selectedId = '') {
  const subjectId = $('subject').value;
  const grade = $('grade').value;
  const list = chapters.filter(
    (chapter) => chapter.subjectId === subjectId && String(chapter.grade) === grade
  );

  fillOptions($('chapter'), list, '— Tanpa bab —', (chapter) => chapter.id, (chapter) => chapter.name);
  $('chapter').disabled = !subjectId || !grade;
  $('chapter').value = list.some((chapter) => chapter.id === selectedId) ? selectedId : '';
}

function applyFilters() {
  const subject = $('subject-filter').value;
  const grade = $('grade-filter').value;
  const query = $('search').value.trim().toLowerCase();

  visibleQuestions = allQuestions.filter((question) => {
    if (subject && question.subject !== subject) return false;
    if (grade && String(question.grade) !== grade) return false;
    if (!query) return true;

    return [question.prompt, question.chapter, question.subject]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(query);
  });

  const visibleIds = new Set(visibleQuestions.map((question) => question.id));
  selectedIds = new Set([...selectedIds].filter((id) => visibleIds.has(id)));

  renderRows();
}

function ghostButton(label, onClick, variant = '') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `ghost ${variant}`.trim();
  button.textContent = label;
  button.addEventListener('click', onClick);
  return button;
}

function statusCell(question) {
  const node = document.createElement('div');
  node.className = 'cell-status';

  const label = document.createElement('label');
  label.className = 'switch';

  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  toggle.checked = question.active;
  toggle.setAttribute('aria-label', `Tayangkan soal: ${question.prompt ?? ''}`);
  toggle.addEventListener('change', () => setQuestionActive(question, toggle));

  const text = document.createElement('span');
  text.textContent = question.active ? 'Aktif' : 'Draf';

  label.append(toggle, text);
  node.append(label);
  return node;
}

function buildRow(question) {
  const row = document.createElement('div');
  row.className = selectedIds.has(question.id) ? 'question-row picked' : 'question-row';

  const check = document.createElement('div');
  check.className = 'cell-check';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = selectedIds.has(question.id);
  box.setAttribute('aria-label', `Pilih soal: ${question.prompt ?? ''}`);
  box.addEventListener('change', () => {
    if (box.checked) selectedIds.add(question.id);
    else selectedIds.delete(question.id);
    row.classList.toggle('picked', box.checked);
    syncSelectionUi();
  });
  check.append(box);

  const main = document.createElement('div');
  main.className = 'cell-main';

  const prompt = document.createElement('div');
  prompt.className = 'cell-soal';
  prompt.textContent = question.prompt || '—';

  const meta = document.createElement('div');
  meta.className = 'cell-meta';
  meta.textContent = [
    question.subject,
    question.grade ? `Kelas ${question.grade}` : null,
    question.chapter,
    TYPE_LABELS[question.type],
  ]
    .filter(Boolean)
    .join(' · ');

  main.append(prompt, meta);

  const actions = document.createElement('div');
  actions.className = 'cell-actions';

  const menu = document.createElement('details');
  menu.className = 'menu';

  const summary = document.createElement('summary');
  summary.textContent = '···';
  summary.setAttribute('aria-label', `Aksi untuk soal: ${question.prompt ?? ''}`);

  const panel = document.createElement('div');
  panel.className = 'menu-panel';

  const editButton = ghostButton('Edit', () => openEditor(question, 'edit'));
  editButton.setAttribute('aria-label', `Edit soal: ${question.prompt ?? ''}`);

  const duplicateButton = ghostButton('Duplikat', () => openEditor(question, 'duplicate'));
  duplicateButton.setAttribute('aria-label', `Duplikat soal: ${question.prompt ?? ''}`);

  const deleteButton = ghostButton('Hapus', () => deleteQuestions([question]), 'danger');
  deleteButton.setAttribute('aria-label', `Hapus soal: ${question.prompt ?? ''}`);

  panel.append(editButton, duplicateButton, deleteButton);
  panel.addEventListener('click', (event) => {
    if (event.target.closest('button')) menu.open = false;
  });

  menu.append(summary, panel);
  actions.append(menu);

  row.append(check, main, statusCell(question), actions);

  row.addEventListener('click', (event) => {
    if (event.target.closest('button, input, label, a, summary, .menu-panel')) return;
    openEditor(question, 'edit');
  });

  return row;
}

function syncSelectionUi() {
  $('select-all').checked =
    visibleQuestions.length > 0 && visibleQuestions.every((question) => selectedIds.has(question.id));
  $('select-all').indeterminate = !$('select-all').checked && selectedIds.size > 0;

  $('bulk-bar').hidden = selectedIds.size === 0;
  $('bulk-count').textContent = `${selectedIds.size} dipilih`;
}

function renderRows() {
  const list = $('question-list');
  list.replaceChildren();

  for (const question of visibleQuestions) list.append(buildRow(question));

  $('count').textContent =
    visibleQuestions.length === allQuestions.length
      ? `${allQuestions.length} soal`
      : `${visibleQuestions.length} dari ${allQuestions.length} soal`;

  syncSelectionUi();

  const filtering = allQuestions.length > 0;
  $('empty-state').hidden = visibleQuestions.length > 0;
  $('empty-text').textContent = filtering
    ? 'Tidak ada soal yang cocok. Hapus filter atau kata kunci.'
    : 'Belum ada soal.';
  $('empty-add').hidden = filtering;
  $('empty-import').hidden = filtering;
  $('empty-clear').hidden = !filtering;
}

function renderSkeleton() {
  const list = $('question-list');
  list.replaceChildren();
  list.setAttribute('aria-busy', 'true');

  for (let i = 0; i < 4; i++) {
    const row = document.createElement('div');
    row.className = 'skeleton-row';
    row.append(document.createElement('i'), document.createElement('i'));
    list.append(row);
  }

  $('count').textContent = 'Memuat soal…';
  $('empty-state').hidden = true;
}

async function refresh({ skeleton = false } = {}) {
  if (skeleton) renderSkeleton();

  try {
    [allQuestions, subjects] = await Promise.all([repository.list(), taxonomy.listSubjects()]);
    chapters = await taxonomy.listChapters();
    renderFilters();
    applyFilters();
  } catch (error) {
    setStatus(error.message, 'error', () => refresh({ skeleton: true }));
  } finally {
    $('question-list').removeAttribute('aria-busy');
  }
}

/* ---------- row actions ---------- */

async function setQuestionActive(question, toggle) {
  const label = toggle.parentElement.querySelector('span');

  try {
    await repository.setActive([question.id], toggle.checked);
    question.active = toggle.checked;
  } catch (error) {
    toggle.checked = question.active;
    setStatus(error.message, 'error');
  }

  label.textContent = question.active ? 'Aktif' : 'Draf';
}

async function setManyActive(active) {
  const ids = [...selectedIds];

  try {
    await repository.setActive(ids, active);
    for (const question of allQuestions) {
      if (ids.includes(question.id)) question.active = active;
    }
    selectedIds = new Set();
    renderRows();
    showToast(`${ids.length} soal ${active ? 'diaktifkan' : 'dijadikan draf'}.`);
  } catch (error) {
    setStatus(error.message, 'error');
  }
}

async function deleteQuestions(questions) {
  const ids = questions.map((question) => question.id);

  try {
    await repository.removeMany(ids);

    allQuestions = allQuestions.filter((question) => !ids.includes(question.id));
    selectedIds = new Set([...selectedIds].filter((id) => !ids.includes(id)));
    applyFilters();

    showToast(ids.length === 1 ? 'Soal dihapus.' : `${ids.length} soal dihapus.`, {
      label: 'Urungkan',
      run: async () => {
        try {
          await repository.createMany(questions);
          await refresh();
          showToast('Penghapusan dibatalkan.');
        } catch (error) {
          setStatus(error.message, 'error');
        }
      },
    });
  } catch (error) {
    setStatus(error.message, 'error');
  }
}

/* ---------- editor dialog ---------- */

function syncTypeFields() {
  const isChoice = $('type').value === 'pg';
  $('option-fields').hidden = !isChoice;
  $('answer').placeholder = isChoice ? 'A / B / C / D' : 'mencair|melebur';
}

const formSnapshot = () =>
  JSON.stringify([
    $('subject').value,
    $('grade').value,
    $('chapter').value,
    $('type').value,
    $('prompt').value,
    $('option-a').value,
    $('option-b').value,
    $('option-c').value,
    $('option-d').value,
    $('answer').value,
    $('explanation').value,
    $('active').checked,
    $('image').value,
    editingImagePath,
  ]);

function setErrors(errors) {
  const box = $('editor-errors');
  box.replaceChildren();
  box.hidden = !errors.length;
  if (!errors.length) return;

  const list = document.createElement('ul');
  for (const error of errors) {
    const item = document.createElement('li');
    item.textContent = error;
    list.append(item);
  }

  box.append(list);
  box.focus();
}

function openEditor(question = null, mode = 'add') {
  editorMode = mode;
  const source = mode === 'duplicate' ? { ...question, id: null, active: false } : question;

  editingId = mode === 'edit' ? question.id : null;
  editingImagePath = source?.imagePath ?? null;

  $('editor-title').textContent = { add: 'Tambah soal', edit: 'Edit soal', duplicate: 'Duplikat soal' }[mode];
  $('save').textContent = mode === 'edit' ? 'Simpan perubahan' : 'Simpan';
  $('save-more').hidden = mode !== 'add';

  $('subject').value = source?.subjectId ?? '';
  $('grade').value = source?.grade ? String(source.grade) : '';
  refreshChapterOptions(source?.chapterId ?? '');
  $('type').value = source?.type ?? 'pg';
  $('prompt').value = source?.prompt ?? '';
  $('option-a').value = source?.optionA ?? '';
  $('option-b').value = source?.optionB ?? '';
  $('option-c').value = source?.optionC ?? '';
  $('option-d').value = source?.optionD ?? '';
  $('answer').value = source?.answer ?? '';
  $('explanation').value = source?.explanation ?? '';
  $('active').checked = Boolean(source?.active);
  $('image').value = '';

  syncTypeFields();
  setErrors([]);
  snapshot = formSnapshot();

  opener = document.activeElement;
  dialog.showModal();
  $('subject').focus();
}

function requestClose() {
  if (formSnapshot() !== snapshot && !confirm('Perubahan belum disimpan. Tutup saja?')) return;
  dialog.close();
}

dialog.addEventListener('close', () => {
  if (opener?.isConnected) opener.focus();
  opener = null;
});

dialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  requestClose();
});

dialog.addEventListener('click', (event) => {
  if (event.target === dialog) requestClose();
});

$('editor-close').addEventListener('click', requestClose);
$('cancel').addEventListener('click', requestClose);
$('type').addEventListener('change', syncTypeFields);
$('subject').addEventListener('change', () => refreshChapterOptions());
$('grade').addEventListener('change', () => refreshChapterOptions());
$('new-question').addEventListener('click', () => openEditor());

$('editor-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const alsoNew = event.submitter?.id === 'save-more';
  const isEdit = editorMode === 'edit';

  const draft = createQuestion({
    subjectId: $('subject').value || null,
    chapterId: $('chapter').value || null,
    grade: $('grade').value,
    type: $('type').value,
    prompt: $('prompt').value,
    optionA: $('option-a').value,
    optionB: $('option-b').value,
    optionC: $('option-c').value,
    optionD: $('option-d').value,
    answer: $('answer').value,
    explanation: $('explanation').value,
    imagePath: editingImagePath,
    active: $('active').checked,
  });

  const errors = validateQuestion(draft);
  if (errors.length) {
    setErrors(errors);
    return;
  }

  const file = $('image').files[0];
  $('save').disabled = true;

  try {
    if (file) draft.imagePath = await uploadImage(file);

    if (isEdit) await repository.update(editingId, draft);
    else await repository.create(draft);

    dialog.close();
    await refresh();
    showToast(isEdit ? 'Soal diperbarui.' : 'Soal ditambahkan.');
    if (alsoNew) openEditor();
  } catch (error) {
    setErrors([error.message]);
  } finally {
    $('save').disabled = false;
  }
});

/* ---------- toolbar & bulk ---------- */

$('search').addEventListener('input', applyFilters);
$('subject-filter').addEventListener('change', applyFilters);
$('grade-filter').addEventListener('change', applyFilters);

$('import-toggle').addEventListener('click', () => {
  $('import-card').open = true;
  $('import-card').scrollIntoView({ block: 'nearest' });
  $('import-file').focus();
});

$('empty-add').addEventListener('click', () => openEditor());
$('empty-import').addEventListener('click', () => $('import-toggle').click());
$('empty-clear').addEventListener('click', () => {
  $('search').value = '';
  $('subject-filter').value = '';
  $('grade-filter').value = '';
  applyFilters();
});

$('select-all').addEventListener('change', (event) => {
  selectedIds = event.target.checked ? new Set(visibleQuestions.map((question) => question.id)) : new Set();
  renderRows();
});

$('bulk-activate').addEventListener('click', () => setManyActive(true));
$('bulk-deactivate').addEventListener('click', () => setManyActive(false));
$('export-csv').addEventListener('click', () => exportCsv(visibleQuestions));
$('bulk-export').addEventListener('click', () =>
  exportCsv(allQuestions.filter((question) => selectedIds.has(question.id)), 'terpilih')
);
$('bulk-clear').addEventListener('click', () => {
  selectedIds = new Set();
  renderRows();
});
$('bulk-delete').addEventListener('click', () => {
  deleteQuestions(allQuestions.filter((question) => selectedIds.has(question.id)));
});

/* ---------- auth wiring ---------- */

$('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  setStatus('Masuk…');

  try {
    await signIn($('login-email').value.trim(), $('login-password').value);
    setStatus('');
    await showApp();
  } catch (error) {
    setStatus(error.message, 'error');
  }
});

$('sign-out').addEventListener('click', async () => {
  await signOut();
  allQuestions = [];
  visibleQuestions = [];
  selectedIds = new Set();
  showLogin();
});

/* ---------- CSV export ---------- */

const filterSlug = () => {
  const name = ($('subject-filter').value || 'semua-mapel').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const grade = $('grade-filter').value ? `kelas-${$('grade-filter').value}` : 'semua-kelas';
  return `${name}-${grade}`;
};

const today = () => {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

function exportCsv(questions, suffix = '') {
  if (!questions.length) {
    setStatus('Tidak ada soal untuk diekspor.', 'error');
    return;
  }

  const nama = `soal-${filterSlug()}${suffix ? `-${suffix}` : ''}-${today()}.csv`;
  const url = URL.createObjectURL(new Blob([questionsToCsv(questions)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');

  link.href = url;
  link.download = nama;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  setStatus(`${questions.length} soal diekspor ke ${nama}.`, 'success');
}

/* ---------- CSV import ---------- */

function renderImportReport(questions, rejected, plan) {
  const report = $('import-report');
  report.replaceChildren();

  const summary = document.createElement('p');
  summary.textContent = rejected.length
    ? `${questions.length} soal siap diimpor, ${rejected.length} baris ditolak.`
    : `${questions.length} soal siap diimpor.`;
  report.append(summary);

  if (plan?.missingSubjects.length) {
    const line = document.createElement('p');
    line.className = 'muted';
    line.textContent = `Mapel baru akan dibuat: ${plan.missingSubjects.join(', ')}.`;
    report.append(line);
  }

  if (plan?.missingChapters.length) {
    const line = document.createElement('p');
    line.className = 'muted';
    const shown = plan.missingChapters.slice(0, 5).map(
      (chapter) => `${chapter.subjectName} kelas ${chapter.grade} · ${chapter.name}`
    );
    const rest = plan.missingChapters.length - shown.length;
    line.textContent = `Bab baru akan dibuat: ${shown.join('; ')}${rest > 0 ? `; dan ${rest} lainnya` : ''}.`;
    report.append(line);
  }

  if (!rejected.length) return;

  const list = document.createElement('ul');
  list.className = 'reject-list';

  for (const entry of rejected.slice(0, 50)) {
    const item = document.createElement('li');
    item.textContent = `Baris ${entry.line}: ${entry.errors.join(' ')}`;
    list.append(item);
  }

  report.append(list);

  if (rejected.length > 50) {
    const rest = document.createElement('p');
    rest.className = 'muted';
    rest.textContent = `…dan ${rejected.length - 50} baris lain.`;
    report.append(rest);
  }
}

$('import-template').addEventListener('click', () => {
  const blob = new Blob([buildTemplateCsv()], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = TEMPLATE_FILE_NAME;
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$('import-preview').addEventListener('click', async () => {
  const file = $('import-file').files[0];
  if (!file) {
    setStatus('Pilih file CSV dulu.', 'error');
    return;
  }

  try {
    const { questions, rejected } = rowsToQuestions(await file.text());
    const plan = await taxonomy.plan(questions);

    pendingImport = questions;
    renderImportReport(questions, rejected, plan);

    $('import-save').hidden = questions.length === 0;
    $('import-save').textContent = `Impor ${questions.length} soal`;
    setStatus('');
  } catch (error) {
    pendingImport = [];
    $('import-save').hidden = true;
    $('import-report').replaceChildren();
    setStatus(error.message, 'error');
  }
});

$('import-save').addEventListener('click', async () => {
  if (!pendingImport.length) return;

  const count = pendingImport.length;

  try {
    setStatus('Mengimpor…');

    const lookups = await taxonomy.ensure(pendingImport);
    for (const question of pendingImport) {
      question.subjectId = lookups.subjectIdFor(question.subject);
      question.chapterId = lookups.chapterIdFor(question);
    }

    await repository.createMany(pendingImport);

    pendingImport = [];
    $('import-file').value = '';
    $('import-report').replaceChildren();
    $('import-save').hidden = true;
    await refresh();
    setStatus(`${count} soal diimpor.`, 'success');
  } catch (error) {
    setStatus(`Impor gagal: ${error.message}`, 'error');
  }
});

async function boot() {
  if (SUPABASE_URL.includes('YOUR-PROJECT')) {
    setStatus('Isi SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY di src/config.js dulu.', 'error');
    return;
  }

  const user = await currentUser().catch(() => null);
  if (user) await showApp();
  else showLogin();
}

boot();
