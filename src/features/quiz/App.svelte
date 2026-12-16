<script>
  import { onMount } from 'svelte';
  import {
    questionRepository,
    historyRepository,
    imageRepository,
    isBackendConfigured,
    backendHint,
  } from '$lib/data/container.js';
  import { longDate } from '../shared/ui.js';
  import { setStatus } from '../shared/feedback.svelte.js';
  import StatusBar from '../shared/StatusBar.svelte';
  import QuizStart from './QuizStart.svelte';
  import QuizSession from './QuizSession.svelte';
  import QuizResult from './QuizResult.svelte';

  let pool = $state([]);
  let updatedAt = $state(null);
  let loading = $state(true);
  let view = $state(null);
  let historyEntries = $state([]);

  let sessionView = $state();
  let result = $state(null);

  const showView = (name) => {
    view = name;
    window.scrollTo(0, 0);
  };

  function refreshHistory() {
    historyEntries = historyRepository.load().slice(0, 5);
  }

  function startSession(questions, filter) {
    sessionView?.start(questions, filter);
    showView('session');
  }

  function handleFinish(items, filter) {
    const score = items.filter((item) => item.correct).length;

    historyRepository.save({
      at: new Date().toISOString(),
      subject: filter.subject,
      grade: filter.grade,
      chapters: filter.chapters,
      score,
      total: items.length,
      wrongIds: items.filter((item) => !item.correct).map((item) => item.question.id),
    });

    result = { items, score, filter };
    refreshHistory();
    showView('result');
  }

  function handleExit() {
    showView('start');
    refreshHistory();
  }

  function changeFilter() {
    result = null;
    showView('start');
    refreshHistory();
  }

  async function boot() {
    if (!isBackendConfigured) {
      loading = false;
      setStatus(backendHint, 'error');
      return;
    }

    loading = true;
    setStatus('');
    try {
      pool = await questionRepository.list({ activeOnly: true });
      updatedAt = await questionRepository.latestUpdate().catch(() => null);
      refreshHistory();
      loading = false;
      setStatus('');
      showView('start');
    } catch (error) {
      loading = false;
      setStatus(error.message, 'error', boot);
    }
  }

  onMount(boot);
</script>

<header class="topbar">
  <div class="topbar-inner">
    <span class="brand">Bank Soal<small>Latihan</small></span>
    <span id="data-version" class="muted">{updatedAt ? `Data per ${longDate(updatedAt)}` : ''}</span>
  </div>
</header>

<main>
  <div id="loading" class="card quiz-loading" role="status" aria-live="polite" hidden={!loading}>
    <span class="sr-only">Memuat soal...</span>
    <div class="skeleton-line skeleton-title" aria-hidden="true"></div>
    <div class="skeleton-line" aria-hidden="true"></div>
    <div class="skeleton-line short" aria-hidden="true"></div>
    <div class="skeleton-line" aria-hidden="true"></div>
  </div>

  <section id="start-view" hidden={view !== 'start'}>
    <QuizStart {pool} {historyEntries} onStart={startSession} />
  </section>

  <section id="session-view" hidden={view !== 'session'}>
    <QuizSession bind:this={sessionView} imageRepository={imageRepository} onFinish={handleFinish} onExit={handleExit} />
  </section>

  <section id="result-view" hidden={view !== 'result'}>
    <QuizResult
      imageRepository={imageRepository}
      {result}
      onRepeat={startSession}
      onChangeFilter={changeFilter}
    />
  </section>

  <StatusBar />
</main>
