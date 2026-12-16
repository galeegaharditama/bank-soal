<script>
  import { TYPE_LABELS } from '../shared/ui.js';
  import Icon from '../shared/Icon.svelte';

  let { question, selected = false, onToggleSelected, onOpen, onDelete, onToggleActive } = $props();

  const meta = $derived(
    [
      question.subject,
      question.grade ? `Kelas ${question.grade}` : null,
      question.chapter,
      question.storyId
        ? question.storyPosition
          ? `Soal cerita · pertanyaan ${question.storyPosition}`
          : 'Soal cerita'
        : null,
      TYPE_LABELS[question.type],
    ]
      .filter(Boolean)
      .join(' · ')
  );

  function closeMenu(event) {
    event.currentTarget.closest('details').open = false;
  }

  function openFromKeyboard(event) {
    if (event.target !== event.currentTarget) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onOpen(question, 'edit');
  }

  function handleRowClick(event) {
    if (event.target.closest('button, input, label, a, summary, .menu-panel')) return;
    onOpen(question, 'edit');
  }
</script>

<div
  class="question-row"
  class:picked={selected}
  role="button"
  tabindex="0"
  onclick={handleRowClick}
  onkeydown={openFromKeyboard}
>
  <label class="cell-check">
    <input
      type="checkbox"
      aria-label={`Pilih soal: ${question.prompt ?? ''}`}
      checked={selected}
      onchange={(event) => onToggleSelected(question, event.currentTarget.checked)}
    />
  </label>
  <div class="cell-main">
    <div class="cell-soal">{question.prompt || '—'}</div>
    <div class="cell-meta">{meta}</div>
  </div>
  <div class="cell-status">
    <label class="switch">
      <input
        type="checkbox"
        aria-label={`Tayangkan soal: ${question.prompt ?? ''}`}
        checked={question.active}
        onchange={(event) => onToggleActive(question, event.currentTarget)}
      />
      <span class="switch-text">{question.active ? 'Aktif' : 'Draf'}</span>
    </label>
  </div>
  <div class="cell-actions">
    <details class="menu">
      <summary aria-label={`Aksi untuk soal: ${question.prompt ?? ''}`}><Icon name="more" /></summary>
      <div class="menu-panel">
        <button
          type="button"
          class="ghost"
          aria-label={`Edit soal: ${question.prompt ?? ''}`}
          onclick={(event) => {
            closeMenu(event);
            onOpen(question, 'edit');
          }}
        >
          Edit
        </button>
        <button
          type="button"
          class="ghost"
          aria-label={`Duplikat soal: ${question.prompt ?? ''}`}
          onclick={(event) => {
            closeMenu(event);
            onOpen(question, 'duplicate');
          }}
        >
          Duplikat
        </button>
        <button
          type="button"
          class="ghost danger"
          aria-label={`Hapus soal: ${question.prompt ?? ''}`}
          onclick={(event) => {
            closeMenu(event);
            onDelete(question);
          }}
        >
          Hapus
        </button>
      </div>
    </details>
  </div>
</div>
