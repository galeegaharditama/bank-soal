<script>
  import { feedback } from './feedback.svelte.js';
</script>

{#if feedback.status}
  <p id="status" class="status" role="status" aria-live="polite" data-tone={feedback.status.tone}>
    {feedback.status.message}
    {#if feedback.status.retry}
      <button type="button" class="secondary" onclick={() => feedback.status.retry()}>Coba lagi</button>
    {/if}
  </p>
{/if}
