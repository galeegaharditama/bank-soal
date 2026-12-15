import { rowsToQuestions, questionsToCsv } from '../../data/csv/QuestionCsv.js';
import { buildTemplateCsv, TEMPLATE_FILE_NAME } from '../../data/csv/CsvTemplate.js';
import { $, downloadText, showToast } from '../shared/ui.js';

const today = () => {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const filterSlug = () => {
  const name = ($('subject-filter').value || 'semua-mapel').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const grade = $('grade-filter').value ? `kelas-${$('grade-filter').value}` : 'semua-kelas';
  return `${name}-${grade}`;
};

function renderImportReport(questions, rejected, plan) {
  const report = $('import-report');
  report.replaceChildren();

  const summary = document.createElement('p');
  summary.className = 'import-summary';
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

/** CSV import and export for the editor page. */
export function createCsvPanel({ questionRepository, taxonomyRepository, getVisible, getSelected, onImported }) {
  let pendingImport = [];
  const dialog = $('import-dialog');
  const errorBox = $('import-error');

  function setImportError(message = '') {
    errorBox.textContent = message;
    errorBox.hidden = !message;
  }

  function openImport() {
    setImportError();
    dialog.showModal();
    $('import-file').focus();
  }

  function closeImport() {
    setImportError();
    dialog.close();
  }

  function exportCsv(questions, suffix = '') {
    if (!questions.length) {
      showToast('Tidak ada soal untuk diekspor.', null, 'error');
      return;
    }

    const name = `soal-${filterSlug()}${suffix ? `-${suffix}` : ''}-${today()}.csv`;
    downloadText(name, questionsToCsv(questions));
    showToast(`${questions.length} soal diekspor ke ${name}.`);
  }

  $('import-toggle').addEventListener('click', openImport);
  $('import-close').addEventListener('click', closeImport);
  $('import-cancel').addEventListener('click', closeImport);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeImport();
  });

  $('import-template').addEventListener('click', () => {
    downloadText(TEMPLATE_FILE_NAME, buildTemplateCsv());
  });

  $('import-preview').addEventListener('click', async () => {
    setImportError();
    const file = $('import-file').files[0];
    if (!file) {
      setImportError('Pilih file CSV dulu.');
      $('import-file').focus();
      return;
    }

    try {
      const { questions, rejected } = rowsToQuestions(await file.text());
      const plan = await taxonomyRepository.plan(questions);

      pendingImport = questions;
      renderImportReport(questions, rejected, plan);

      $('import-save').hidden = questions.length === 0;
      $('import-save').textContent = `Impor ${questions.length} soal`;
    } catch (error) {
      pendingImport = [];
      $('import-save').hidden = true;
      $('import-report').replaceChildren();
      setImportError(error.message);
    }
  });

  $('import-save').addEventListener('click', async () => {
    if (!pendingImport.length) return;

    const count = pendingImport.length;
    const saveButton = $('import-save');
    saveButton.disabled = true;
    setImportError();

    try {
      const lookups = await taxonomyRepository.ensure(pendingImport);
      for (const question of pendingImport) {
        question.subjectId = lookups.subjectIdFor(question.subject);
        question.chapterId = lookups.chapterIdFor(question);
      }

      await questionRepository.createMany(pendingImport);

      pendingImport = [];
      $('import-file').value = '';
      $('import-report').replaceChildren();
      saveButton.hidden = true;
      dialog.close();
      await onImported();
      showToast(`${count} soal diimpor.`);
    } catch (error) {
      setImportError(`Impor gagal: ${error.message}`);
    } finally {
      saveButton.disabled = false;
    }
  });

  $('export-csv').addEventListener('click', () => exportCsv(getVisible()));
  $('bulk-export').addEventListener('click', () => exportCsv(getSelected(), 'terpilih'));
}
