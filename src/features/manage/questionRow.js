import { TYPE_LABELS, createIcon } from '../shared/ui.js';

export function ghostButton(label, onClick, variant = '') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `ghost ${variant}`.trim();
  button.textContent = label;
  button.addEventListener('click', onClick);
  return button;
}

function statusCell(question, onToggleActive) {
  const node = document.createElement('div');
  node.className = 'cell-status';

  const label = document.createElement('label');
  label.className = 'switch';

  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  toggle.checked = question.active;
  toggle.setAttribute('aria-label', `Tayangkan soal: ${question.prompt ?? ''}`);
  toggle.addEventListener('change', () => onToggleActive(question, toggle));

  const text = document.createElement('span');
  text.className = 'switch-text';
  text.textContent = question.active ? 'Aktif' : 'Draf';

  label.append(toggle, text);
  node.append(label);
  return node;
}

/** One question row. All actions are injected so the page keeps the state. */
export function buildRow(question, handlers) {
  const row = document.createElement('div');
  row.className = handlers.selected ? 'question-row picked' : 'question-row';

  const check = document.createElement('label');
  check.className = 'cell-check';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = handlers.selected;
  box.setAttribute('aria-label', `Pilih soal: ${question.prompt ?? ''}`);
  box.addEventListener('change', () => {
    row.classList.toggle('picked', box.checked);
    handlers.onSelect(question, box.checked);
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
  summary.append(createIcon('more'));
  summary.setAttribute('aria-label', `Aksi untuk soal: ${question.prompt ?? ''}`);

  const panel = document.createElement('div');
  panel.className = 'menu-panel';

  const editButton = ghostButton('Edit', () => handlers.onOpen(question, 'edit'));
  editButton.setAttribute('aria-label', `Edit soal: ${question.prompt ?? ''}`);

  const duplicateButton = ghostButton('Duplikat', () => handlers.onOpen(question, 'duplicate'));
  duplicateButton.setAttribute('aria-label', `Duplikat soal: ${question.prompt ?? ''}`);

  const deleteButton = ghostButton('Hapus', () => handlers.onDelete([question]), 'danger');
  deleteButton.setAttribute('aria-label', `Hapus soal: ${question.prompt ?? ''}`);

  panel.append(editButton, duplicateButton, deleteButton);
  panel.addEventListener('click', (event) => {
    if (event.target.closest('button')) menu.open = false;
  });

  menu.append(summary, panel);
  actions.append(menu);

  row.append(check, main, statusCell(question, handlers.onToggleActive), actions);

  row.addEventListener('click', (event) => {
    if (event.target.closest('button, input, label, a, summary, .menu-panel')) return;
    handlers.onOpen(question, 'edit');
  });

  return row;
}
