<script>
  import { onMount } from 'svelte';
  import { authRepository, isBackendConfigured, backendHint } from '$lib/data/container.js';
  import { setStatus } from './feedback.svelte.js';
  import Topbar from './Topbar.svelte';
  import LoginForm from './LoginForm.svelte';
  import StatusBar from './StatusBar.svelte';
  import Toast from './Toast.svelte';

  let { current = 'soal', children, onSignedOut } = $props();

  let user = $state(null);
  let loading = $state(true);
  const configured = isBackendConfigured;

  onMount(async () => {
    if (!configured) {
      setStatus(backendHint, 'error');
      loading = false;
      return;
    }

    user = await authRepository.currentUser().catch(() => null);
    loading = false;
  });

  async function handleSignedIn() {
    user = await authRepository.currentUser().catch(() => null);
  }

  async function handleSignOut() {
    await authRepository.signOut();
    user = null;
    onSignedOut?.();
  }
</script>

<Topbar {current} signedIn={Boolean(user)} onSignOut={handleSignOut} />

<main>
  <StatusBar />
  {#if configured && !loading}
    {#if user}
      {@render children()}
    {:else}
      <LoginForm onSignedIn={handleSignedIn} />
    {/if}
  {/if}
</main>

<Toast />
