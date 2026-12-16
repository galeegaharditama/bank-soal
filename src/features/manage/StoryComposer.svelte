<script>
  import { flushSync, tick } from 'svelte';
  import { GRADES, createQuestion, validateQuestion } from '$lib/domain/model/question/Question.js';
  import { createStory, validateStory } from '$lib/domain/model/story/Story.js';
  import { questionRepository, storyRepository, imageRepository } from '$lib/data/container.js';
  import { showToast } from '../shared/feedback.svelte.js';
  import Icon from '../shared/Icon.svelte';

  let { subjects = [], chapters = [], onSaved } = $props();

  let dialogEl = $state();
  let errorBox = $state();

  let opener = null;
  let snapshot = '';
  let blockSequence = 0;

  let form = $state(emptyForm());
  let blocks = $state([emptyBlock()]);
  let errors = $state([]);
  let saving = $state(false);

  const chapterOptions = $derived(
    chapters.filter(
      (chapter) => chapter.subjectId === form.subject && String(chapter.grade) === form.grade
    )
  );
  const hasChapterContext = $derived(Boolean(form.subject && form.grade));

  function emptyForm() {
    return { subject: '', grade: '', chapter: '', body: '', active: false };
  }

  function emptyBlock() {
    return {
      key: ++blockSequence,
      type: 'pg',
      prompt: '',
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
      answer: '',
      explanation: '',
      file: null,
      fileName: '',
    };
  }

  function formSnapshot() {
    return JSON.stringify([
      form.subject,
      form.grade,
      form.chapter,
      form.body,
      form.active,
      blocks.map((block) => [
        block.type,
        block.prompt,
        block.optionA,
        block.optionB,
        block.optionC,
        block.optionD,
        block.answer,
        block.explanation,
        block.fileName,
      ]),
    ]);
  }

  async function showErrors(list) {
    errors = list;
    if (!list.length) return;
    await tick();
    errorBox?.focus();
  }

  export function open() {
    if (!dialogEl) return;

    form = emptyForm();
    blocks = [emptyBlock()];
    errors = [];
    saving = false;

    flushSync();
    snapshot = formSnapshot();
    opener = document.activeElement;
    dialogEl.showModal();
    dialogEl.querySelector('#story-subject')?.focus();
  }

  function requestClose() {
    if (formSnapshot() !== snapshot && !confirm('Perubahan belum disimpan. Tutup saja?')) return;
    dialogEl.close();
  }

  function handleClose() {
    if (opener?.isConnected) opener.focus();
    opener = null;
  }

  function handleCancel(event) {
    event.preventDefault();
    requestClose();
  }

  function handleBackdrop(event) {
    if (event.target === dialogEl) requestClose();
  }

  function handleSubjectChange(event) {
    form.subject = event.currentTarget.value;
    form.chapter = '';
  }

  function handleGradeChange(event) {
    form.grade = event.currentTarget.value;
    form.chapter = '';
  }

  function addBlock() {
    blocks = [...blocks, emptyBlock()];
  }

  function removeBlock(index) {
    if (blocks.length === 1) return;
    blocks = blocks.filter((_, position) => position !== index);
  }

  function moveBlock(index, step) {
    const target = index + step;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    [next[index], next[target]] = [next[target], next[index]];
    blocks = next;
  }

  function handleFileChange(block, event) {
    const file = event.currentTarget.files?.[0] ?? null;
    block.file = file;
    block.fileName = file?.name ?? '';
  }

  function questionFor(block, position, imagePath = null) {
    return createQuestion({
      subjectId: form.subject || null,
      chapterId: form.chapter || null,
      grade: form.grade,
      type: block.type,
      prompt: block.prompt,
      imagePath,
      optionA: block.optionA,
      optionB: block.optionB,
      optionC: block.optionC,
      optionD: block.optionD,
      answer: block.answer,
      explanation: block.explanation,
      active: form.active,
      storyPosition: position,
    });
  }

  function collectErrors() {
    const story = createStory({
      subjectId: form.subject || null,
      chapterId: form.chapter || null,
      grade: form.grade,
      body: form.body,
    });
    const list = validateStory(story);

    const entries = blocks
      .map((block, index) => ({ block, number: index + 1 }))
      .filter(({ block }) => form.active || block.prompt.trim());

    if (!entries.length) list.push('Isi minimal satu pertanyaan.');

    entries.forEach(({ block, number }, index) => {
      for (const message of validateQuestion(questionFor(block, index + 1))) {
        list.push(`Pertanyaan ${number}: ${message}`);
      }
    });

    return { story, entries, list };
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;

    const { story, entries, list } = collectErrors();
    if (list.length) {
      await showErrors(list);
      return;
    }

    saving = true;

    try {
      const rows = [];
      for (const { block } of entries) {
        const imagePath = block.file ? await imageRepository.upload(block.file) : null;
        rows.push(questionFor(block, rows.length + 1, imagePath));
      }

      const created = await storyRepository.create(story);
      await questionRepository.createMany(rows.map((row) => ({ ...row, storyId: created.id })));

      dialogEl.close();
      await onSaved?.();
      showToast(
        `Cerita dan ${rows.length} soal disimpan${form.active ? '' : ' sebagai draf'}.`
      );
    } catch (error) {
      await showErrors([error.message]);
    } finally {
      saving = false;
    }
  }
</script>

<dialog
  bind:this={dialogEl}
  id="story-dialog"
  class="modal editor-dialog story-dialog"
  aria-labelledby="story-title"
  oncancel={handleCancel}
  onclose={handleClose}
  onclick={handleBackdrop}
>
  <form id="story-form" novalidate onsubmit={submit}>
    <header class="dialog-head">
      <div>
        <h2 id="story-title">Buat soal cerita</h2>
        <p class="dialog-sub">Tulis cerita sekali, lalu isi pertanyaan yang memakainya berurutan.</p>
      </div>
      <button type="button" class="icon-btn" aria-label="Tutup" onclick={requestClose}>
        <Icon name="x" />
      </button>
    </header>

    <div
      id="story-errors"
      class="error-summary"
      role="alert"
      tabindex="-1"
      hidden={errors.length === 0}
      bind:this={errorBox}
    >
      {#if errors.length}
        <ul>
          {#each errors as error}
            <li>{error}</li>
          {/each}
        </ul>
      {/if}
    </div>

    <div class="dialog-body">
      <section class="form-section" aria-labelledby="story-section-story">
        <h3 class="section-label" id="story-section-story">Cerita</h3>
        <div class="grid-2">
          <div class="field">
            <label for="story-subject">Mapel</label>
            <select id="story-subject" value={form.subject} onchange={handleSubjectChange}>
              <option value="">— Pilih mapel —</option>
              {#each subjects as subject (subject.id)}
                <option value={subject.id}>{subject.name}</option>
              {/each}
            </select>
          </div>
          <div class="field">
            <label for="story-grade">Kelas</label>
            <select id="story-grade" value={form.grade} onchange={handleGradeChange}>
              <option value="">—</option>
              {#each GRADES as grade (grade)}
                <option value={String(grade)}>Kelas {grade}</option>
              {/each}
            </select>
          </div>
        </div>
        <div class="field">
          <label for="story-chapter">Bab (opsional)</label>
          <select
            id="story-chapter"
            value={form.chapter}
            disabled={!hasChapterContext}
            onchange={(event) => (form.chapter = event.currentTarget.value)}
          >
            <option value="">— Tanpa bab —</option>
            {#each chapterOptions as chapter (chapter.id)}
              <option value={chapter.id}>{chapter.name}</option>
            {/each}
          </select>
          {#if !hasChapterContext}
            <p class="hint">Pilih mapel dan kelas dulu.</p>
          {/if}
        </div>
        <div class="field">
          <label for="story-body">Teks cerita</label>
          <textarea id="story-body" rows="5" bind:value={form.body}></textarea>
        </div>
      </section>

      <section class="form-section" aria-labelledby="story-section-questions">
        <h3 class="section-label" id="story-section-questions">Pertanyaan</h3>

        {#each blocks as block, index (block.key)}
          <fieldset class="story-block">
            <legend>Pertanyaan {index + 1}</legend>
            <div class="story-block-head">
              <button
                type="button"
                class="ghost"
                aria-label={`Geser pertanyaan ${index + 1} naik`}
                disabled={index === 0}
                onclick={() => moveBlock(index, -1)}
              >
                Naik
              </button>
              <button
                type="button"
                class="ghost"
                aria-label={`Geser pertanyaan ${index + 1} turun`}
                disabled={index === blocks.length - 1}
                onclick={() => moveBlock(index, 1)}
              >
                Turun
              </button>
              <button
                type="button"
                class="ghost danger"
                aria-label={`Hapus pertanyaan ${index + 1}`}
                disabled={blocks.length === 1}
                onclick={() => removeBlock(index)}
              >
                Hapus
              </button>
            </div>

            <div class="field">
              <span class="label-text" id={`block-type-label-${block.key}`}>Tipe</span>
              <div class="type-toggle" role="group" aria-labelledby={`block-type-label-${block.key}`}>
                <button
                  type="button"
                  aria-pressed={block.type === 'pg'}
                  onclick={() => (block.type = 'pg')}
                >
                  Pilihan ganda
                </button>
                <button
                  type="button"
                  aria-pressed={block.type === 'isian'}
                  onclick={() => (block.type = 'isian')}
                >
                  Isian
                </button>
              </div>
            </div>

            <div class="field">
              <label for={`block-prompt-${block.key}`}>Teks soal</label>
              <textarea id={`block-prompt-${block.key}`} rows="2" bind:value={block.prompt}></textarea>
            </div>

            {#if block.type === 'pg'}
              <div class="grid-2">
                <div class="field">
                  <label for={`block-a-${block.key}`}>Opsi A</label>
                  <input id={`block-a-${block.key}`} bind:value={block.optionA} />
                </div>
                <div class="field">
                  <label for={`block-b-${block.key}`}>Opsi B</label>
                  <input id={`block-b-${block.key}`} bind:value={block.optionB} />
                </div>
                <div class="field">
                  <label for={`block-c-${block.key}`}>Opsi C</label>
                  <input id={`block-c-${block.key}`} bind:value={block.optionC} />
                </div>
                <div class="field">
                  <label for={`block-d-${block.key}`}>Opsi D</label>
                  <input id={`block-d-${block.key}`} bind:value={block.optionD} />
                </div>
              </div>
            {/if}

            <div class="grid-2">
              <div class="field">
                <label for={`block-answer-${block.key}`}>Jawaban benar</label>
                <input
                  id={`block-answer-${block.key}`}
                  bind:value={block.answer}
                  placeholder={block.type === 'pg' ? 'A / B / C / D' : 'mencair|melebur'}
                />
              </div>
              <div class="field">
                <label for={`block-image-${block.key}`}>Gambar (opsional)</label>
                <input
                  id={`block-image-${block.key}`}
                  type="file"
                  accept="image/*"
                  onchange={(event) => handleFileChange(block, event)}
                />
              </div>
            </div>

            <div class="field">
              <label for={`block-explanation-${block.key}`}>Pembahasan</label>
              <textarea
                id={`block-explanation-${block.key}`}
                rows="2"
                bind:value={block.explanation}
              ></textarea>
            </div>
          </fieldset>
        {/each}

        <button type="button" id="story-add-question" class="secondary" onclick={addBlock}>
          <Icon name="plus" /> Tambah pertanyaan
        </button>
      </section>

      <section class="form-section" aria-labelledby="story-section-active">
        <label class="toggle-row" for="story-active">
          <span class="toggle-copy">
            <span class="toggle-title">Tampilkan di latihan siswa</span>
            <span class="hint">Matikan untuk menyimpan cerita dan semua pertanyaan sebagai draf.</span>
          </span>
          <span class="switch">
            <input id="story-active" type="checkbox" bind:checked={form.active} />
          </span>
        </label>
      </section>
    </div>

    <footer class="dialog-foot">
      <button type="button" class="ghost push-left" onclick={requestClose}>Batal</button>
      <button type="submit" class="primary" disabled={saving}>Simpan</button>
    </footer>
  </form>
</dialog>
