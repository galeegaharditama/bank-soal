import { $, shortDate } from '../shared/ui.js';

/** Last sessions on this device. */
export function createHistoryView({ historyRepository }) {
  function render() {
    const saved = historyRepository.load().slice(0, 5);
    $('history-section').hidden = !saved.length;

    const list = $('history-list');
    list.replaceChildren();

    for (const entry of saved) {
      const item = document.createElement('li');
      // `chapter` is the pre-chapters field kept for history saved before the update.
      const chapterLabel = entry.chapters?.length ? entry.chapters.join(', ') : entry.chapter;
      const label = [entry.subject || 'Semua mapel', entry.grade ? `Kelas ${entry.grade}` : null, chapterLabel]
        .filter(Boolean)
        .join(' · ');
      item.textContent = `${label} · ${entry.score}/${entry.total} · ${shortDate(entry.at)}`;
      list.append(item);
    }
  }

  return { render };
}
