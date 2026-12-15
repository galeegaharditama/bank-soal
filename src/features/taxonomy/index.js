import { GRADES } from '../../domain/model/question/Question.js';
import { validateName } from '../../domain/model/taxonomy/Taxonomy.js';
import {
  questionRepository,
  taxonomyRepository,
  authRepository,
  isBackendConfigured,
  backendHint,
} from '../../data/container.js';
import { $, fillOptions, setStatus, showToast } from '../shared/ui.js';
import { mountAuth, showAppView, showLoginView } from '../shared/authView.js';
import { listItem } from './listItem.js';

let subjects = [];
let chapters = [];

const currentSubjectId = () => $('filter-subject').value;
const currentGrade = () => Number($('filter-grade').value) || null;

function emptyState(list, message) {
  const empty = document.createElement('li');
  empty.className = 'muted';
  empty.textContent = message;
  list.append(empty);
}

function setFormError(id, message = '') {
  const box = $(id);
  if (!box) return;
  box.textContent = message;
  box.hidden = !message;
}

function renderSubjects() {
  const list = $('subject-list');
  list.replaceChildren();
  $('subject-count').textContent = subjects.length ? `${subjects.length} mapel` : '';

  if (!subjects.length) {
    emptyState(list, 'Belum ada mapel. Tambah mapel pertama di atas.');
    return;
  }

  for (const subject of subjects) {
    list.append(
      listItem(subject.name, 'mapel', {
        onRename: (name) => renameSubject(subject, name),
        onDelete: (showNote) => deleteSubject(subject, showNote),
      })
    );
  }
}

function renderChapters() {
  const list = $('chapter-list');
  list.replaceChildren();
  const hasContext = Boolean(currentSubjectId() && currentGrade());
  $('chapter-form').querySelector('button').disabled = !hasContext;
  $('chapter-name').disabled = !hasContext;
  $('chapter-count').textContent = hasContext && chapters.length ? `${chapters.length} bab` : '';

  if (!subjects.length) {
    emptyState(list, 'Buat mapel dulu.');
    return;
  }

  if (!hasContext) {
    emptyState(list, 'Pilih mapel dan kelas dulu.');
    return;
  }

  if (!chapters.length) {
    emptyState(list, 'Belum ada bab untuk pilihan ini.');
    return;
  }

  for (const chapter of chapters) {
    list.append(
      listItem(chapter.name, 'bab', {
        onRename: (name) => renameChapter(chapter, name),
        onDelete: (showNote) => deleteChapter(chapter, showNote),
      })
    );
  }
}

function renderFilters() {
  fillOptions($('filter-subject'), subjects, '— Pilih mapel —', (subject) => subject.id, (subject) => subject.name);
  fillOptions($('filter-grade'), GRADES, '— Pilih kelas —', (grade) => grade, (grade) => `Kelas ${grade}`);

  if (!currentSubjectId() && subjects.length) $('filter-subject').value = subjects[0].id;
  if (!currentGrade()) $('filter-grade').value = String(GRADES[0]);
}

async function loadAll({ showLoading = false } = {}) {
  if (showLoading) {
    $('loading').hidden = false;
    $('taxonomy-content').hidden = true;
  }

  try {
    subjects = await taxonomyRepository.listSubjects();
    renderFilters();
    await loadChapters();
    renderSubjects();
    setStatus('');
  } finally {
    $('loading').hidden = true;
    $('taxonomy-content').hidden = false;
  }
}

async function loadChapters() {
  const subjectId = currentSubjectId();
  const grade = currentGrade();

  chapters = subjectId && grade ? await taxonomyRepository.listChapters({ subjectId, grade }) : [];
  renderChapters();
}

async function renameSubject(subject, name) {
  const errors = validateName(name, 'Nama mapel');
  if (errors.length) {
    showToast(errors.join(' '), null, 'error');
    return false;
  }

  try {
    await taxonomyRepository.renameSubject(subject.id, name);
    await loadAll();
    showToast('Mapel diperbarui.');
    return true;
  } catch (error) {
    showToast(error.message, null, 'error');
    return false;
  }
}

async function deleteSubject(subject, showNote) {
  try {
    const used = await questionRepository.count({ subjectId: subject.id });
    if (used) {
      showNote(`dipakai ${used} soal`);
      return;
    }

    if (!confirm(`Hapus mapel "${subject.name}"?`)) return;

    await taxonomyRepository.removeSubject(subject.id);
    await loadAll();
    showToast('Mapel dihapus.');
  } catch (error) {
    showNote(error.message, 'error');
  }
}

async function renameChapter(chapter, name) {
  const errors = validateName(name, 'Nama bab');
  if (errors.length) {
    showToast(errors.join(' '), null, 'error');
    return false;
  }

  try {
    await taxonomyRepository.renameChapter(chapter.id, name);
    await loadChapters();
    showToast('Bab diperbarui.');
    return true;
  } catch (error) {
    showToast(error.message, null, 'error');
    return false;
  }
}

async function deleteChapter(chapter, showNote) {
  try {
    const used = await questionRepository.count({ chapterId: chapter.id });
    if (used) {
      showNote(`dipakai ${used} soal`);
      return;
    }

    if (!confirm(`Hapus bab "${chapter.name}"?`)) return;

    await taxonomyRepository.removeChapter(chapter.id);
    await loadChapters();
    showToast('Bab dihapus.');
  } catch (error) {
    showNote(error.message, 'error');
  }
}

$('subject-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  setFormError('subject-error');

  const errors = validateName($('subject-name').value, 'Nama mapel');
  if (errors.length) {
    setFormError('subject-error', errors.join(' '));
    $('subject-name').focus();
    return;
  }

  try {
    await taxonomyRepository.createSubject($('subject-name').value);
    $('subject-name').value = '';
    await loadAll();
    showToast('Mapel ditambahkan.');
  } catch (error) {
    setFormError('subject-error', error.message);
  }
});

$('chapter-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  setFormError('chapter-error');

  const errors = validateName($('chapter-name').value, 'Nama bab');
  if (errors.length) {
    setFormError('chapter-error', errors.join(' '));
    $('chapter-name').focus();
    return;
  }

  try {
    await taxonomyRepository.createChapter({
      subjectId: currentSubjectId(),
      grade: currentGrade(),
      name: $('chapter-name').value,
    });
    $('chapter-name').value = '';
    await loadChapters();
    showToast('Bab ditambahkan.');
  } catch (error) {
    setFormError('chapter-error', error.message);
  }
});

$('subject-name').addEventListener('input', () => setFormError('subject-error'));
$('chapter-name').addEventListener('input', () => setFormError('chapter-error'));

$('filter-subject').addEventListener('change', () => {
  loadChapters().catch((error) => showToast(error.message, null, 'error'));
});

$('filter-grade').addEventListener('change', () => {
  loadChapters().catch((error) => showToast(error.message, null, 'error'));
});

async function showApp() {
  showAppView();
  try {
    await loadAll({ showLoading: true });
  } catch (error) {
    $('loading').hidden = true;
    $('taxonomy-content').hidden = true;
    setStatus(error.message, 'error', () => showApp());
  }
}

mountAuth({
  auth: authRepository,
  onSignedIn: showApp,
  onSignedOut: () => {
    subjects = [];
    chapters = [];
  },
});

async function boot() {
  if (!isBackendConfigured) {
    $('loading').hidden = true;
    setStatus(backendHint, 'error');
    return;
  }

  try {
    const user = await authRepository.currentUser().catch(() => null);
    if (user) await showApp();
    else {
      $('loading').hidden = true;
      showLoginView();
    }
  } catch (error) {
    $('loading').hidden = true;
    setStatus(error.message, 'error', boot);
  }
}

boot();
