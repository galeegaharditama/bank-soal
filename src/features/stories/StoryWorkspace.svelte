<script>
  import { flushSync, tick } from 'svelte';
  import { GRADES } from '$lib/domain/model/question/Question.js';
  import { questionRepository, storyRepository, imageRepository } from '$lib/data/container.js';
  import { showToast } from '../shared/feedback.svelte.js';
  import Icon from '../shared/Icon.svelte';
  import {
    blockSummary,
    blocksFromQuestions,
    emptyBlock,
    moveBlock,
    questionFor,
    storyStatus,
    validateWorkspace,
  } from './storyWorkspace.js';

  const OPTIONS = [
    { letter: 'A', prop: 'optionA' },
    { letter: 'B', prop: 'optionB' },
    { letter: 'C', prop: 'optionC' },
    { letter: 'D', prop: 'optionD' },
  ];

  let { subjects = [], chapters = [], questions = [], onSaved } = $props();

  let dialogEl = $state();
  let errorBox = $state();

  let mode = $state('create');
  let form = $state(emptyForm());
  let blocks = $state([]);
  let errors = $state([]);
  let openKey = $state(null);
  let pane = $state('story');
  let mixedNotice = $state(false);
  let saving = $state(false);

  let editingId = null;
  let originalIds = [];
  let originalBody = '';
  let keySequence = 0;
  let opener = null;
  let snapshot = '';

  const chapterOptions = $derived(
    chapters.filter(
      (chapter) => chapter.subjectId === form.subject && String(chapter.grade) === form.grade
    )
  );
  const hasChapterContext = $derived(Boolean(form.subject && form.grade));
  const subjectName = $derived(subjects.find((subject) => subject.id === form.subject)?.name ?? '');
  const chapterName = $derived(
    form.chapter ? (chapters.find((chapter) => chapter.id === form.chapter)?.name ?? '') : ''
  );
  const blockErrors = $derived.by(() => {
    const map = new Map();
    for (const error of errors) {
      if (!error.blockKey) continue;
      const list = map.get(error.blockKey) ?? [];
      list.push(error.message);
      map.set(error.blockKey, list);
    }
    return map;
  });

  function emptyForm() {
    return { subject: '', grade: '', chapter: '', body: '', active: false };
  }

  function nextKey() {
    keySequence += 1;
    return `new-${keySequence}`;
  }

  function formSnapshot() {
    return JSON.stringify([
      form.subject,
      form.grade,
      form.chapter,
      form.body,
      form.active,
      blocks.map((block) => [
        block.id ?? '',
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

  function errorSummaryLine(error) {
    if (!error.blockKey) return error.message;
    const index = blocks.findIndex((block) => block.key === error.blockKey);
    return index >= 0 ? `Pertanyaan ${index + 1}: ${error.message}` : error.message;
  }

  async function showErrors(list) {
    errors = list;
    if (!list.length) return;

    const firstBlock = list.find((error) => error.blockKey);
    if (firstBlock) {
      openKey = firstBlock.blockKey;
      pane = 'questions';
    } else {
      pane = 'story';
    }

    await tick();
    errorBox?.focus();
  }

  export function open(story = null) {
    if (!dialogEl) return;

    mode = story ? 'edit' : 'create';
    editingId = story?.id ?? null;
    keySequence = 0;
    const members = story ? questions.filter((question) => question.storyId === story.id) : [];
    const status = storyStatus(members);

    form = story
      ? {
          subject: story.subjectId ?? '',
          grade: story.grade ? String(story.grade) : '',
          chapter: story.chapterId ?? '',
          body: story.body ?? '',
          active: status === 'active' || status === 'mixed',
        }
      : emptyForm();
    originalBody = story?.body ?? '';
    originalIds = members.map((question) => question.id);
    mixedNotice = status === 'mixed';

    const initial = members.length ? blocksFromQuestions(members) : [emptyBlock(nextKey())];
    blocks = initial;
    errors = [];
    saving = false;
    openKey = mode === 'create' || !members.length ? initial[0].key : null;
    pane = mode === 'create' ? 'story' : 'questions';
    flushSync();

    snapshot = formSnapshot();
    opener = document.activeElement;
    dialogEl.showModal();

    const target =
      mode === 'create'
        ? dialogEl.querySelector('#story-subject')
        : openKey
          ? dialogEl.querySelector(`#block-prompt-${openKey}`)
          : dialogEl.querySelector('.story-qopen');
    target?.focus();
  }

  function requestClose() {
    if (saving) return;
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

  async function addBlock() {
    const block = emptyBlock(nextKey());
    blocks = [...blocks, block];
    openKey = block.key;
    pane = 'questions';
    await tick();
    document.getElementById(`block-prompt-${block.key}`)?.focus();
  }

  function removeBlock(key) {
    if (blocks.length === 1) return;
    blocks = blocks.filter((block) => block.key !== key);
    if (openKey === key) openKey = null;
    if (errors.some((error) => error.blockKey === key)) {
      errors = errors.filter((error) => error.blockKey !== key);
    }
  }

  function moveBlockRow(index, step) {
    const next = moveBlock(blocks, index, step);
    if (next !== blocks) blocks = next;
  }

  function handleFileChange(block, event) {
    const file = event.currentTarget.files?.[0] ?? null;
    block.file = file;
    block.fileName = file?.name ?? '';
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;

    const { story, entries, errors: list } = validateWorkspace({
      form,
      blocks,
      storyId: mode === 'edit' ? editingId : null,
    });
    if (list.length) {
      await showErrors(list);
      return;
    }

    saving = true;

    try {
      const saved = [];
      for (let index = 0; index < entries.length; index += 1) {
        const block = entries[index];
        const uploaded = block.file ? await imageRepository.upload(block.file) : undefined;
        const row = questionFor(block, {
          form,
          storyId: mode === 'edit' ? editingId : null,
          position: index + 1,
          imagePath: uploaded === undefined ? (block.imagePath ?? null) : uploaded,
        });
        saved.push({ block, row });
      }

      if (mode === 'create') {
        const created = await storyRepository.create(story);
        const rows = saved.map(({ row }) => ({ ...row, storyId: created.id }));
        await questionRepository.createMany(rows);
      } else {
        if (story.body !== originalBody) await storyRepository.updateBody(editingId, story.body);

        const newRows = [];
        for (const { block, row } of saved) {
          if (block.id) await questionRepository.update(block.id, row);
          else newRows.push(row);
        }
        if (newRows.length) await questionRepository.createMany(newRows);

        const keptIds = new Set(saved.filter(({ block }) => block.id).map(({ block }) => block.id));
        const deletedIds = originalIds.filter((id) => !keptIds.has(id));
        if (deletedIds.length) await questionRepository.removeMany(deletedIds);
      }

      const wasEdit = mode === 'edit';
      dialogEl.close();
      await onSaved?.();
      const suffix = form.active ? '' : ' sebagai draf';
      showToast(
        wasEdit
          ? `Perubahan cerita disimpan${suffix}.`
          : `Cerita dan ${saved.length} soal disimpan${suffix}.`
      );
    } catch (error) {
      await showErrors([{ blockKey: null, message: error.message }]);
    } finally {
      saving = false;
    }
  }
</script>

<dialog
  bind:this={dialogEl}
  id="story-workspace"
  class="modal story-workspace"
  data-pane={pane}
  aria-labelledby="story-workspace-title"
  oncancel={handleCancel}
  onclose={handleClose}
  onclick={handleBackdrop}
>
  <form id="story-workspace-form" novalidate onsubmit={submit}>
    <header class="dialog-head story-workspace-head">
      <div>
        <h2 id="story-workspace-title">{mode === 'edit' ? 'Edit soal cerita' : 'Buat soal cerita'}</h2>
        <p class="dialog-sub">
          {mode === 'edit'
            ? [subjectName, form.grade ? `Kelas ${form.grade}` : null, chapterName]
                .filter(Boolean)
                .join(' · ')
            : 'Tulis cerita sekali, lalu isi pertanyaan yang memakainya berurutan.'}
        </p>
      </div>
      <div class="story-workspace-actions">
        <label class="switch">
          <input
            id="story-active"
            type="checkbox"
            aria-label="Tayangkan cerita di latihan siswa"
            bind:checked={form.active}
          />
          <span class="switch-text">{form.active ? 'Aktif' : 'Draf'}</span>
        </label>
        <button type="button" class="icon-btn" aria-label="Tutup" onclick={requestClose}>
          <Icon name="x" />
        </button>
      </div>
    </header>

    <div
      id="story-workspace-errors"
      class="error-summary"
      role="alert"
      tabindex="-1"
      hidden={errors.length === 0}
      bind:this={errorBox}
    >
      {#if errors.length}
        <ul>
          {#each errors as error, index (index)}
            <li>{errorSummaryLine(error)}</li>
          {/each}
        </ul>
      {/if}
    </div>

    <div class="story-pane-tabs" role="group" aria-label="Bagian soal cerita">
      <button type="button" aria-pressed={pane === 'story'} onclick={() => (pane = 'story')}>
        Cerita
      </button>
      <button type="button" aria-pressed={pane === 'questions'} onclick={() => (pane = 'questions')}>
        Pertanyaan ({blocks.length})
      </button>
    </div>

    <div class="story-workspace-body">
      <section class="story-workspace-story" aria-labelledby="story-pane-title">
        <h3 class="section-label" id="story-pane-title">Cerita</h3>

        {#if mode === 'create'}
          <div class="grid-2">
            <div class="field">
              <label for="story-subject">Mapel</label>
              <select id="story-subject" value={form.subject} onchange={handleSubjectChange}>
                <option value="">Pilih mapel</option>
                {#each subjects as subject (subject.id)}
                  <option value={subject.id}>{subject.name}</option>
                {/each}
              </select>
            </div>
            <div class="field">
              <label for="story-grade">Kelas</label>
              <select id="story-grade" value={form.grade} onchange={handleGradeChange}>
                <option value="">Pilih kelas</option>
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
              <option value="">Tanpa bab</option>
              {#each chapterOptions as chapter (chapter.id)}
                <option value={chapter.id}>{chapter.name}</option>
              {/each}
            </select>
            {#if !hasChapterContext}
              <p class="hint">Pilih mapel dan kelas dulu.</p>
            {/if}
          </div>
        {:else}
          <dl class="story-meta">
            <div>
              <dt>Mapel</dt>
              <dd>{subjectName || 'Belum dipilih'}</dd>
            </div>
            <div>
              <dt>Kelas</dt>
              <dd>{form.grade ? `Kelas ${form.grade}` : 'Belum dipilih'}</dd>
            </div>
            <div class="wide">
              <dt>Bab</dt>
              <dd>{chapterName || 'Tanpa bab'}</dd>
            </div>
          </dl>
          <p class="story-meta-note">Mapel, kelas, dan bab mengikuti cerita yang dibuat.</p>
        {/if}

        {#if mixedNotice}
          <p class="story-meta-note">
            Sebagian pertanyaan cerita ini aktif. Menyimpan akan menyamakan status semua pertanyaan.
          </p>
        {/if}

        <div class="field story-body-field">
          <label for="story-body">Teks cerita</label>
          <textarea id="story-body" rows="8" bind:value={form.body}></textarea>
          <p class="hint">Teks ini tampil di atas setiap pertanyaan saat siswa berlatih.</p>
        </div>
      </section>

      <section class="story-workspace-questions" aria-labelledby="story-questions-title">
        <div class="story-questions-head">
          <h3 class="section-label" id="story-questions-title">Pertanyaan</h3>
          <span class="page-count">{blocks.length} pertanyaan</span>
        </div>

        <div class="story-qlist">
          {#each blocks as block, index (block.key)}
            <div class="story-qitem" class:open={openKey === block.key}>
              {#if openKey === block.key}
                <div class="story-qhead">
                  <span class="story-qnum">{index + 1}</span>
                  <span class="story-qopen-label">Pertanyaan {index + 1}</span>
                  <div class="story-qacts">
                    <button
                      type="button"
                      class="icon-btn"
                      aria-label={`Geser pertanyaan ${index + 1} naik`}
                      disabled={index === 0}
                      onclick={() => moveBlockRow(index, -1)}
                    >
                      <Icon name="chevron-up" />
                    </button>
                    <button
                      type="button"
                      class="icon-btn"
                      aria-label={`Geser pertanyaan ${index + 1} turun`}
                      disabled={index === blocks.length - 1}
                      onclick={() => moveBlockRow(index, 1)}
                    >
                      <Icon name="chevron-down" />
                    </button>
                    <button type="button" class="ghost" onclick={() => (openKey = null)}>Tutup</button>
                  </div>
                </div>

                <div class="story-qfields">
                  {#if blockErrors.get(block.key)?.length}
                    <div class="form-error story-qerror">
                      <ul>
                        {#each blockErrors.get(block.key) as message (message)}
                          <li>{message}</li>
                        {/each}
                      </ul>
                    </div>
                  {/if}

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
                    <fieldset class="answer-fieldset">
                      <legend>Opsi jawaban</legend>
                      <p class="hint answer-hint">Tandai kunci jawaban di kanan.</p>
                      <div class="answer-options">
                        {#each OPTIONS as option (option.letter)}
                          {@const isKey = (block.answer ?? '').trim().toUpperCase() === option.letter}
                          <div class="answer-option" class:is-key={isKey}>
                            <span class="answer-letter" aria-hidden="true">{option.letter}</span>
                            <input
                              class="answer-text"
                              aria-label={`Teks opsi ${option.letter}`}
                              bind:value={block[option.prop]}
                            />
                            <label class="key-pick">
                              <input
                                type="radio"
                                name={`story-key-${block.key}`}
                                value={option.letter}
                                checked={isKey}
                                aria-label={`Jadikan opsi ${option.letter} kunci jawaban`}
                                onchange={() => (block.answer = option.letter)}
                              />
                              <span>Kunci</span>
                            </label>
                          </div>
                        {/each}
                      </div>
                    </fieldset>
                  {:else}
                    <div class="field">
                      <label for={`block-answer-${block.key}`}>Jawaban benar</label>
                      <input
                        id={`block-answer-${block.key}`}
                        bind:value={block.answer}
                        placeholder="mencair|melebur"
                      />
                      <p class="hint">Pisahkan beberapa jawaban benar dengan tanda |, misalnya mencair|melebur.</p>
                    </div>
                  {/if}

                  <div class="field">
                    <label for={`block-explanation-${block.key}`}>Pembahasan</label>
                    <textarea
                      id={`block-explanation-${block.key}`}
                      rows="2"
                      bind:value={block.explanation}
                    ></textarea>
                  </div>

                  {#if block.showImage || block.imagePath}
                    <div class="field">
                      <label for={`block-image-${block.key}`}>Gambar (opsional)</label>
                      <input
                        id={`block-image-${block.key}`}
                        type="file"
                        accept="image/*"
                        onchange={(event) => handleFileChange(block, event)}
                      />
                      {#if block.imagePath && !block.file}
                        <p class="hint">Gambar sudah tersimpan. Pilih file baru untuk mengganti.</p>
                      {/if}
                    </div>
                  {/if}

                  <div class="story-qextras">
                    {#if !(block.showImage || block.imagePath)}
                      <button type="button" class="ghost" onclick={() => (block.showImage = true)}>
                        <Icon name="plus" /> Tambah gambar
                      </button>
                    {/if}
                    <button
                      type="button"
                      class="ghost danger"
                      disabled={blocks.length === 1}
                      onclick={() => removeBlock(block.key)}
                    >
                      Hapus pertanyaan
                    </button>
                  </div>
                </div>
              {:else}
                <div class="story-qrow">
                  <button
                    type="button"
                    class="story-qopen"
                    aria-expanded="false"
                    onclick={() => (openKey = block.key)}
                  >
                    <span class="story-qnum">{index + 1}</span>
                    <span class="story-qmain">
                      <span class="story-qtext" class:empty={!block.prompt.trim()}>
                        {block.prompt.trim() || 'Belum ada teks soal'}
                      </span>
                      <span class="story-qmeta">{blockSummary(block)}</span>
                    </span>
                  </button>
                  <div class="story-qacts">
                    <button
                      type="button"
                      class="icon-btn"
                      aria-label={`Geser pertanyaan ${index + 1} naik`}
                      disabled={index === 0}
                      onclick={() => moveBlockRow(index, -1)}
                    >
                      <Icon name="chevron-up" />
                    </button>
                    <button
                      type="button"
                      class="icon-btn"
                      aria-label={`Geser pertanyaan ${index + 1} turun`}
                      disabled={index === blocks.length - 1}
                      onclick={() => moveBlockRow(index, 1)}
                    >
                      <Icon name="chevron-down" />
                    </button>
                  </div>
                </div>
              {/if}
            </div>
          {/each}
        </div>

        <button type="button" id="story-add-question" class="secondary" onclick={addBlock}>
          <Icon name="plus" /> Tambah pertanyaan
        </button>
      </section>
    </div>

    <footer class="dialog-foot">
      <button type="button" class="ghost push-left" onclick={requestClose}>Batal</button>
      <button type="submit" id="story-save" class="primary" disabled={saving}>
        {saving ? 'Menyimpan…' : mode === 'edit' ? 'Simpan perubahan' : 'Simpan'}
      </button>
    </footer>
  </form>
</dialog>
