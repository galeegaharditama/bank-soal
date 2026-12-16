<script>
  import { GRADES } from '$lib/domain/model/question/Question.js';
  import { validateName } from '$lib/domain/model/taxonomy/Taxonomy.js';
  import { questionRepository, taxonomyRepository } from '$lib/data/container.js';
  import { setStatus, showToast } from '../shared/feedback.svelte.js';
  import RequireAuth from '../shared/RequireAuth.svelte';
  import Icon from '../shared/Icon.svelte';
  import TaxonomyItem from './TaxonomyItem.svelte';

  let subjects = $state([]);
  let chapters = $state([]);
  let subjectId = $state('');
  let grade = $state('');
  let loading = $state(true);
  let contentReady = $state(false);

  let subjectName = $state('');
  let subjectError = $state('');
  let chapterName = $state('');
  let chapterError = $state('');
  let subjectNameEl = $state();
  let chapterNameEl = $state();

  const currentGrade = $derived(Number(grade) || null);
  const hasContext = $derived(Boolean(subjectId && currentGrade));

  async function loadChapters() {
    const sid = subjectId;
    const g = currentGrade;
    chapters = sid && g ? await taxonomyRepository.listChapters({ subjectId: sid, grade: g }) : [];
  }

  async function loadAll() {
    subjects = await taxonomyRepository.listSubjects();

    if (!subjects.some((subject) => subject.id === subjectId)) {
      subjectId = subjects[0]?.id ?? '';
    }
    if (!GRADES.map(String).includes(String(grade))) {
      grade = String(GRADES[0]);
    }

    await loadChapters();
    setStatus('');
  }

  async function handleSignedIn() {
    loading = true;
    contentReady = false;
    try {
      await loadAll();
      loading = false;
      contentReady = true;
    } catch (error) {
      loading = false;
      contentReady = false;
      setStatus(error.message, 'error', () => handleSignedIn());
    }
  }

  function handleSignedOut() {
    subjects = [];
    chapters = [];
    subjectId = '';
    grade = '';
    loading = true;
    contentReady = false;
    subjectName = '';
    subjectError = '';
    chapterName = '';
    chapterError = '';
  }

  function reloadChapters() {
    loadChapters().catch((error) => showToast(error.message, null, 'error'));
  }

  function handleSubjectFilterChange(event) {
    subjectId = event.currentTarget.value;
    reloadChapters();
  }

  function handleGradeFilterChange(event) {
    grade = event.currentTarget.value;
    reloadChapters();
  }

  async function submitSubject(event) {
    event.preventDefault();
    subjectError = '';

    const errors = validateName(subjectName, 'Nama mapel');
    if (errors.length) {
      subjectError = errors.join(' ');
      subjectNameEl?.focus();
      return;
    }

    try {
      await taxonomyRepository.createSubject(subjectName);
      subjectName = '';
      await loadAll();
      showToast('Mapel ditambahkan.');
    } catch (error) {
      subjectError = error.message;
    }
  }

  async function submitChapter(event) {
    event.preventDefault();
    chapterError = '';

    const errors = validateName(chapterName, 'Nama bab');
    if (errors.length) {
      chapterError = errors.join(' ');
      chapterNameEl?.focus();
      return;
    }

    try {
      await taxonomyRepository.createChapter({
        subjectId,
        grade: currentGrade,
        name: chapterName,
      });
      chapterName = '';
      await loadChapters();
      showToast('Bab ditambahkan.');
    } catch (error) {
      chapterError = error.message;
    }
  }

  async function renameSubject(subject, name) {
    const errors = validateName(name, 'Nama mapel');
    if (errors.length) {
      showToast(errors.join(' '), null, 'error');
      return false;
    }

    try {
      await taxonomyRepository.renameSubject(subject.id, name);
      await loadAll();
      showToast('Mapel diperbarui.');
      return true;
    } catch (error) {
      showToast(error.message, null, 'error');
      return false;
    }
  }

  async function deleteSubject(subject, showNote) {
    try {
      const used = await questionRepository.count({ subjectId: subject.id });
      if (used) {
        showNote(`dipakai ${used} soal`);
        return;
      }

      if (!confirm(`Hapus mapel "${subject.name}"?`)) return;

      await taxonomyRepository.removeSubject(subject.id);
      await loadAll();
      showToast('Mapel dihapus.');
    } catch (error) {
      showNote(error.message, 'error');
    }
  }

  async function renameChapter(chapter, name) {
    const errors = validateName(name, 'Nama bab');
    if (errors.length) {
      showToast(errors.join(' '), null, 'error');
      return false;
    }

    try {
      await taxonomyRepository.renameChapter(chapter.id, name);
      await loadChapters();
      showToast('Bab diperbarui.');
      return true;
    } catch (error) {
      showToast(error.message, null, 'error');
      return false;
    }
  }

  async function deleteChapter(chapter, showNote) {
    try {
      const used = await questionRepository.count({ chapterId: chapter.id });
      if (used) {
        showNote(`dipakai ${used} soal`);
        return;
      }

      if (!confirm(`Hapus bab "${chapter.name}"?`)) return;

      await taxonomyRepository.removeChapter(chapter.id);
      await loadChapters();
      showToast('Bab dihapus.');
    } catch (error) {
      showNote(error.message, 'error');
    }
  }
</script>

<RequireAuth current="taxonomy" onSignedIn={handleSignedIn} onSignedOut={handleSignedOut}>
  <section id="app-view">
    <header class="page-head">
      <div class="page-title">
        <h1>Mapel & Bab</h1>
      </div>
    </header>

    {#if loading}
      <div id="loading" class="taxonomy-loading" role="status" aria-live="polite">
        <span class="sr-only">Memuat mapel dan bab...</span>
        <div class="skeleton-row" aria-hidden="true"><i></i><i></i></div>
        <div class="skeleton-row" aria-hidden="true"><i></i><i></i></div>
        <div class="skeleton-row" aria-hidden="true"><i></i><i></i></div>
      </div>
    {/if}

    <div id="taxonomy-content" class="taxonomy-grid" hidden={!contentReady}>
      <section class="card taxonomy-card" aria-labelledby="subject-heading">
        <div class="card-head">
          <h2 id="subject-heading">Mapel</h2>
          <span id="subject-count" class="card-count">{subjects.length ? `${subjects.length} mapel` : ''}</span>
        </div>
        <form id="subject-form" class="inline-form" onsubmit={submitSubject}>
          <label class="sr-only" for="subject-name">Nama mapel baru</label>
          <input
            id="subject-name"
            placeholder="Nama mapel"
            maxlength="60"
            bind:this={subjectNameEl}
            bind:value={subjectName}
            oninput={() => (subjectError = '')}
          />
          <button type="submit" class="primary" aria-label="Tambah mapel"><Icon name="plus" /> Tambah</button>
        </form>
        {#if subjectError}
          <p id="subject-error" class="form-error" role="alert">{subjectError}</p>
        {/if}
        <ul id="subject-list" class="taxonomy-list">
          {#if !subjects.length}
            <li class="muted">Belum ada mapel. Tambah mapel pertama di atas.</li>
          {:else}
            {#each subjects as subject (subject.id)}
              <TaxonomyItem
                name={subject.name}
                context="mapel"
                onRename={(name) => renameSubject(subject, name)}
                onDelete={(showNote) => deleteSubject(subject, showNote)}
              />
            {/each}
          {/if}
        </ul>
      </section>

      <section class="card taxonomy-card" aria-labelledby="chapter-heading">
        <div class="card-head">
          <h2 id="chapter-heading">Bab</h2>
          <span id="chapter-count" class="card-count">{hasContext && chapters.length ? `${chapters.length} bab` : ''}</span>
        </div>
        <div class="taxonomy-filters">
          <div class="field">
            <label for="filter-subject">Mapel</label>
            <select id="filter-subject" value={subjectId} onchange={handleSubjectFilterChange}>
              <option value="">— Pilih mapel —</option>
              {#each subjects as subject (subject.id)}
                <option value={subject.id}>{subject.name}</option>
              {/each}
            </select>
          </div>
          <div class="field">
            <label for="filter-grade">Kelas</label>
            <select id="filter-grade" value={grade} onchange={handleGradeFilterChange}>
              <option value="">— Pilih kelas —</option>
              {#each GRADES as item (item)}
                <option value={String(item)}>Kelas {item}</option>
              {/each}
            </select>
          </div>
        </div>
        <form id="chapter-form" class="inline-form" onsubmit={submitChapter}>
          <label class="sr-only" for="chapter-name">Nama bab baru</label>
          <input
            id="chapter-name"
            placeholder="Nama bab"
            maxlength="60"
            bind:this={chapterNameEl}
            bind:value={chapterName}
            disabled={!hasContext}
            oninput={() => (chapterError = '')}
          />
          <button type="submit" class="primary" aria-label="Tambah bab" disabled={!hasContext}><Icon name="plus" /> Tambah</button>
        </form>
        {#if chapterError}
          <p id="chapter-error" class="form-error" role="alert">{chapterError}</p>
        {/if}
        <ul id="chapter-list" class="taxonomy-list">
          {#if !subjects.length}
            <li class="muted">Buat mapel dulu.</li>
          {:else if !hasContext}
            <li class="muted">Pilih mapel dan kelas dulu.</li>
          {:else if !chapters.length}
            <li class="muted">Belum ada bab untuk pilihan ini.</li>
          {:else}
            {#each chapters as chapter (chapter.id)}
              <TaxonomyItem
                name={chapter.name}
                context="bab"
                onRename={(name) => renameChapter(chapter, name)}
                onDelete={(showNote) => deleteChapter(chapter, showNote)}
              />
            {/each}
          {/if}
        </ul>
      </section>
    </div>
  </section>
</RequireAuth>
