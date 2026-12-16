<script>
  import { flushSync, tick } from 'svelte';
  import { createQuestion, validateQuestion, GRADES } from '$lib/domain/model/question/Question.js';
  import { createStory, validateStory } from '$lib/domain/model/story/Story.js';
  import { questionRepository, storyRepository, imageRepository } from '$lib/data/container.js';
  import { showToast } from '../shared/feedback.svelte.js';
  import Icon from '../shared/Icon.svelte';

  const MODE_TITLES = { add: 'Tambah soal', edit: 'Edit soal', duplicate: 'Duplikat soal' };

  let { subjects = [], chapters = [], stories = [], questions = [], onSaved } = $props();

  let dialogEl = $state();
  let fileInput = $state();
  let errorBox = $state();

  let editorMode = $state('add');
  let form = $state(emptyForm());
  let errors = $state([]);
  let saving = $state(false);

  let editingId = null;
  let editingImagePath = null;
  let selectedFile = null;
  let opener = null;
  let snapshot = '';

  const chapterOptions = $derived(
    chapters.filter(
      (chapter) => chapter.subjectId === form.subject && String(chapter.grade) === form.grade
    )
  );
  const hasChapterContext = $derived(Boolean(form.subject && form.grade));
  const isChoice = $derived(form.type === 'pg');
  const selectedStory = $derived(
    form.storyChoice !== 'none' && form.storyChoice !== 'new'
      ? (stories.find((story) => story.id === form.storyChoice) ?? null)
      : null
  );
  const storyLocked = $derived(Boolean(selectedStory));
  const storyOptions = $derived(
    stories.filter(
      (story) => story.subjectId === form.subject && String(story.grade) === form.grade
    )
  );
  const storySummary = $derived.by(() => {
    const map = new Map();
    for (const story of stories) map.set(story.id, { count: 0, maxPosition: 0 });
    for (const question of questions) {
      if (!question.storyId) continue;
      const entry = map.get(question.storyId) ?? { count: 0, maxPosition: 0 };
      entry.count += 1;
      entry.maxPosition = Math.max(entry.maxPosition, question.storyPosition ?? 0);
      map.set(question.storyId, entry);
    }
    return map;
  });

  function emptyForm() {
    return {
      subject: '',
      grade: '',
      chapter: '',
      type: 'pg',
      prompt: '',
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
      answer: '',
      explanation: '',
      active: false,
      storyChoice: 'none',
      storyBody: '',
      storyPosition: '',
    };
  }

  function formSnapshot() {
    return JSON.stringify([
      form.subject,
      form.grade,
      form.chapter,
      form.type,
      form.prompt,
      form.optionA,
      form.optionB,
      form.optionC,
      form.optionD,
      form.answer,
      form.explanation,
      form.active,
      form.storyChoice,
      form.storyBody,
      form.storyPosition,
      selectedFile?.name ?? '',
      editingImagePath,
    ]);
  }

  async function showErrors(list) {
    errors = list;
    if (!list.length) return;
    await tick();
    errorBox?.focus();
  }

  export function open(question = null, mode = 'add') {
    if (!dialogEl) return;

    const source = mode === 'duplicate' ? { ...question, id: null, active: false } : question;
    const hasStory = Boolean(source?.storyId);
    const story = hasStory ? (stories.find((item) => item.id === source.storyId) ?? null) : null;
    const members = hasStory ? storySummary.get(source.storyId) : null;

    editingId = mode === 'edit' ? question.id : null;
    editingImagePath = source?.imagePath ?? null;
    editorMode = mode;
    selectedFile = null;

    form = {
      subject: source?.subjectId ?? '',
      grade: source?.grade ? String(source.grade) : '',
      chapter: source?.chapterId ?? '',
      type: source?.type ?? 'pg',
      prompt: source?.prompt ?? '',
      optionA: source?.optionA ?? '',
      optionB: source?.optionB ?? '',
      optionC: source?.optionC ?? '',
      optionD: source?.optionD ?? '',
      answer: source?.answer ?? '',
      explanation: source?.explanation ?? '',
      active: Boolean(source?.active),
      storyChoice: hasStory ? source.storyId : 'none',
      storyBody: hasStory ? (story?.body ?? source.storyBody ?? '') : '',
      storyPosition: hasStory
        ? String(
            mode === 'duplicate'
              ? (members?.maxPosition ?? 0) + 1
              : (source.storyPosition ?? 1)
          )
        : '',
    };
    errors = [];

    flushSync();

    if (fileInput) fileInput.value = '';
    snapshot = formSnapshot();
    opener = document.activeElement;
    dialogEl.showModal();
    dialogEl.querySelector('#subject')?.focus();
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

  function setType(type) {
    form.type = type;
  }

  function handleSubjectChange(event) {
    form.subject = event.currentTarget.value;
    form.chapter = '';
  }

  function handleGradeChange(event) {
    form.grade = event.currentTarget.value;
    form.chapter = '';
  }

  function handleFileChange(event) {
    selectedFile = event.currentTarget.files?.[0] ?? null;
  }

  function storyLabel(story) {
    const text = story.body.replace(/\s+/g, ' ').trim();
    const short = text.length > 48 ? `${text.slice(0, 48)}…` : text || 'Cerita tanpa teks';
    const count = storySummary.get(story.id)?.count ?? 1;
    return `${short} · ${count} soal`;
  }

  function nextPositionFor(storyId) {
    return String((storySummary.get(storyId)?.maxPosition ?? 0) + 1);
  }

  function handleStoryChoiceChange(event) {
    const choice = event.currentTarget.value;
    form.storyChoice = choice;

    if (choice === 'none') {
      form.storyBody = '';
      form.storyPosition = '';
      return;
    }

    if (choice === 'new') {
      form.storyBody = '';
      form.storyPosition = '1';
      return;
    }

    const story = stories.find((item) => item.id === choice);
    if (!story) return;

    form.subject = story.subjectId ?? '';
    form.grade = story.grade ? String(story.grade) : '';
    form.chapter = story.chapterId ?? '';
    form.storyBody = story.body;
    form.storyPosition = nextPositionFor(story.id);
  }

  async function submit(event) {
    event.preventDefault();
    const alsoNew = event.submitter?.id === 'save-more';
    const isEdit = editorMode === 'edit';
    const usingStory = form.storyChoice !== 'none';
    const storyPosition = Number(form.storyPosition);

    const storyDraft = usingStory
      ? createStory({
          subjectId: form.subject || null,
          chapterId: form.chapter || null,
          grade: form.grade,
          body: form.storyBody,
        })
      : null;

    const draft = createQuestion({
      subjectId: form.subject || null,
      chapterId: form.chapter || null,
      grade: form.grade,
      type: form.type,
      prompt: form.prompt,
      optionA: form.optionA,
      optionB: form.optionB,
      optionC: form.optionC,
      optionD: form.optionD,
      answer: form.answer,
      explanation: form.explanation,
      imagePath: editingImagePath,
      active: form.active,
      storyId: usingStory && form.storyChoice !== 'new' ? form.storyChoice : null,
      storyPosition: usingStory ? storyPosition : null,
    });

    const list = [];
    if (storyDraft) {
      list.push(...validateStory(storyDraft));
      if (!Number.isInteger(storyPosition) || storyPosition < 1) {
        list.push('Pertanyaan ke- harus bilangan bulat mulai 1.');
      }
    }
    list.push(...validateQuestion(draft));
    if (list.length) {
      await showErrors(list);
      return;
    }

    saving = true;

    try {
      if (selectedFile) draft.imagePath = await imageRepository.upload(selectedFile);

      if (usingStory && form.storyChoice === 'new') {
        const created = await storyRepository.create(storyDraft);
        draft.storyId = created.id;
      } else if (usingStory && selectedStory && form.storyBody.trim() !== selectedStory.body) {
        await storyRepository.updateBody(selectedStory.id, form.storyBody.trim());
      }

      if (isEdit) await questionRepository.update(editingId, draft);
      else await questionRepository.create(draft);

      dialogEl.close();
      await onSaved?.();
      showToast(isEdit ? 'Soal diperbarui.' : 'Soal ditambahkan.');
      if (alsoNew) open();
    } catch (error) {
      await showErrors([error.message]);
    } finally {
      saving = false;
    }
  }
</script>

<dialog
  bind:this={dialogEl}
  id="editor-dialog"
  class="modal editor-dialog"
  aria-labelledby="editor-title"
  oncancel={handleCancel}
  onclose={handleClose}
  onclick={handleBackdrop}
>
  <form id="editor-form" novalidate onsubmit={submit}>
    <header class="dialog-head">
      <h2 id="editor-title">{MODE_TITLES[editorMode]}</h2>
      <button type="button" id="editor-close" class="icon-btn" aria-label="Tutup" onclick={requestClose}>
        <Icon name="x" />
      </button>
    </header>

    <div
      id="editor-errors"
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
      <section class="form-section" aria-labelledby="section-classify">
        <h3 class="section-label" id="section-classify">Klasifikasi</h3>
        <div class="grid-2">
          <div class="field">
            <label for="subject">Mapel</label>
            <select id="subject" value={form.subject} disabled={storyLocked} onchange={handleSubjectChange}>
              <option value="">— Pilih mapel —</option>
              {#each subjects as subject (subject.id)}
                <option value={subject.id}>{subject.name}</option>
              {/each}
            </select>
          </div>
          <div class="field">
            <label for="grade">Kelas</label>
            <select id="grade" value={form.grade} disabled={storyLocked} onchange={handleGradeChange}>
              <option value="">—</option>
              {#each GRADES as grade (grade)}
                <option value={String(grade)}>Kelas {grade}</option>
              {/each}
            </select>
          </div>
          <div class="field">
            <label for="chapter">Bab</label>
            <select
              id="chapter"
              value={form.chapter}
              disabled={!hasChapterContext || storyLocked}
              onchange={(event) => (form.chapter = event.currentTarget.value)}
            >
              <option value="">— Tanpa bab —</option>
              {#each chapterOptions as chapter (chapter.id)}
                <option value={chapter.id}>{chapter.name}</option>
              {/each}
            </select>
            <p id="chapter-hint" class="hint" hidden={hasChapterContext}>Pilih mapel dan kelas dulu.</p>
          </div>
          <div class="field">
            <span class="label-text" id="type-label">Tipe</span>
            <div class="type-toggle" role="group" aria-labelledby="type-label">
              <button type="button" data-type="pg" aria-pressed={form.type === 'pg'} onclick={() => setType('pg')}>
                Pilihan ganda
              </button>
              <button type="button" data-type="isian" aria-pressed={form.type === 'isian'} onclick={() => setType('isian')}>
                Isian
              </button>
            </div>
            <input id="type" type="hidden" value={form.type} />
          </div>
        </div>
        <p class="hint" hidden={!storyLocked}>
          Mapel, kelas, dan bab mengikuti cerita. Pilih Tanpa cerita untuk mengubahnya.
        </p>
      </section>

      <section class="form-section" aria-labelledby="section-story">
        <h3 class="section-label" id="section-story">Soal cerita (opsional)</h3>
        <div class="field">
          <label for="story-choice">Cerita</label>
          <select id="story-choice" value={form.storyChoice} onchange={handleStoryChoiceChange}>
            <option value="none">Tanpa cerita</option>
            {#each storyOptions as story (story.id)}
              <option value={story.id}>{storyLabel(story)}</option>
            {/each}
            <option value="new">+ Cerita baru</option>
          </select>
          {#if !hasChapterContext}
            <p class="hint">Pilih mapel dan kelas dulu untuk memilih cerita yang sudah ada.</p>
          {:else if form.storyChoice === 'none'}
            <p class="hint">Pilih cerita yang sudah ada atau buat cerita baru.</p>
          {/if}
        </div>

        {#if form.storyChoice !== 'none'}
          <div class="field">
            <label for="editor-story-body">Teks cerita</label>
            <textarea id="editor-story-body" rows="4" bind:value={form.storyBody}></textarea>
            {#if selectedStory}
              <p class="hint">Mengubah teks berlaku untuk semua pertanyaan di cerita ini.</p>
            {/if}
          </div>
          <div class="field">
            <label for="editor-story-position">Pertanyaan ke-</label>
            <input
              id="editor-story-position"
              type="number"
              min="1"
              step="1"
              inputmode="numeric"
              value={form.storyPosition}
              oninput={(event) => (form.storyPosition = event.currentTarget.value)}
            />
            <p class="hint">Urutan pertanyaan ini di dalam cerita.</p>
          </div>
        {/if}
      </section>

      <section class="form-section" aria-labelledby="section-question">
        <h3 class="section-label" id="section-question">Soal</h3>
        <div class="field">
          <label for="prompt">Teks soal</label>
          <textarea id="prompt" rows="3" bind:value={form.prompt}></textarea>
        </div>
        <div class="field">
          <label for="image">Gambar (opsional)</label>
          <input id="image" type="file" accept="image/*" bind:this={fileInput} onchange={handleFileChange} />
        </div>
      </section>

      <section class="form-section" aria-labelledby="section-answer">
        <h3 class="section-label" id="section-answer">Jawaban</h3>
        <div id="option-fields" class="grid-2" hidden={!isChoice}>
          <div class="field">
            <label for="option-a">Opsi A</label>
            <input id="option-a" bind:value={form.optionA} />
          </div>
          <div class="field">
            <label for="option-b">Opsi B</label>
            <input id="option-b" bind:value={form.optionB} />
          </div>
          <div class="field">
            <label for="option-c">Opsi C</label>
            <input id="option-c" bind:value={form.optionC} />
          </div>
          <div class="field">
            <label for="option-d">Opsi D</label>
            <input id="option-d" bind:value={form.optionD} />
          </div>
        </div>
        <div class="field">
          <label for="answer">Jawaban benar</label>
          <input id="answer" bind:value={form.answer} placeholder={isChoice ? 'A / B / C / D' : 'mencair|melebur'} />
          <p id="answer-hint" class="hint">
            {isChoice
              ? 'Tulis huruf opsi yang benar, misalnya A.'
              : 'Pisahkan beberapa jawaban benar dengan tanda |, misalnya mencair|melebur.'}
          </p>
        </div>
      </section>

      <section class="form-section" aria-labelledby="section-explanation">
        <h3 class="section-label" id="section-explanation">Pembahasan</h3>
        <div class="field">
          <label for="explanation">Pembahasan</label>
          <textarea id="explanation" rows="3" bind:value={form.explanation}></textarea>
        </div>
        <label class="toggle-row" for="active">
          <span class="toggle-copy">
            <span class="toggle-title">Tampilkan di latihan siswa</span>
            <span class="hint">Matikan untuk menyimpan soal sebagai draf.</span>
          </span>
          <span class="switch"><input id="active" type="checkbox" bind:checked={form.active} /></span>
        </label>
      </section>
    </div>

    <footer class="dialog-foot">
      <button type="button" id="cancel" class="ghost push-left" onclick={requestClose}>Batal</button>
      <button type="submit" id="save-more" class="secondary" hidden={editorMode !== 'add'}>Simpan & tambah lagi</button>
      <button type="submit" id="save" class="primary" disabled={saving}>
        {editorMode === 'edit' ? 'Simpan perubahan' : 'Simpan'}
      </button>
    </footer>
  </form>
</dialog>
