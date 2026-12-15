/** One mapel/bab row with inline rename. Enter saves, Escape or blur restores. */
export function listItem(name, context, { onRename, onDelete }) {
  const item = document.createElement('li');

  const text = document.createElement('span');
  text.className = 'item-name';
  text.textContent = name;

  const note = document.createElement('span');
  note.className = 'item-note';
  note.hidden = true;

  const main = document.createElement('span');
  main.className = 'item-main';
  main.append(text, note);

  const actions = document.createElement('span');
  actions.className = 'row item-actions';

  const rename = document.createElement('button');
  rename.type = 'button';
  rename.className = 'ghost';
  rename.textContent = 'Ganti nama';
  rename.setAttribute('aria-label', `Ganti nama ${context}: ${name}`);
  rename.addEventListener('click', () => startRename());

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'ghost danger';
  remove.textContent = 'Hapus';
  remove.setAttribute('aria-label', `Hapus ${context}: ${name}`);
  remove.addEventListener('click', () => onDelete(showNote));

  actions.append(rename, remove);

  function showNote(message = '', tone = 'warn') {
    note.textContent = message;
    note.hidden = !message;
    note.dataset.tone = tone;
  }

  function startRename() {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'inline-rename';
    input.value = name;
    input.maxLength = 60;
    input.setAttribute('aria-label', `Nama ${context} baru`);

    item.replaceChildren(input);
    input.focus();
    input.select();

    let finished = false;
    const cancel = () => {
      if (finished) return;
      finished = true;
      item.replaceChildren(main, actions);
    };

    input.addEventListener('blur', cancel);
    input.addEventListener('keydown', async (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        cancel();
        return;
      }
      if (event.key !== 'Enter' || finished) return;

      event.preventDefault();
      finished = true;
      const saved = await onRename(input.value);
      // A failed rename must give the row its buttons back.
      if (saved) return;
      finished = false;
      cancel();
    });
  }

  item.append(main, actions);
  return item;
}
