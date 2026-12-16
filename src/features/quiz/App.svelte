<script>
  import { onMount, tick } from 'svelte';
  import {
    questionRepository,
    historyRepository,
    imageRepository,
    isBackendConfigured,
    backendHint,
  } from '$lib/data/container.js';
  import { longDate, shortDate, TYPE_LABELS, unique } from '../shared/ui.js';
  import { setStatus } from '../shared/feedback.svelte.js';
  import StatusBar from '../shared/StatusBar.svelte';
  import {
    countByType,
    groupByType,
    matchesFilter,
    selectQuestions,
    shuffle,
  } from '$lib/domain/model/question/Selection.js';
  import { isAnswered, isCorrect } from '$lib/domain/model/question/Answer.js';
  import { optionText, optionsOf } from '$lib/domain/model/question/Question.js';

  let pool = $state([]);
  let updatedAt = $state(null);
  let loading = $state(true);
  let view = $state(null);
  let historyEntries = $state([]);

  let subject = $state('');
  let grade = $state('');
  let selectedChapters = $state([]);
  let amount = $state(10);
  let amountInputEl = $state();

  let session = $state(null);
  let result = $state(null);
  let reviewFilter = $state('all');

  const subjectOptions = $derived(unique(pool.map((question) => question.subject).filter(Boolean)));
  const gradeOptions = $derived(unique(pool.map((question) => question.grade).filter(Boolean)));
  const chapterOptions = $derived(
    unique(
      pool
        .filter((question) => matchesFilter(question, { subject, grade }))
        .map((question) => question.chapter)
        .filter(Boolean)
    )
  );
  const effectiveChapters = $derived(
    selectedChapters.filter((chapter) => chapterOptions.includes(chapter))
  );
  const requested = $derived.by(() => {
    const value = Number(amount);
    return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  });
  const customAmount = $derived(![5, 10, 20].includes(requested));
  const matchingQuestions = $derived(
    pool.filter((question) => matchesFilter(question, { subject, grade, chapters: effectiveChapters }))
  );
  const availability = $derived.by(() => {
    const matching = matchingQuestions;
    if (!matching.length) return { text: 'Belum ada soal untuk pilihan ini', disabled: true };

    const { total, pg, isian } = countByType(matching);
    const stock = `${total} soal tersedia · ${pg} pilihan ganda · ${isian} isian`;
    const text =
      requested < 1
        ? `${stock}. Isi jumlah soal minimal 1.`
        : `${stock}, ${Math.min(requested, total)} akan dipakai`;
    return { text, disabled: requested < 1 };
  });

  const currentQuestion = $derived(session ? session.questions[session.index] : null);
  const currentOptions = $derived(currentQuestion ? optionsOf(currentQuestion) : []);
  const currentImageUrl = $derived(currentQuestion ? imageRepository.urlFor(currentQuestion.imagePath) : null);
  const answeredCount = $derived(session ? session.answers.filter(isAnswered).length : 0);
  const remainingCount = $derived(session ? session.questions.length - answeredCount : 0);
  const progressPercent = $derived(session ? (answeredCount / session.questions.length) * 100 : 0);

  const wrongItems = $derived(result ? result.items.filter((item) => !item.correct) : []);
  const reviewItems = $derived(
    result
      ? result.items
          .map((item, index) => ({ item, index }))
          .filter(({ item }) => reviewFilter === 'all' || !item.correct)
      : []
  );

  $effect(() => {
    if (subject && !subjectOptions.includes(subject)) subject = '';
    if (grade && !gradeOptions.map(String).includes(String(grade))) grade = '';
  });

  $effect(() => {
    if (selectedChapters.some((chapter) => !chapterOptions.includes(chapter))) {
      selectedChapters = selectedChapters.filter((chapter) => chapterOptions.includes(chapter));
    }
  });

  const confirmLeaving = (event) => {
    event.preventDefault();
    event.returnValue = '';
  };

  const showView = (name) => {
    view = name;
    window.scrollTo(0, 0);
  };

  function refreshHistory() {
    historyEntries = historyRepository.load().slice(0, 5);
  }

  function historyLine(entry) {
    // `chapter` is the pre-chapters field kept for history saved before the update.
    const chapterLabel = entry.chapters?.length ? entry.chapters.join(', ') : entry.chapter;
    const label = [entry.subject || 'Semua mapel', entry.grade ? `Kelas ${entry.grade}` : null, chapterLabel]
      .filter(Boolean)
      .join(' · ');
    return `${label} · ${entry.score}/${entry.total} · ${shortDate(entry.at)}`;
  }

  function toggleChapter(chapter) {
    selectedChapters = selectedChapters.includes(chapter)
      ? selectedChapters.filter((item) => item !== chapter)
      : [...selectedChapters, chapter];
  }

  async function chooseOtherAmount() {
    amount = null;
    await tick();
    amountInputEl?.focus();
  }

  function start() {
    const filter = { subject, grade, chapters: effectiveChapters };
    const candidates = matchingQuestions;
    const requestedCount = requested;

    if (!candidates.length) {
      setStatus('Belum ada soal untuk pilihan itu. Coba ganti bab atau kelas.', 'error');
      return;
    }

    if (requestedCount < 1) {
      setStatus('Isi jumlah soal minimal 1.', 'error');
      return;
    }

    setStatus('');
    startSession(selectQuestions(shuffle(candidates), requestedCount), filter);
  }

  function startSession(questions, filter) {
    session = { questions, answers: Array(questions.length).fill(null), index: 0, filter };
    window.addEventListener('beforeunload', confirmLeaving);
    showView('session');
  }

  function selectOption(letter) {
    session.answers[session.index] = letter;
  }

  function handleOptionsKeydown(event) {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!step) return;

    const buttons = [...event.currentTarget.children];
    const current = buttons.indexOf(document.activeElement);
    if (current < 0) return;

    event.preventDefault();
    const next = buttons[(current + step + buttons.length) % buttons.length];
    next.focus();
    if (next.dataset.letter) selectOption(next.dataset.letter);
  }

  function goTo(index) {
    if (!session || index < 0 || index >= session.questions.length) return;
    session.index = index;
  }

  function exitSession() {
    if (!session) return;
    if (!confirm('Keluar dari sesi ini? Jawaban yang sudah dipilih akan hilang.')) return;

    window.removeEventListener('beforeunload', confirmLeaving);
    session = null;
    showView('start');
    refreshHistory();
  }

  function finishSession() {
    if (!session) return;

    const unanswered = session.answers.filter((answer) => !isAnswered(answer)).length;
    if (unanswered && !confirm(`Masih ada ${unanswered} soal yang belum dijawab. Selesaikan sekarang?`)) return;

    const items = session.questions.map((question, index) => ({
      question,
      response: session.answers[index] ?? '',
      correct: isCorrect(question, session.answers[index]),
    }));
    const score = items.filter((item) => item.correct).length;
    const filter = session.filter;

    historyRepository.save({
      at: new Date().toISOString(),
      subject: filter.subject,
      grade: filter.grade,
      chapters: filter.chapters,
      score,
      total: items.length,
      wrongIds: items.filter((item) => !item.correct).map((item) => item.question.id),
    });

    window.removeEventListener('beforeunload', confirmLeaving);
    session = null;
    result = { items, score, filter };
    reviewFilter = 'all';
    refreshHistory();
    showView('result');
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
    <h1>Latihan soal</h1>
    <div class="card">
      <label>
        Mata pelajaran
        <select id="filter-subject" bind:value={subject}>
          <option value="">Semua mapel</option>
          {#each subjectOptions as item (item)}
            <option value={item}>{item}</option>
          {/each}
        </select>
      </label>
      <label>
        Kelas
        <select id="filter-grade" bind:value={grade}>
          <option value="">Semua kelas</option>
          {#each gradeOptions as item (item)}
            <option value={String(item)}>Kelas {item}</option>
          {/each}
        </select>
      </label>

      <div class="chapters">
        <span class="field-label">Bab</span>
        <div id="filter-chapters" class="chapter-list" role="group" aria-label="Bab">
          <button
            type="button"
            class="chapter"
            aria-pressed={effectiveChapters.length === 0}
            onclick={() => (selectedChapters = [])}
          >
            Semua bab
          </button>
          {#each chapterOptions as chapter (chapter)}
            <button
              type="button"
              class="chapter"
              data-chapter={chapter}
              aria-pressed={selectedChapters.includes(chapter)}
              onclick={() => toggleChapter(chapter)}
            >
              {chapter}
            </button>
          {/each}
        </div>
        <p id="chapter-hint" class="hint" hidden={chapterOptions.length < 2}>
          Tanpa pilihan = semua bab. Boleh pilih lebih dari satu.
        </p>
      </div>

      <div class="amount">
        <span class="field-label" id="amount-label">Jumlah soal</span>
        <div class="amount-row" id="amount-row" class:custom={customAmount} role="group" aria-labelledby="amount-label">
          <div class="segmented" id="amount-presets">
            <button type="button" data-amount="5" aria-pressed={requested === 5} onclick={() => (amount = 5)}>5</button>
            <button type="button" data-amount="10" aria-pressed={requested === 10} onclick={() => (amount = 10)}>10</button>
            <button type="button" data-amount="20" aria-pressed={requested === 20} onclick={() => (amount = 20)}>20</button>
            <button type="button" id="amount-other" aria-pressed={customAmount} onclick={chooseOtherAmount}>Lainnya</button>
          </div>
          <input
            bind:this={amountInputEl}
            id="amount"
            type="number"
            min="1"
            step="1"
            inputmode="numeric"
            placeholder="Jumlah soal"
            aria-label="Jumlah soal lain"
            bind:value={amount}
          />
        </div>
      </div>

      <button id="start" class="primary big block" type="button" disabled={availability.disabled} onclick={start}>
        Mulai
      </button>
      <p id="availability" class="hint">{availability.text}</p>
    </div>

    <div class="card" id="history-section" hidden={!historyEntries.length}>
      <h2>Latihan terakhir</h2>
      <ul id="history-list" class="history">
        {#each historyEntries as entry, index (index)}
          <li>{historyLine(entry)}</li>
        {/each}
      </ul>
    </div>
  </section>

  <section id="session-view" hidden={view !== 'session'}>
    {#if session && currentQuestion}
      <div class="row between session-head">
        <span id="session-progress" class="muted">Soal {session.index + 1} dari {session.questions.length}</span>
        <button id="exit" class="link" type="button" onclick={exitSession}>Keluar</button>
      </div>

      <div class="progress" aria-hidden="true">
        <div id="progress-fill" style:width={`${progressPercent}%`}></div>
      </div>
      <div id="number-strip" class="number-strip" role="group" aria-label="Nomor soal">
        {#each session.questions as _, index (index)}
          {@const answered = isAnswered(session.answers[index])}
          <button
            type="button"
            class:answered
            class:current={index === session.index}
            aria-label={`Soal ${index + 1}, ${answered ? 'sudah' : 'belum'} dijawab`}
            aria-current={index === session.index ? 'step' : undefined}
            onclick={() => goTo(index)}
          >
            {index + 1}
          </button>
        {/each}
      </div>

      <article class="card" id="question-card">
        <p class="meta">
          {[
            currentQuestion.subject,
            `Kelas ${currentQuestion.grade}`,
            currentQuestion.chapter,
            TYPE_LABELS[currentQuestion.type],
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p class="prompt">{currentQuestion.prompt}</p>
        {#if currentImageUrl}
          <img
            class="question-image"
            alt=""
            src={currentImageUrl}
            onerror={(event) => event.currentTarget.remove()}
          />
        {/if}

        {#if currentQuestion.type === 'pg'}
          <div
            class="options"
            role="radiogroup"
            aria-label="Pilihan jawaban"
            tabindex="-1"
            onkeydown={handleOptionsKeydown}
          >
            {#each currentOptions as option (option.letter)}
              {@const selected = session.answers[session.index] === option.letter}
              <button
                type="button"
                class="option"
                class:selected
                data-letter={option.letter}
                role="radio"
                aria-checked={selected ? 'true' : 'false'}
                onclick={() => selectOption(option.letter)}
              >
                <span class="letter">{option.letter}</span>
                <span>{option.text}</span>
              </button>
            {/each}
          </div>
        {:else}
          <label class="answer-field">
            Jawabanmu
            <input
              type="text"
              autocomplete="off"
              placeholder="Tulis jawaban..."
              value={session.answers[session.index] ?? ''}
              oninput={(event) => (session.answers[session.index] = event.currentTarget.value)}
            />
          </label>
        {/if}
      </article>

      <div class="session-actions">
        <button id="prev" class="secondary big" type="button" disabled={session.index === 0} onclick={() => goTo(session.index - 1)}>
          ‹ Kembali
        </button>
        <button id="finish" class="link" type="button" onclick={finishSession}>
          {remainingCount ? `Selesai · ${remainingCount} belum` : 'Selesai'}
        </button>
        <button
          id="next"
          class="primary big"
          type="button"
          disabled={session.index === session.questions.length - 1}
          onclick={() => goTo(session.index + 1)}
        >
          Lanjut ›
        </button>
      </div>
    {/if}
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
