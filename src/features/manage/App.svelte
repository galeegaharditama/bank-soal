<script>
  import { GRADES } from '$lib/domain/model/question/Question.js';
  import { matchesFilter } from '$lib/domain/model/question/Selection.js';
  import { questionRepository, storyRepository, taxonomyRepository } from '$lib/data/container.js';
  import { setStatus, showToast } from '../shared/feedback.svelte.js';
  import { unique } from '../shared/ui.js';
  import RequireAuth from '../shared/RequireAuth.svelte';
  import Icon from '../shared/Icon.svelte';
  import QuestionList from './QuestionList.svelte';
  import QuestionEditor from './QuestionEditor.svelte';
  import StoryComposer from './StoryComposer.svelte';
  import CsvPanel from './CsvPanel.svelte';

  let allQuestions = $state([]);
  let subjects = $state([]);
  let chapters = $state([]);
  let stories = $state([]);
  let selected = $state([]);
  let loading = $state(true);

  let subjectFilter = $state('');
  let gradeFilter = $state('');
  let query = $state('');

  let selectAllBox = $state();
  let editor = $state();
  let storyComposer = $state();
  let csvPanel = $state();

  const visibleQuestions = $derived(
    allQuestions.filter((question) =>
      matchesFilter(question, { subject: subjectFilter, grade: gradeFilter, query: query.trim() })
    )
  );
  const selectedVisible = $derived(
    selected.filter((id) => visibleQuestions.some((question) => question.id === id))
  );
  const selectedCount = $derived(selectedVisible.length);
  const allSelected = $derived(
    visibleQuestions.length > 0 && visibleQuestions.every((question) => selected.includes(question.id))
  );
  const someSelected = $derived(!allSelected && selectedCount > 0);
  const filtering = $derived(allQuestions.length > 0);
  const subjectNames = $derived(unique(subjects.map((subject) => subject.name).filter(Boolean)));
  const countLabel = $derived(
    loading
      ? 'Memuat soal…'
      : visibleQuestions.length === allQuestions.length
        ? `${allQuestions.length} soal`
        : `${visibleQuestions.length} dari ${allQuestions.length} soal`
  );

  $effect(() => {
    const visibleIds = new Set(visibleQuestions.map((question) => question.id));
    if (selected.some((id) => !visibleIds.has(id))) {
      selected = selected.filter((id) => visibleIds.has(id));
    }
  });

  $effect(() => {
    if (selectAllBox) selectAllBox.indeterminate = someSelected;
  });

  async function refresh({ skeleton = false } = {}) {
    if (skeleton) loading = true;

    try {
      const [questions, subjectList, chapterList, storyList] = await Promise.all([
        questionRepository.list(),
        taxonomyRepository.listSubjects(),
        taxonomyRepository.listChapters(),
        storyRepository.list(),
      ]);

      allQuestions = questions;
      subjects = subjectList;
      chapters = chapterList;
      stories = storyList;
      setStatus('');

      const names = unique(subjectList.map((subject) => subject.name).filter(Boolean));
      if (subjectFilter && !names.includes(subjectFilter)) subjectFilter = '';
      loading = false;
    } catch (error) {
      setStatus(error.message, 'error', () => refresh({ skeleton: true }));
    }
  }

  function handleSignedIn() {
    refresh({ skeleton: true });
  }

  function handleSignedOut() {
    allQuestions = [];
    stories = [];
    selected = [];
    loading = true;
  }

  function toggleSelected(question, checked) {
    if (checked) {
      if (!selected.includes(question.id)) selected = [...selected, question.id];
    } else {
      selected = selected.filter((id) => id !== question.id);
    }
  }

  function toggleAll(event) {
    selected = event.currentTarget.checked ? visibleQuestions.map((question) => question.id) : [];
  }

  function clearSelection() {
    selected = [];
  }

  function clearFilters() {
    query = '';
    subjectFilter = '';
    gradeFilter = '';
  }

  function openEditor(question = null, mode = 'add') {
    editor?.open(question, mode);
  }

  function deleteQuestion(question) {
    deleteQuestions([question]);
  }

  async function setQuestionActive(question, toggle) {
    const next = toggle.checked;
    try {
      await questionRepository.setActive([question.id], next);
      question.active = next;
    } catch (error) {
      toggle.checked = question.active;
      showToast(error.message, null, 'error');
    }
  }

  async function setManyActive(active) {
    const ids = selectedVisible;
    try {
      await questionRepository.setActive(ids, active);
      const idSet = new Set(ids);
      for (const question of allQuestions) {
        if (idSet.has(question.id)) question.active = active;
      }
      selected = [];
      showToast(`${ids.length} soal ${active ? 'diaktifkan' : 'dijadikan draf'}.`);
    } catch (error) {
      showToast(error.message, null, 'error');
    }
  }

  async function deleteQuestions(questions) {
    const ids = questions.map((question) => question.id);
    const idSet = new Set(ids);

    try {
      await questionRepository.removeMany(ids);

      allQuestions = allQuestions.filter((question) => !idSet.has(question.id));
      selected = selected.filter((id) => !idSet.has(id));

      showToast(ids.length === 1 ? 'Soal dihapus.' : `${ids.length} soal dihapus.`, {
        label: 'Urungkan',
        run: async () => {
          try {
            await questionRepository.createMany(questions);
            await refresh();
            showToast('Penghapusan dibatalkan.');
          } catch (error) {
            showToast(error.message, null, 'error');
          }
        },
      });
    } catch (error) {
      showToast(error.message, null, 'error');
    }
  }

  function deleteSelected() {
    deleteQuestions(allQuestions.filter((question) => selected.includes(question.id)));
  }

  function exportSelected() {
    csvPanel?.exportCsv(
      allQuestions.filter((question) => selected.includes(question.id)),
      'terpilih'
    );
  }
</script>

<RequireAuth current="soal" onSignedIn={handleSignedIn} onSignedOut={handleSignedOut}>
  <section id="app-view">
    <header class="page-head">
      <div class="page-title">
        <h1>Koleksi soal</h1>
        <span id="count" class="page-count">{countLabel}</span>
      </div>
      <div class="page-actions">
        <button type="button" id="import-toggle" class="secondary" onclick={() => csvPanel?.openImport()}><Icon name="upload" /> Impor CSV</button>
        <button type="button" id="export-csv" class="secondary" title="Ekspor semua soal yang sedang tampil" onclick={() => csvPanel?.exportCsv(visibleQuestions)}>
          <Icon name="download" /> Ekspor
        </button>
        <button type="button" id="new-story" class="secondary" onclick={() => storyComposer?.open()}><Icon name="plus" /> Buat soal cerita</button>
        <button type="button" id="new-question" class="primary" onclick={() => openEditor()}><Icon name="plus" /> Tambah soal</button>
      </div>
    </header>

    <div class="toolbar" role="search" aria-label="Cari dan filter soal">
      <div class="search-box">
        <Icon name="search" />
        <input id="search" type="search" placeholder="Cari soal" aria-label="Cari soal" bind:value={query} />
      </div>
      <select id="subject-filter" aria-label="Filter mapel" bind:value={subjectFilter}>
        <option value="">Semua mapel</option>
        {#each subjectNames as name (name)}
          <option value={name}>{name}</option>
        {/each}
      </select>
      <select id="grade-filter" aria-label="Filter kelas" bind:value={gradeFilter}>
        <option value="">Semua kelas</option>
        {#each GRADES as grade (grade)}
          <option value={String(grade)}>Kelas {grade}</option>
        {/each}
      </select>
    </div>

    {#if selectedCount > 0}
      <div id="bulk-bar" class="bulk-bar">
        <span id="bulk-count">{selectedCount} dipilih</span>
        <button type="button" id="bulk-activate" class="secondary" onclick={() => setManyActive(true)}>Aktifkan</button>
        <button type="button" id="bulk-deactivate" class="secondary" onclick={() => setManyActive(false)}>Nonaktifkan</button>
        <button type="button" id="bulk-export" class="secondary" onclick={exportSelected}>Ekspor</button>
        <button type="button" id="bulk-delete" class="danger" onclick={deleteSelected}>Hapus</button>
        <button type="button" id="bulk-clear" class="link" onclick={clearSelection}>Batal pilih</button>
      </div>
    {/if}

    <section class="card list-card" aria-label="Daftar soal">
      <div class="list-head">
        <label class="check-all">
          <input type="checkbox" bind:this={selectAllBox} checked={allSelected} onchange={toggleAll} /> Pilih semua
        </label>
      </div>
      <QuestionList
        questions={visibleQuestions}
        {selected}
        {loading}
        onToggleSelected={toggleSelected}
        onOpen={openEditor}
        onDelete={deleteQuestion}
        onToggleActive={setQuestionActive}
      />
      {#if !loading && visibleQuestions.length === 0}
        <div id="empty-state" class="empty-state">
          <p id="empty-text">
            {filtering
              ? 'Tidak ada soal yang cocok. Hapus filter atau kata kunci.'
              : 'Belum ada soal.'}
          </p>
          <div class="row">
            {#if !filtering}
              <button type="button" id="empty-add" class="primary" onclick={() => openEditor()}><Icon name="plus" /> Tambah soal</button>
              <button type="button" id="empty-import" class="secondary" onclick={() => csvPanel?.openImport()}>Impor CSV</button>
            {:else}
              <button type="button" id="empty-clear" class="secondary" onclick={clearFilters}>Hapus filter</button>
            {/if}
          </div>
        </div>
      {/if}
    </section>
  </section>
  <QuestionEditor
    bind:this={editor}
    {subjects}
    {chapters}
    {stories}
    questions={allQuestions}
    onSaved={() => refresh()}
  />
  <StoryComposer bind:this={storyComposer} {subjects} {chapters} onSaved={() => refresh()} />
  <CsvPanel
    bind:this={csvPanel}
    subjectFilter={subjectFilter}
    gradeFilter={gradeFilter}
    onImported={() => refresh()}
  />
</RequireAuth>
