<script>
  import { STORY_STATUS_LABELS } from './storyWorkspace.js';
  import Icon from '../shared/Icon.svelte';

  const SKELETON_ROWS = [0, 1, 2];

  let { rows = [], loading = false, onOpen, onDelete, onToggleActive } = $props();

  function storyMeta(row) {
    const count = row.members.length
      ? `${row.members.length} pertanyaan`
      : 'Belum ada pertanyaan';
    return [row.subject, row.story.grade ? `Kelas ${row.story.grade}` : null, row.chapter, count]
      .filter(Boolean)
      .join(' · ');
  }

  function closeMenu(event) {
    event.currentTarget.closest('details').open = false;
  }

  function openFromKeyboard(event, story) {
    if (event.target !== event.currentTarget) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onOpen(story);
  }

  function handleRowClick(event, story) {
    if (event.target.closest('button, input, label, a, summary, .menu-panel')) return;
    onOpen(story);
  }
</script>

<div id="story-list" aria-busy={loading ? 'true' : undefined}>
  {#if loading}
    {#each SKELETON_ROWS as row (row)}
      <div class="skeleton-row" aria-hidden="true"><i></i><i></i></div>
    {/each}
  {:else}
    {#each rows as row (row.story.id)}
      <div
        class="story-row"
        role="button"
        tabindex="0"
        onclick={(event) => handleRowClick(event, row.story)}
        onkeydown={(event) => openFromKeyboard(event, row.story)}
      >
        <div class="cell-main">
          <div class="story-excerpt">{row.story.body || 'Cerita tanpa teks'}</div>
          <div class="cell-meta">{storyMeta(row)}</div>
        </div>
        <div class="cell-status">
          <label class="switch">
            <input
              type="checkbox"
              aria-label={`Tayangkan cerita: ${row.story.body ?? ''}`}
              checked={row.status === 'active'}
              disabled={row.status === 'empty'}
              onchange={(event) => onToggleActive(row, event.currentTarget)}
            />
            <span class="switch-text">{STORY_STATUS_LABELS[row.status]}</span>
          </label>
        </div>
        <div class="cell-actions">
          <details class="menu">
            <summary aria-label={`Aksi untuk cerita: ${row.story.body ?? ''}`}><Icon name="more" /></summary>
            <div class="menu-panel">
              <button
                type="button"
                class="ghost"
                aria-label={`Edit cerita: ${row.story.body ?? ''}`}
                onclick={(event) => {
                  closeMenu(event);
                  onOpen(row.story);
                }}
              >
                Edit
              </button>
              <button
                type="button"
                class="ghost danger"
                aria-label={`Hapus cerita: ${row.story.body ?? ''}`}
                onclick={(event) => {
                  closeMenu(event);
                  onDelete(row);
                }}
              >
                Hapus
              </button>
            </div>
          </details>
        </div>
      </div>
    {/each}
  {/if}
</div>
