<script>
  import { tick } from 'svelte';

  let { name, context, onRename, onDelete } = $props();

  let renaming = $state(false);
  let draft = $state('');
  let inputEl = $state();
  let note = $state('');
  let noteTone = $state('warn');
  let finished = false;

  function showNote(message = '', tone = 'warn') {
    note = message;
    noteTone = tone;
  }

  async function startRename() {
    draft = name;
    finished = false;
    renaming = true;
    await tick();
    inputEl?.focus();
    inputEl?.select();
  }

  function cancelRename() {
    if (finished) return;
    finished = true;
    renaming = false;
  }

  async function handleKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      cancelRename();
      return;
    }
    if (event.key !== 'Enter' || finished) return;

    event.preventDefault();
    finished = true;
    const saved = await onRename(draft);
    // A failed rename must give the row its buttons back.
    if (saved) {
      renaming = false;
      return;
    }
    finished = false;
    cancelRename();
  }
</script>

<li>
  {#if renaming}
    <input
      bind:this={inputEl}
      type="text"
      class="inline-rename"
      maxlength="60"
      aria-label={`Nama ${context} baru`}
      bind:value={draft}
      onblur={cancelRename}
      onkeydown={handleKeydown}
    />
  {:else}
    <span class="item-main">
      <span class="item-name">{name}</span>
      <span class="item-note" hidden={!note} data-tone={note ? noteTone : undefined}>{note}</span>
    </span>
    <span class="row item-actions">
      <button type="button" class="ghost" aria-label={`Ganti nama ${context}: ${name}`} onclick={startRename}>
        Ganti nama
      </button>
      <button type="button" class="ghost danger" aria-label={`Hapus ${context}: ${name}`} onclick={() => onDelete(showNote)}>
        Hapus
      </button>
    </span>
  {/if}
</li>
