import { GRADES } from '../../domain/model/question/Question.js';
import { matchesFilter } from '../../domain/model/question/Selection.js';
import {
  questionRepository,
  taxonomyRepository,
  imageRepository,
  authRepository,
  isBackendConfigured,
  backendHint,
} from '../../data/container.js';
import { $, fillSelect, fillOptions, setStatus, showToast, unique } from '../shared/ui.js';
import { mountAuth, showAppView, showLoginView } from '../shared/authView.js';
import { buildRow } from './questionRow.js';
import { createEditor } from './questionEditor.js';
import { createCsvPanel } from './csvPanel.js';

let allQuestions = [];
let visibleQuestions = [];
let subjects = [];
let chapters = [];
let selectedIds = new Set();

/* ---------- filters & list ---------- */

function renderFilters() {
  fillSelect($('subject-filter'), unique(subjects.map((subject) => subject.name).filter(Boolean)), 'Semua mapel');
  fillSelect($('grade-filter'), GRADES, 'Semua kelas', (grade) => `Kelas ${grade}`);
  fillOptions($('subject'), subjects, '— Pilih mapel —', (subject) => subject.id, (subject) => subject.name);
}

function applyFilters() {
  const subject = $('subject-filter').value;
  const grade = $('grade-filter').value;
  const query = $('search').value.trim();

  visibleQuestions = allQuestions.filter((question) => matchesFilter(question, { subject, grade, query }));

  const visibleIds = new Set(visibleQuestions.map((question) => question.id));
  selectedIds = new Set([...selectedIds].filter((id) => visibleIds.has(id)));

  renderRows();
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

  for (const question of visibleQuestions) {
    list.append(
      buildRow(question, {
        selected: selectedIds.has(question.id),
        onSelect(item, checked) {
          if (checked) selectedIds.add(item.id);
          else selectedIds.delete(item.id);
          syncSelectionUi();
        },
        onOpen: (item, mode) => editor.open(item, mode),
        onDelete: (items) => deleteQuestions(items),
        onToggleActive: setQuestionActive,
      })
    );
  }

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
    [allQuestions, subjects] = await Promise.all([questionRepository.list(), taxonomyRepository.listSubjects()]);
    chapters = await taxonomyRepository.listChapters();
    setStatus('');
    renderFilters();
    editor.setChapters(chapters);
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
    await questionRepository.setActive([question.id], toggle.checked);
    question.active = toggle.checked;
  } catch (error) {
    toggle.checked = question.active;
    showToast(error.message, null, 'error');
  }

  label.textContent = question.active ? 'Aktif' : 'Draf';
}

async function setManyActive(active) {
  const ids = [...selectedIds];

  try {
    await questionRepository.setActive(ids, active);
    for (const question of allQuestions) {
      if (selectedIds.has(question.id)) question.active = active;
    }
    selectedIds = new Set();
    renderRows();
    showToast(`${ids.length} soal ${active ? 'diaktifkan' : 'dijadikan draf'}.`);
  } catch (error) {
    showToast(error.message, null, 'error');
  }
}

async function deleteQuestions(questions) {
  const ids = questions.map((question) => question.id);
  const idSet = new Set(ids);

  try {
    await questionRepository.removeMany(ids);

    allQuestions = allQuestions.filter((question) => !idSet.has(question.id));
    selectedIds = new Set([...selectedIds].filter((id) => !idSet.has(id)));
    applyFilters();

    showToast(ids.length === 1 ? 'Soal dihapus.' : `${ids.length} soal dihapus.`, {
      label: 'Urungkan',
      run: async () => {
        try {
          await questionRepository.createMany(questions);
          await refresh();
          showToast('Penghapusan dibatalkan.');
        } catch (error) {
          showToast(error.message, null, 'error');
        }
      },
    });
  } catch (error) {
    showToast(error.message, null, 'error');
  }
}

/* ---------- composition ---------- */

const editor = createEditor({
  repository: questionRepository,
  imageRepository,
  onSaved: () => refresh(),
});

createCsvPanel({
  questionRepository,
  taxonomyRepository,
  getVisible: () => visibleQuestions,
  getSelected: () => allQuestions.filter((question) => selectedIds.has(question.id)),
  onImported: () => refresh(),
});

/* ---------- toolbar & bulk ---------- */

$('search').addEventListener('input', applyFilters);
$('subject-filter').addEventListener('change', applyFilters);
$('grade-filter').addEventListener('change', applyFilters);

$('new-question').addEventListener('click', () => editor.open());
$('empty-add').addEventListener('click', () => editor.open());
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
$('bulk-clear').addEventListener('click', () => {
  selectedIds = new Set();
  renderRows();
});
$('bulk-delete').addEventListener('click', () => {
  deleteQuestions(allQuestions.filter((question) => selectedIds.has(question.id)));
});

/* ---------- auth & boot ---------- */

async function showApp() {
  showAppView();
  await refresh({ skeleton: true });
}

mountAuth({
  auth: authRepository,
  onSignedIn: showApp,
  onSignedOut: () => {
    allQuestions = [];
    visibleQuestions = [];
    selectedIds = new Set();
  },
});

async function boot() {
  if (!isBackendConfigured) {
    setStatus(backendHint, 'error');
    return;
  }

  const user = await authRepository.currentUser().catch(() => null);
  if (user) await showApp();
  else showLoginView();
}

boot();
