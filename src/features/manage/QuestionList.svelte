<script>
  import QuestionRow from './QuestionRow.svelte';

  const SKELETON_ROWS = [0, 1, 2, 3];

  let { questions, selected, loading, onToggleSelected, onOpen, onDelete, onToggleActive } = $props();
</script>

<div id="question-list" aria-busy={loading ? 'true' : undefined}>
  {#if loading}
    {#each SKELETON_ROWS as row (row)}
      <div class="skeleton-row"><i></i><i></i></div>
    {/each}
  {:else}
    {#each questions as question (question.id)}
      <QuestionRow
        {question}
        selected={selected.includes(question.id)}
        {onToggleSelected}
        {onOpen}
        {onDelete}
        {onToggleActive}
      />
    {/each}
  {/if}
</div>
