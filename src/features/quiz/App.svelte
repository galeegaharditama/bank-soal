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
  import { groupByType, shuffle } from '$lib/domain/model/question/Selection.js';
  import { isAnswered } from '$lib/domain/model/question/Answer.js';
  import { optionText } from '$lib/domain/model/question/Question.js';

  let pool = $state([]);
  let updatedAt = $state(null);
  let loading = $state(true);
  let view = $state(null);
  let historyEntries = $state([]);

  let sessionView = $state();
  let result = $state(null);
  let reviewFilter = $state('all');

  const wrongItems = $derived(result ? result.items.filter((item) => !item.correct) : []);
  const reviewItems = $derived(
    result
      ? result.items
          .map((item, index) => ({ item, index }))
          .filter(({ item }) => reviewFilter === 'all' || !item.correct)
      : []
  );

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
    reviewFilter = 'all';
    refreshHistory();
    showView('result');
  }

  function handleExit() {
    showView('start');
    refreshHistory();
  }

  function scoreNote(score, total) {
    if (score === total) return 'Semua benar. Mantap!';
    if (score >= total * 0.7) return 'Bagus. Pelajari pembahasan yang salah, lalu ulangi.';
    return 'Belum apa-apa. Baca pembahasannya, lalu ulangi yang salah.';
  }

  function answerText(question, response) {
    if (!isAnswered(response)) return '—';
    if (question.type === 'pg') {
      const letter = String(response).toUpperCase();
      const option = optionText(question, letter);
      return option ? `${letter}. ${option}` : letter;
    }
    return String(response);
  }

  function keyText(question) {
    if (question.type === 'pg') {
      const letter = question.answer.toUpperCase();
      const option = optionText(question, letter);
      return option ? `${letter}. ${option}` : letter;
    }
    return question.answer.split('|')[0];
  }

  function repeatWrong() {
    if (!result) return;
    startSession(groupByType(shuffle(wrongItems.map((item) => item.question))), result.filter);
  }

  function repeatAll() {
    if (!result) return;
    startSession(groupByType(shuffle(result.items.map((item) => item.question))), result.filter);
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
  <p id="loading" class="hint" hidden={!loading}>Memuat soal…</p>

  <section id="start-view" hidden={view !== 'start'}>
    <QuizStart {pool} {historyEntries} onStart={startSession} />
  </section>

  <section id="session-view" hidden={view !== 'session'}>
    <QuizSession bind:this={sessionView} imageRepository={imageRepository} onFinish={handleFinish} onExit={handleExit} />
  </section>

  <section id="result-view" hidden={view !== 'result'}>
    {#if result}
      <div class="card" id="result-card">
        <div class="score-block">
          <p class="score">{result.score}<span>dari {result.items.length} soal</span></p>
          <p class="muted">{scoreNote(result.score, result.items.length)}</p>
        </div>

        <div class="row result-actions">
          {#if wrongItems.length}
            <button type="button" class="primary" onclick={repeatWrong}>Ulangi yang salah</button>
          {/if}
          <button type="button" class={wrongItems.length ? 'secondary' : 'primary'} onclick={repeatAll}>Ulangi semua</button>
          <button type="button" class="link" onclick={changeFilter}>Ganti pilihan</button>
        </div>

        <div>
          <div class="review-head-row">
            <h2>Pembahasan</h2>
            <div class="review-filter">
              <button
                type="button"
                class="chip"
                aria-pressed={reviewFilter === 'all'}
                onclick={() => (reviewFilter = 'all')}
              >
                Semua ({result.items.length})
              </button>
              <button
                type="button"
                class="chip"
                aria-pressed={reviewFilter === 'wrong'}
                onclick={() => (reviewFilter = 'wrong')}
              >
                Salah ({wrongItems.length})
              </button>
            </div>
          </div>

          <ol class="review">
            {#each reviewItems as { item, index } (index)}
              {@const question = item.question}
              {@const answered = isAnswered(item.response)}
              {@const imageUrl = imageRepository.urlFor(question.imagePath)}
              <li class="review-item">
                <p class="review-head">
                  <span class={`badge ${!answered ? 'empty' : item.correct ? 'correct' : 'wrong'}`}>
                    {!answered ? 'Tidak dijawab' : item.correct ? 'Benar' : 'Salah'}
                  </span>
                  <span class="muted">Soal {index + 1}</span>
                </p>
                <p class="review-prompt">{question.prompt}</p>
                {#if imageUrl}
                  <img
                    class="review-image"
                    alt=""
                    src={imageUrl}
                    onerror={(event) => event.currentTarget.remove()}
                  />
                {/if}
                <p class="review-line"><span class="review-label">Jawabanmu</span><strong>{answerText(question, item.response)}</strong></p>
                <p class="review-line"><span class="review-label">Kunci</span><strong>{keyText(question)}</strong></p>
                {#if question.explanation}
                  <p class="review-explanation">{question.explanation}</p>
                {/if}
              </li>
            {/each}
          </ol>
        </div>
      </div>
    {/if}
  </section>

  <StatusBar />
</main>
