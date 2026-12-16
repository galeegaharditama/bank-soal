<script>
  import { rowsToQuestions, questionsToCsv, groupStoryRows } from '$lib/data/csv/QuestionCsv.js';
  import { buildTemplateCsv, TEMPLATE_FILE_NAME } from '$lib/data/csv/CsvTemplate.js';
  import { createStory } from '$lib/domain/model/story/Story.js';
  import { questionRepository, storyRepository, taxonomyRepository } from '$lib/data/container.js';
  import { showToast } from '../shared/feedback.svelte.js';
  import { downloadText } from '../shared/ui.js';
  import Icon from '../shared/Icon.svelte';

  let { subjectFilter = '', gradeFilter = '', onImported } = $props();

  let dialogEl = $state();
  let fileInput = $state();
  let pendingImport = $state([]);
  let report = $state(null);
  let importError = $state('');
  let importing = $state(false);

  const today = () => {
    const now = new Date();
    const pad = (value) => String(value).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  };

  const filterSlug = () => {
    const name = (subjectFilter || 'semua-mapel').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const grade = gradeFilter ? `kelas-${gradeFilter}` : 'semua-kelas';
    return `${name}-${grade}`;
  };

  function chapterPlanText(plan) {
    const shown = plan.missingChapters
      .slice(0, 5)
      .map((chapter) => `${chapter.subjectName} kelas ${chapter.grade} · ${chapter.name}`);
    const rest = plan.missingChapters.length - shown.length;
    return `Bab baru akan dibuat: ${shown.join('; ')}${rest > 0 ? `; dan ${rest} lainnya` : ''}.`;
  }

  export function openImport() {
    if (!dialogEl) return;
    importError = '';
    dialogEl.showModal();
    fileInput?.focus();
  }

  function closeImport() {
    importError = '';
    dialogEl.close();
  }

  function handleBackdrop(event) {
    if (event.target === dialogEl) closeImport();
  }

  function downloadTemplate() {
    downloadText(TEMPLATE_FILE_NAME, buildTemplateCsv());
  }

  export function exportCsv(questions, suffix = '') {
    if (!questions.length) {
      showToast('Tidak ada soal untuk diekspor.', null, 'error');
      return;
    }

    const name = `soal-${filterSlug()}${suffix ? `-${suffix}` : ''}-${today()}.csv`;
    downloadText(name, questionsToCsv(questions));
    showToast(`${questions.length} soal diekspor ke ${name}.`);
  }

  async function preview() {
    importError = '';
    const file = fileInput?.files?.[0];
    if (!file) {
      importError = 'Pilih file CSV dulu.';
      fileInput?.focus();
      return;
    }

    try {
      const { questions, rejected } = rowsToQuestions(await file.text());
      const plan = await taxonomyRepository.plan(questions);
      const storyGroups = groupStoryRows(questions);

      pendingImport = questions;
      report = {
        questions,
        rejected,
        plan,
        storyCount: storyGroups.length,
        storyQuestionCount: questions.filter((question) => question.storyBody).length,
      };
    } catch (error) {
      pendingImport = [];
      report = null;
      importError = error.message;
    }
  }

  async function saveImport() {
    if (!pendingImport.length) return;

    const count = pendingImport.length;
    importing = true;
    importError = '';

    try {
      const lookups = await taxonomyRepository.ensure(pendingImport);
      for (const question of pendingImport) {
        question.subjectId = lookups.subjectIdFor(question.subject);
        question.chapterId = lookups.chapterIdFor(question);
      }

      const groups = groupStoryRows(pendingImport);
      for (const group of groups) {
        const story = await storyRepository.create(
          createStory({
            subjectId: group.subjectId,
            chapterId: group.chapterId,
            grade: group.grade,
            body: group.body,
          })
        );
        for (const question of group.questions) question.storyId = story.id;
      }

      await questionRepository.createMany(pendingImport);

      pendingImport = [];
      if (fileInput) fileInput.value = '';
      report = null;
      dialogEl.close();
      await onImported?.();
      showToast(groups.length ? `${count} soal dan ${groups.length} cerita diimpor.` : `${count} soal diimpor.`);
    } catch (error) {
      importError = `Impor gagal: ${error.message}`;
    } finally {
      importing = false;
    }
  }
</script>

<dialog
  bind:this={dialogEl}
  id="import-dialog"
  class="modal import-dialog"
  aria-labelledby="import-title"
  onclick={handleBackdrop}
>
  <div class="modal-layout">
    <header class="dialog-head">
      <div>
        <h2 id="import-title">Impor CSV</h2>
        <p class="dialog-sub">Tambahkan banyak soal dari satu file.</p>
      </div>
      <button type="button" id="import-close" class="icon-btn" aria-label="Tutup" onclick={closeImport}>
        <Icon name="x" />
      </button>
    </header>
    <div class="dialog-body">
      <div class="import-help">
        <p class="import-lead">Kolom yang dikenali</p>
        <p class="column-list"><code>mapel, kelas, bab, cerita, urutan, tipe, soal, gambar, opsi_a, opsi_b, opsi_c, opsi_d, jawaban, pembahasan, aktif</code></p>
        <p class="hint">Pemisah koma atau titik koma. Isi <code>cerita</code> dan <code>urutan</code> untuk anggota cerita; kosongkan keduanya untuk soal lepas. Baris yang melanggar aturan ditolak dan disebut nomornya. Tidak ada data yang ditulis sebelum kamu menekan Impor.</p>
      </div>
      {#if importError}
        <p id="import-error" class="form-error" role="alert">{importError}</p>
      {/if}
      <div class="field">
        <label for="import-file">File CSV</label>
        <input id="import-file" type="file" accept=".csv,text/csv" bind:this={fileInput} />
      </div>
      <div id="import-report" class="import-report">
        {#if report}
          <p class="import-summary">
            {report.rejected.length
              ? `${report.questions.length} soal siap diimpor, ${report.rejected.length} baris ditolak.`
              : `${report.questions.length} soal siap diimpor.`}
          </p>
          {#if report.plan?.missingSubjects?.length}
            <p class="muted">Mapel baru akan dibuat: {report.plan.missingSubjects.join(', ')}.</p>
          {/if}
          {#if report.plan?.missingChapters?.length}
            <p class="muted">{chapterPlanText(report.plan)}</p>
          {/if}
          {#if report.storyCount}
            <p class="muted">{report.storyCount} cerita akan dibuat dari {report.storyQuestionCount} soal.</p>
          {/if}
          {#if report.rejected.length}
            <ul class="reject-list">
              {#each report.rejected.slice(0, 50) as entry}
                <li>Baris {entry.line}: {entry.errors.join(' ')}</li>
              {/each}
            </ul>
            {#if report.rejected.length > 50}
              <p class="muted">…dan {report.rejected.length - 50} baris lain.</p>
            {/if}
          {/if}
        {/if}
      </div>
    </div>
    <footer class="dialog-foot">
      <button type="button" id="import-template" class="ghost push-left" onclick={downloadTemplate}>Unduh template</button>
      <button type="button" id="import-cancel" class="secondary" onclick={closeImport}>Batal</button>
      <button type="button" id="import-preview" class="secondary" onclick={preview}>Periksa file</button>
      {#if pendingImport.length > 0}
        <button type="button" id="import-save" class="primary" disabled={importing} onclick={saveImport}>
          Impor {pendingImport.length} soal
        </button>
      {/if}
    </footer>
  </div>
</dialog>
