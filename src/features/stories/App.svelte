<script>
  import { GRADES } from '$lib/domain/model/question/Question.js';
  import { questionRepository, storyRepository, taxonomyRepository } from '$lib/data/container.js';
  import { setStatus, showToast } from '../shared/feedback.svelte.js';
  import { unique } from '../shared/ui.js';
  import RequireAuth from '../shared/RequireAuth.svelte';
  import Icon from '../shared/Icon.svelte';
  import StoryList from './StoryList.svelte';
  import StoryWorkspace from './StoryWorkspace.svelte';
  import { storyStatus } from './storyWorkspace.js';

  let allQuestions = $state([]);
  let subjects = $state([]);
  let chapters = $state([]);
  let stories = $state([]);
  let loading = $state(true);

  let subjectFilter = $state('');
  let gradeFilter = $state('');
  let query = $state('');

  let workspace = $state();

  const storyRows = $derived.by(() => {
    const byStory = new Map();
    for (const question of allQuestions) {
      if (!question.storyId) continue;
      const list = byStory.get(question.storyId);
      if (list) list.push(question);
      else byStory.set(question.storyId, [question]);
    }

    return stories.map((story) => {
      const members = byStory.get(story.id) ?? [];
      const subject =
        members[0]?.subject ?? subjects.find((item) => item.id === story.subjectId)?.name ?? '';
      const chapter =
        members[0]?.chapter ?? chapters.find((item) => item.id === story.chapterId)?.name ?? '';
      return { story, members, subject, chapter, status: storyStatus(members) };
    });
  });

  const visibleRows = $derived(
    storyRows.filter((row) => {
      if (subjectFilter && row.subject !== subjectFilter) return false;
      if (gradeFilter && String(row.story.grade) !== gradeFilter) return false;
      const keyword = query.trim().toLowerCase();
      if (!keyword) return true;
      return [row.story.body, row.subject, row.chapter]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(keyword);
    })
  );

  const filtering = $derived(storyRows.length > 0);
  const subjectNames = $derived(unique(subjects.map((subject) => subject.name).filter(Boolean)));
  const countLabel = $derived(
    loading
      ? 'Memuat cerita…'
      : visibleRows.length === storyRows.length
        ? `${storyRows.length} cerita`
        : `${visibleRows.length} dari ${storyRows.length} cerita`
  );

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
    subjects = [];
    chapters = [];
    stories = [];
    loading = true;
  }

  function clearFilters() {
    query = '';
    subjectFilter = '';
    gradeFilter = '';
  }

  function openWorkspace(story = null) {
    workspace?.open(story);
  }

  async function setStoryActive(row, input) {
    if (!row.members.length) return;
    const next = input.checked;
    const ids = row.members.map((question) => question.id);

    try {
      await questionRepository.setActive(ids, next);
      for (const question of allQuestions) {
        if (question.storyId === row.story.id) question.active = next;
      }
      showToast(next ? 'Cerita diaktifkan.' : 'Cerita dijadikan draf.');
    } catch (error) {
      input.checked = !next;
      showToast(error.message, null, 'error');
    }
  }

  async function deleteStory(row) {
    const count = row.members.length;
    const question = count ? `Hapus cerita ini dan ${count} pertanyaannya?` : 'Hapus cerita ini?';
    if (!confirm(question)) return;

    const storyToRestore = { ...row.story };
    const membersToRestore = row.members.map((member) => ({ ...member }));
    const ids = row.members.map((member) => member.id);

    try {
      await questionRepository.removeMany(ids);
      await storyRepository.remove(row.story.id);

      const idSet = new Set(ids);
      allQuestions = allQuestions.filter((item) => !idSet.has(item.id));
      stories = stories.filter((item) => item.id !== row.story.id);

      showToast(count ? `Cerita dan ${count} soal dihapus.` : 'Cerita dihapus.', {
        label: 'Urungkan',
        run: async () => {
          try {
            await storyRepository.create(storyToRestore);
            if (membersToRestore.length) await questionRepository.createMany(membersToRestore);
            await refresh();
            showToast('Penghapusan dibatalkan.');
          } catch (error) {
            showToast(error.message, null, 'error');
          }
        },
      });
    } catch (error) {
      showToast(error.message, null, 'error');
      refresh();
    }
  }
</script>

<RequireAuth current="cerita" onSignedIn={handleSignedIn} onSignedOut={handleSignedOut}>
  <section id="app-view">
    <header class="page-head">
      <div class="page-title">
        <h1>Soal cerita</h1>
        <span id="count" class="page-count">{countLabel}</span>
      </div>
      <div class="page-actions">
        <button type="button" id="new-story" class="primary" onclick={() => openWorkspace()}>
          <Icon name="plus" /> Buat soal cerita
        </button>
      </div>
    </header>

    <div class="toolbar" role="search" aria-label="Cari dan filter cerita">
      <div class="search-box">
        <Icon name="search" />
        <input id="search" type="search" placeholder="Cari cerita" aria-label="Cari cerita" bind:value={query} />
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

    <section class="card list-card" aria-label="Daftar soal cerita">
      <StoryList
        rows={visibleRows}
        {loading}
        onOpen={openWorkspace}
        onDelete={deleteStory}
        onToggleActive={setStoryActive}
      />
      {#if !loading && visibleRows.length === 0}
        <div id="empty-state" class="empty-state">
          <p id="empty-text">
            {filtering
              ? 'Tidak ada cerita yang cocok. Hapus filter atau kata kunci.'
              : 'Belum ada soal cerita.'}
          </p>
          <div class="row">
            {#if filtering}
              <button type="button" id="empty-clear" class="secondary" onclick={clearFilters}>Hapus filter</button>
            {:else}
              <button type="button" id="empty-add" class="primary" onclick={() => openWorkspace()}>
                <Icon name="plus" /> Buat soal cerita
              </button>
            {/if}
          </div>
        </div>
      {/if}
    </section>
  </section>

  <StoryWorkspace
    bind:this={workspace}
    {subjects}
    {chapters}
    questions={allQuestions}
    onSaved={() => refresh()}
  />
</RequireAuth>
