<script>
  import { shortDate } from '../shared/ui.js';

  let { entries = [] } = $props();

  function historyLine(entry) {
    // `chapter` is the pre-chapters field kept for history saved before the update.
    const chapterLabel = entry.chapters?.length ? entry.chapters.join(', ') : entry.chapter;
    const label = [entry.subject || 'Semua mapel', entry.grade ? `Kelas ${entry.grade}` : null, chapterLabel]
      .filter(Boolean)
      .join(' · ');
    return `${label} · ${entry.score}/${entry.total} · ${shortDate(entry.at)}`;
  }
</script>

<div class="card" id="history-section" hidden={!entries.length}>
  <h2>Latihan terakhir</h2>
  <ul id="history-list" class="history">
    {#each entries as entry, index (index)}
      <li>{historyLine(entry)}</li>
    {/each}
  </ul>
</div>
