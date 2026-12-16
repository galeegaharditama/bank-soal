<script>
  import { authRepository } from '$lib/data/container.js';
  import { setStatus } from './feedback.svelte.js';

  let { onSignedIn } = $props();

  let email = $state('');
  let password = $state('');
  let error = $state('');
  let submitting = $state(false);

  async function submit(event) {
    event.preventDefault();
    error = '';
    submitting = true;
    setStatus('');

    try {
      await authRepository.signIn(email.trim(), password);
      await onSignedIn();
    } catch (err) {
      error = err.message;
    } finally {
      submitting = false;
    }
  }
</script>

<section id="login-view">
  <form id="login-form" class="card narrow" onsubmit={submit}>
    <h1>Masuk</h1>
    <p class="login-lead">Masuk dengan akun sekolah untuk mengubah soal.</p>
    <div class="field">
      <label for="login-email">Email</label>
      <input id="login-email" type="email" autocomplete="username" required bind:value={email} />
    </div>
    <div class="field">
      <label for="login-password">Kata sandi</label>
      <input
        id="login-password"
        type="password"
        autocomplete="current-password"
        required
        bind:value={password}
      />
    </div>
    {#if error}
      <p id="login-error" class="form-error" role="alert">{error}</p>
    {/if}
    <button type="submit" class="primary block" disabled={submitting}>
      {submitting ? 'Masuk...' : 'Masuk'}
    </button>
  </form>
</section>
