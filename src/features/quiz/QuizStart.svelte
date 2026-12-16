<script>
  import { tick } from 'svelte';
  import { countByType, matchesFilter, selectQuestions, shuffle } from '$lib/domain/model/question/Selection.js';
  import { setStatus } from '../shared/feedback.svelte.js';
  import { unique } from '../shared/ui.js';
  import Icon from '../shared/Icon.svelte';
  import HistoryList from './HistoryList.svelte';

  let { pool = [], historyEntries = [], onStart } = $props();

  let subject = $state('');
  let grade = $state('');
  let selectedChapters = $state([]);
  let amount = $state(10);
  let amountInputEl = $state();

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
    if (!matching.length) {
      return {
        text: 'Belum ada soal untuk pilihan ini. Coba ganti mapel, kelas, atau bab.',
        disabled: true,
        empty: true,
      };
    }

    const { total, pg, isian } = countByType(matching);
    const storyCount = new Set(matching.filter((question) => question.storyId).map((question) => question.storyId)).size;
    const storyPart = storyCount ? ` · ${storyCount} cerita` : '';
    const storyNote = storyCount ? ' · cerita dipakai utuh, jumlah bisa melebihi permintaan' : '';
    const stock = `${total} soal tersedia${storyPart} · ${pg} pilihan ganda · ${isian} isian`;
    const text =
      requested < 1
        ? `${stock}. Isi jumlah soal minimal 1${storyNote}`
        : `${stock}, ${Math.min(requested, total)} akan dipakai${storyNote}`;
    return { text, disabled: requested < 1, empty: false };
  });

  $effect(() => {
    if (subject && !subjectOptions.includes(subject)) subject = '';
    if (grade && !gradeOptions.map(String).includes(String(grade))) grade = '';
  });

  $effect(() => {
    if (selectedChapters.some((chapter) => !chapterOptions.includes(chapter))) {
      selectedChapters = selectedChapters.filter((chapter) => chapterOptions.includes(chapter));
    }
  });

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
    onStart(selectQuestions(shuffle(candidates), requestedCount), filter);
  }
</script>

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
        <Icon name="check" className="icon chapter-check" />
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
          <Icon name="check" className="icon chapter-check" />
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

  {#if !availability.empty}
    <button id="start" class="primary big block" type="button" disabled={availability.disabled} onclick={start}>
      Mulai
    </button>
  {/if}
  <p id="availability" class="hint" class:empty-note={availability.empty} role={availability.empty ? 'status' : undefined}>
    {availability.text}
  </p>
</div>

<HistoryList entries={historyEntries} />
