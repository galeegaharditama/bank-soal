<script>
  import { feedback, hideToast } from './feedback.svelte.js';

  function runAction() {
    const action = feedback.toast?.action;
    if (!action) return;
    hideToast();
    action.run();
  }
</script>

{#if feedback.toast}
  <div id="toast" class="toast" role="status" aria-live="polite" data-tone={feedback.toast.tone}>
    <span>{feedback.toast.message}</span>
    {#if feedback.toast.action}
      <button type="button" class="link" onclick={runAction}>{feedback.toast.action.label}</button>
    {/if}
  </div>
{/if}
