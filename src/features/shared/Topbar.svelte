<script>
  let { current = 'soal', signedIn = false, onSignOut } = $props();
</script>

<header class="topbar">
  <div class="topbar-inner">
    <span class="brand">Bank Soal<small>Kelola</small></span>
    {#if signedIn}
      <nav class="topbar-nav" id="topbar-nav" aria-label="Navigasi utama">
        <a href="index.html" aria-current={current === 'soal' ? 'page' : undefined}>Soal</a>
        <a href="cerita.html" aria-current={current === 'cerita' ? 'page' : undefined}>Cerita</a>
        <a href="taxonomy.html" aria-current={current === 'taxonomy' ? 'page' : undefined}>Mapel & Bab</a>
        <a href="quiz.html" class="cta">Buka latihan</a>
        <button id="sign-out" class="link" type="button" onclick={onSignOut}>Keluar</button>
      </nav>
    {/if}
  </div>
</header>
