import { $, fillSelect, setStatus, unique } from '../shared/ui.js';
import { countByType, matchesFilter, selectQuestions, shuffle } from '../../domain/model/question/Selection.js';

/** Start screen: mapel/kelas/bab filters, amount and availability. */
export function createStartView({ onStart }) {
  let pool = [];

  const selectedChapters = () =>
    [...$('filter-chapters').children]
      .filter((button) => button.getAttribute('aria-pressed') === 'true' && button.dataset.chapter)
      .map((button) => button.dataset.chapter);

  const filterValues = () => ({
    subject: $('filter-subject').value,
    grade: $('filter-grade').value,
    chapters: selectedChapters(),
  });

  const matchingQuestions = () => pool.filter((question) => matchesFilter(question, filterValues()));

  const requestedAmount = () => {
    const value = Number($('amount').value);
    return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  };

  function fillFilters() {
    fillSelect($('filter-subject'), unique(pool.map((question) => question.subject).filter(Boolean)), 'Semua mapel');
    fillSelect(
      $('filter-grade'),
      unique(pool.map((question) => question.grade).filter(Boolean)),
      'Semua kelas',
      (grade) => `Kelas ${grade}`
    );
    fillChapters();
  }

  function fillChapters() {
    const filter = filterValues();
    const chapters = unique(
      pool
        .filter((question) => matchesFilter(question, { subject: filter.subject, grade: filter.grade }))
        .map((question) => question.chapter)
        .filter(Boolean)
    );

    const previouslySelected = new Set(filter.chapters);
    const container = $('filter-chapters');
    container.replaceChildren();

    const all = document.createElement('button');
    all.type = 'button';
    all.className = 'chapter';
    all.textContent = 'Semua bab';
    all.setAttribute('aria-pressed', String(previouslySelected.size === 0));
    all.addEventListener('click', () => {
      for (const button of container.children) {
        button.setAttribute('aria-pressed', String(button === all));
      }
      updateAvailability();
    });
    container.append(all);

    for (const chapter of chapters) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'chapter';
      button.dataset.chapter = chapter;
      button.textContent = chapter;
      button.setAttribute('aria-pressed', String(previouslySelected.has(chapter)));
      button.addEventListener('click', () => {
        const selected = button.getAttribute('aria-pressed') === 'true';
        button.setAttribute('aria-pressed', String(!selected));
        const anyPicked = [...container.children].some(
          (other) => other !== all && other.getAttribute('aria-pressed') === 'true'
        );
        all.setAttribute('aria-pressed', String(!anyPicked));
        updateAvailability();
      });
      container.append(button);
    }

    $('chapter-hint').hidden = chapters.length < 2;
  }

  function updateAvailability() {
    const matching = matchingQuestions();
    const requested = requestedAmount();

    if (!matching.length) {
      $('availability').textContent = 'Belum ada soal untuk pilihan ini';
      $('start').disabled = true;
      return;
    }

    const { total, pg, isian } = countByType(matching);
    const stock = `${total} soal tersedia · ${pg} pilihan ganda · ${isian} isian`;

    $('availability').textContent =
      requested < 1
        ? `${stock}. Isi jumlah soal minimal 1.`
        : `${stock}, ${Math.min(requested, total)} akan dipakai`;
    $('start').disabled = requested < 1;
  }

  function syncAmountPresets() {
    const requested = requestedAmount();

    for (const button of $('amount-presets').children) {
      if (!button.dataset.amount) continue;
      button.setAttribute('aria-pressed', String(Number(button.dataset.amount) === requested));
    }

    const custom = ![5, 10, 20].includes(requested);
    $('amount-other').setAttribute('aria-pressed', String(custom));
    $('amount-row').classList.toggle('custom', custom);
    updateAvailability();
  }

  function start() {
    const filter = filterValues();
    const candidates = matchingQuestions();
    const requested = requestedAmount();

    if (!candidates.length) {
      setStatus('Belum ada soal untuk pilihan itu. Coba ganti bab atau kelas.', 'error');
      return;
    }

    if (requested < 1) {
      setStatus('Isi jumlah soal minimal 1.', 'error');
      return;
    }

    setStatus('');
    onStart(selectQuestions(shuffle(candidates), requested), filter);
  }

  $('filter-subject').addEventListener('change', () => {
    fillChapters();
    updateAvailability();
  });
  $('filter-grade').addEventListener('change', () => {
    fillChapters();
    updateAvailability();
  });

  $('amount').addEventListener('input', syncAmountPresets);
  $('amount-presets').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-amount]');
    if (!button) return;

    $('amount').value = button.dataset.amount;
    syncAmountPresets();
  });

  $('amount-other').addEventListener('click', () => {
    $('amount').value = '';
    $('amount').focus();
    syncAmountPresets();
  });

  $('start').addEventListener('click', start);

  return {
    setPool(next) {
      pool = next;
    },
    render() {
      fillFilters();
      syncAmountPresets();
    },
  };
}
