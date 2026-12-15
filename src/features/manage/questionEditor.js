import { createQuestion, validateQuestion } from '../../domain/model/question/Question.js';
import { $, fillOptions, showToast } from '../shared/ui.js';

const MODE_TITLES = { add: 'Tambah soal', edit: 'Edit soal', duplicate: 'Duplikat soal' };

/**
 * The editor dialog. Owns the form, its dirty check and the save call;
 * the page owns the list and gets called back after a save.
 */
export function createEditor({ repository, imageRepository, onSaved }) {
  const dialog = $('editor-dialog');

  let chapters = [];
  let editingId = null;
  let editingImagePath = null;
  let editorMode = 'add';
  let opener = null;
  let snapshot = '';

  function syncTypeFields() {
    const isChoice = $('type').value === 'pg';
    $('option-fields').hidden = !isChoice;
    $('answer').placeholder = isChoice ? 'A / B / C / D' : 'mencair|melebur';
    $('answer-hint').textContent = isChoice
      ? 'Tulis huruf opsi yang benar, misalnya A.'
      : 'Pisahkan beberapa jawaban benar dengan tanda |, misalnya mencair|melebur.';
  }

  function setType(type) {
    $('type').value = type;
    for (const button of document.querySelectorAll('[data-type]')) {
      button.setAttribute('aria-pressed', String(button.dataset.type === type));
    }
    syncTypeFields();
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

  function refreshChapterOptions(selectedId = '') {
    const subjectId = $('subject').value;
    const grade = $('grade').value;
    const list = chapters.filter(
      (chapter) => chapter.subjectId === subjectId && String(chapter.grade) === grade
    );

    fillOptions($('chapter'), list, '— Tanpa bab —', (chapter) => chapter.id, (chapter) => chapter.name);
    const needsContext = !subjectId || !grade;
    $('chapter').disabled = needsContext;
    $('chapter-hint').hidden = !needsContext;
    $('chapter').value = list.some((chapter) => chapter.id === selectedId) ? selectedId : '';
  }

  function open(question = null, mode = 'add') {
    editorMode = mode;
    const source = mode === 'duplicate' ? { ...question, id: null, active: false } : question;

    editingId = mode === 'edit' ? question.id : null;
    editingImagePath = source?.imagePath ?? null;

    $('editor-title').textContent = MODE_TITLES[mode];
    $('save').textContent = mode === 'edit' ? 'Simpan perubahan' : 'Simpan';
    $('save-more').hidden = mode !== 'add';

    $('subject').value = source?.subjectId ?? '';
    $('grade').value = source?.grade ? String(source.grade) : '';
    refreshChapterOptions(source?.chapterId ?? '');
    setType(source?.type ?? 'pg');
    $('prompt').value = source?.prompt ?? '';
    $('option-a').value = source?.optionA ?? '';
    $('option-b').value = source?.optionB ?? '';
    $('option-c').value = source?.optionC ?? '';
    $('option-d').value = source?.optionD ?? '';
    $('answer').value = source?.answer ?? '';
    $('explanation').value = source?.explanation ?? '';
    $('active').checked = Boolean(source?.active);
    $('image').value = '';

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
  for (const button of document.querySelectorAll('[data-type]')) {
    button.addEventListener('click', () => setType(button.dataset.type));
  }
  $('subject').addEventListener('change', () => refreshChapterOptions());
  $('grade').addEventListener('change', () => refreshChapterOptions());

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
      if (file) draft.imagePath = await imageRepository.upload(file);

      if (isEdit) await repository.update(editingId, draft);
      else await repository.create(draft);

      dialog.close();
      await onSaved();
      showToast(isEdit ? 'Soal diperbarui.' : 'Soal ditambahkan.');
      if (alsoNew) open();
    } catch (error) {
      setErrors([error.message]);
    } finally {
      $('save').disabled = false;
    }
  });

  return {
    open,
    setChapters(next) {
      chapters = next;
    },
  };
}
