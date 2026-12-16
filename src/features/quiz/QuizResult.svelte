<script>
  import { arrangeForSession, shuffle } from '$lib/domain/model/question/Selection.js';
  import { isAnswered } from '$lib/domain/model/question/Answer.js';
  import { optionText } from '$lib/domain/model/question/Question.js';

  let { imageRepository, result = null, onRepeat, onChangeFilter } = $props();

  let reviewFilter = $state('all');

  const isWrong = (item) => isAnswered(item.response) && !item.correct;
  const wrongItems = $derived(result ? result.items.filter(isWrong) : []);
  const reviewItems = $derived(
    result
      ? result.items
          .map((item, index) => ({ item, index }))
          .filter(({ item }) => reviewFilter === 'all' || isWrong(item))
      : []
  );

  $effect(() => {
    if (result) reviewFilter = 'all';
  });

  function scoreNote(score, total) {
    if (score === total) return 'Semua benar. Mantap.';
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
    onRepeat(arrangeForSession(shuffle(wrongItems.map((item) => item.question))), result.filter);
  }

  function repeatAll() {
    if (!result) return;
    onRepeat(arrangeForSession(shuffle(result.items.map((item) => item.question))), result.filter);
  }
</script>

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
      <button type="button" class="link" onclick={onChangeFilter}>Ganti pilihan</button>
    </div>

    <div>
      <div class="review-head-row">
        <h2>Pembahasan</h2>
        {#if wrongItems.length}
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
        {/if}
      </div>

      {#if !reviewItems.length}
        <p class="muted">Belum ada soal yang salah.</p>
      {/if}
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
            {#if question.storyBody}
              <details class="review-story">
                <summary>Bacaan</summary>
                <p class="review-story-body">{question.storyBody}</p>
              </details>
            {/if}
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
