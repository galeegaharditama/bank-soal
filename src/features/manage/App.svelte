<script>
  import { GRADES } from '$lib/domain/model/question/Question.js';
  import { matchesFilter } from '$lib/domain/model/question/Selection.js';
  import { questionRepository, taxonomyRepository } from '$lib/data/container.js';
  import { setStatus, showToast } from '../shared/feedback.svelte.js';
  import { TYPE_LABELS, unique } from '../shared/ui.js';
  import RequireAuth from '../shared/RequireAuth.svelte';
  import Icon from '../shared/Icon.svelte';

  const SKELETON_ROWS = [0, 1, 2, 3];

  let allQuestions = $state([]);
  let subjects = $state([]);
  let chapters = $state([]);
  let selected = $state([]);
  let loading = $state(true);

  let subjectFilter = $state('');
  let gradeFilter = $state('');
  let query = $state('');

  let selectAllBox = $state();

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
      const [questions, subjectList] = await Promise.all([
        questionRepository.list(),
        taxonomyRepository.listSubjects(),
      ]);
      const chapterList = await taxonomyRepository.listChapters();

      allQuestions = questions;
      subjects = subjectList;
      chapters = chapterList;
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
    selected = [];
    loading = true;
  }

  function toggleSelected(id, checked) {
    if (checked) {
      if (!selected.includes(id)) selected = [...selected, id];
    } else {
      selected = selected.filter((item) => item !== id);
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

  function closeMenu(event) {
    event.currentTarget.closest('details').open = false;
  }

  function rowMeta(question) {
    return [
      question.subject,
      question.grade ? `Kelas ${question.grade}` : null,
      question.chapter,
      TYPE_LABELS[question.type],
    ]
      .filter(Boolean)
      .join(' · ');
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
        <button type="button" id="import-toggle" class="secondary"><Icon name="upload" /> Impor CSV</button>
        <button type="button" id="export-csv" class="secondary" title="Ekspor semua soal yang sedang tampil">
          <Icon name="download" /> Ekspor
        </button>
        <button type="button" id="new-question" class="primary"><Icon name="plus" /> Tambah soal</button>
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
        <button type="button" id="bulk-export" class="secondary">Ekspor</button>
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
      <div id="question-list" aria-busy={loading ? 'true' : undefined}>
        {#if loading}
          {#each SKELETON_ROWS as row (row)}
            <div class="skeleton-row"><i></i><i></i></div>
          {/each}
        {:else}
          {#each visibleQuestions as question (question.id)}
            <div class="question-row" class:picked={selected.includes(question.id)}>
              <label class="cell-check">
                <input
                  type="checkbox"
                  aria-label={`Pilih soal: ${question.prompt ?? ''}`}
                  checked={selected.includes(question.id)}
                  onchange={(event) => toggleSelected(question.id, event.currentTarget.checked)}
                />
              </label>
              <div class="cell-main">
                <div class="cell-soal">{question.prompt || '—'}</div>
                <div class="cell-meta">{rowMeta(question)}</div>
              </div>
              <div class="cell-status">
                <label class="switch">
                  <input
                    type="checkbox"
                    aria-label={`Tayangkan soal: ${question.prompt ?? ''}`}
                    checked={question.active}
                    onchange={(event) => setQuestionActive(question, event.currentTarget)}
                  />
                  <span class="switch-text">{question.active ? 'Aktif' : 'Draf'}</span>
                </label>
              </div>
              <div class="cell-actions">
                <details class="menu">
                  <summary aria-label={`Aksi untuk soal: ${question.prompt ?? ''}`}><Icon name="more" /></summary>
                  <div class="menu-panel">
                    <button type="button" class="ghost" aria-label={`Edit soal: ${question.prompt ?? ''}`} onclick={closeMenu}>Edit</button>
                    <button type="button" class="ghost" aria-label={`Duplikat soal: ${question.prompt ?? ''}`} onclick={closeMenu}>Duplikat</button>
                    <button
                      type="button"
                      class="ghost danger"
                      aria-label={`Hapus soal: ${question.prompt ?? ''}`}
                      onclick={(event) => {
                        closeMenu(event);
                        deleteQuestions([question]);
                      }}
                    >
                      Hapus
                    </button>
                  </div>
                </details>
              </div>
            </div>
          {/each}
        {/if}
      </div>
      {#if !loading && visibleQuestions.length === 0}
        <div id="empty-state" class="empty-state">
          <p id="empty-text">
            {filtering
              ? 'Tidak ada soal yang cocok. Hapus filter atau kata kunci.'
              : 'Belum ada soal.'}
          </p>
          <div class="row">
            {#if !filtering}
              <button type="button" id="empty-add" class="primary"><Icon name="plus" /> Tambah soal</button>
              <button type="button" id="empty-import" class="secondary">Impor CSV</button>
            {:else}
              <button type="button" id="empty-clear" class="secondary" onclick={clearFilters}>Hapus filter</button>
            {/if}
          </div>
        </div>
      {/if}
    </section>
  </section>
</RequireAuth>
