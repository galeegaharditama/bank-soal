<script>
  import { TYPE_LABELS } from '../shared/ui.js';
  import Icon from '../shared/Icon.svelte';
  import { isAnswered, isCorrect } from '$lib/domain/model/question/Answer.js';
  import { optionsOf } from '$lib/domain/model/question/Question.js';

  let { imageRepository, onFinish, onExit } = $props();

  let session = $state(null);

  const currentQuestion = $derived(session ? session.questions[session.index] : null);
  const currentOptions = $derived(currentQuestion ? optionsOf(currentQuestion) : []);
  const currentImageUrl = $derived(currentQuestion ? imageRepository.urlFor(currentQuestion.imagePath) : null);
  const answeredCount = $derived(session ? session.answers.filter(isAnswered).length : 0);
  const remainingCount = $derived(session ? session.questions.length - answeredCount : 0);
  const progressRatio = $derived(session ? answeredCount / session.questions.length : 0);

  const confirmLeaving = (event) => {
    event.preventDefault();
    event.returnValue = '';
  };

  export function start(questions, filter) {
    session = { questions, answers: Array(questions.length).fill(null), index: 0, filter };
    window.addEventListener('beforeunload', confirmLeaving);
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
    onExit();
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
    const filter = session.filter;

    window.removeEventListener('beforeunload', confirmLeaving);
    session = null;
    onFinish(items, filter);
  }
</script>

{#if session && currentQuestion}
  <div class="row between session-head">
    <span id="session-progress" class="muted">Soal {session.index + 1} dari {session.questions.length}</span>
    <button id="exit" class="link" type="button" onclick={exitSession}>Keluar</button>
  </div>

  <div class="progress" aria-hidden="true">
    <div id="progress-fill" style:transform={`scaleX(${progressRatio})`}></div>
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
        currentQuestion.storyId ? 'Soal cerita' : null,
        TYPE_LABELS[currentQuestion.type],
      ]
        .filter(Boolean)
        .join(' · ')}
    </p>
    {#if currentQuestion.storyBody}
      <section class="story-reading" aria-labelledby="story-reading-label">
        <p class="story-reading-label" id="story-reading-label">Bacaan</p>
        <p class="story-reading-body">{currentQuestion.storyBody}</p>
      </section>
    {/if}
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
            <Icon name="check" className="icon option-check" />
          </button>
        {/each}
      </div>
    {:else}
      <label class="answer-field">
        Jawabanmu
        <input
          type="text"
          autocomplete="off"
          placeholder="Tulis jawaban"
          value={session.answers[session.index] ?? ''}
          oninput={(event) => (session.answers[session.index] = event.currentTarget.value)}
        />
      </label>
    {/if}
  </article>

  <div class="session-actions">
    <button id="prev" class="secondary big" type="button" disabled={session.index === 0} onclick={() => goTo(session.index - 1)}>
      <Icon name="chevron-left" />
      Kembali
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
      Lanjut
      <Icon name="chevron-right" />
    </button>
  </div>
{/if}
