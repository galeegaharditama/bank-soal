import { isCorrect, isAnswered, optionText, optionsOf } from '../domain/Question.js';
import { selectQuestions, groupByType, countByType } from '../domain/selection.js';
import { SupabaseQuestionRepository } from '../data/SupabaseQuestionRepository.js';
import { publicImageUrl } from '../data/imageStorage.js';
import { loadHistory, saveSession } from '../data/sessionHistory.js';
import { fillSelect, unique, shortDate, longDate } from './dom.js';
import { SUPABASE_URL } from '../config.js';

const repository = new SupabaseQuestionRepository();
const $ = (id) => document.getElementById(id);

let pool = [];      // active questions loaded once
let session = null; // { questions, answers, index, filter }
let result = null;  // { items, score, filter }
let reviewFilter = 'all';

const TYPE_LABELS = { pg: 'Pilihan ganda', isian: 'Isian' };

const shuffle = (items) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const filterValues = () => ({
  subject: $('filter-subject').value,
  grade: $('filter-grade').value,
  chapters: selectedChapters(),
});

const selectedChapters = () =>
  [...$('filter-chapters').children]
    .filter((button) => button.getAttribute('aria-pressed') === 'true' && button.dataset.chapter)
    .map((button) => button.dataset.chapter);

const matches = (question, { subject, grade, chapters = [] }) =>
  (!subject || question.subject === subject) &&
  (!grade || String(question.grade) === grade) &&
  (!chapters.length || chapters.includes(question.chapter));

const matchingQuestions = () => pool.filter((question) => matches(question, filterValues()));

function setStatus(message, tone = 'info', retry = null) {
  const status = $('status');
  status.replaceChildren();
  status.textContent = message;
  status.dataset.tone = tone;
  status.hidden = !message;
  if (!retry) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'secondary';
  button.textContent = 'Coba lagi';
  button.addEventListener('click', retry);
  status.append(button);
}

function showView(name) {
  for (const view of ['start', 'session', 'result']) {
    $(`${view}-view`).hidden = view !== name;
  }
  window.scrollTo(0, 0);
}

/* ---------- start: filters ---------- */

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
      .filter((question) => matches(question, { subject: filter.subject, grade: filter.grade, chapters: [] }))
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

const requestedAmount = () => {
  const value = Number($('amount').value);
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
};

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

/* ---------- session ---------- */

function startSession(questions, filter) {
  session = { questions, answers: Array(questions.length).fill(null), index: 0, filter };
  window.addEventListener('beforeunload', confirmLeaving);
  showView('session');
  renderSession();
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
  startSession(selectQuestions(shuffle(candidates), requested), filter);
}

const confirmLeaving = (event) => {
  event.preventDefault();
  event.returnValue = '';
};

function renderSession() {
  $('session-progress').textContent = `Soal ${session.index + 1} dari ${session.questions.length}`;
  renderStrip();
  renderQuestion();
  renderProgress();
  $('prev').disabled = session.index === 0;
  $('next').disabled = session.index === session.questions.length - 1;
}

function renderStrip() {
  const strip = $('number-strip');
  strip.replaceChildren();

  session.questions.forEach((_, index) => {
    const answered = isAnswered(session.answers[index]);
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = String(index + 1);
    button.className = answered ? 'answered' : '';
    button.setAttribute('aria-label', `Soal ${index + 1}, ${answered ? 'sudah' : 'belum'} dijawab`);

    if (index === session.index) {
      button.classList.add('current');
      button.setAttribute('aria-current', 'step');
    }

    button.addEventListener('click', () => goTo(index));
    strip.append(button);
  });
}

function renderProgress() {
  const total = session.questions.length;
  const answered = session.answers.filter(isAnswered).length;
  const remaining = total - answered;

  $('progress-fill').style.width = `${(answered / total) * 100}%`;
  $('finish').textContent = remaining ? `Selesai · ${remaining} belum` : 'Selesai';
}

function renderQuestion() {
  const question = session.questions[session.index];
  const card = $('question-card');
  card.replaceChildren();

  const meta = document.createElement('p');
  meta.className = 'meta';
  meta.textContent = [
    question.subject,
    `Kelas ${question.grade}`,
    question.chapter,
    TYPE_LABELS[question.type],
  ]
    .filter(Boolean)
    .join(' · ');
  card.append(meta);

  const prompt = document.createElement('p');
  prompt.className = 'prompt';
  prompt.textContent = question.prompt;
  card.append(prompt);

  const imageUrl = publicImageUrl(question.imagePath);
  if (imageUrl) {
    const image = document.createElement('img');
    image.className = 'question-image';
    image.alt = '';
    image.src = imageUrl;
    // PRD 5.1: a broken image hides itself, the question text stays.
    image.addEventListener('error', () => image.remove());
    card.append(image);
  }

  card.append(question.type === 'pg' ? renderOptions(question) : renderAnswerField());
}

function renderOptions(question) {
  const wrapper = document.createElement('div');
  wrapper.className = 'options';
  wrapper.setAttribute('role', 'radiogroup');
  wrapper.setAttribute('aria-label', 'Pilihan jawaban');
  const selected = session.answers[session.index];

  for (const { letter, text } of optionsOf(question)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = selected === letter ? 'option selected' : 'option';
    button.dataset.letter = letter;
    button.setAttribute('role', 'radio');
    button.setAttribute('aria-checked', String(selected === letter));

    const badge = document.createElement('span');
    badge.className = 'letter';
    badge.textContent = letter;

    const label = document.createElement('span');
    label.textContent = text;

    button.append(badge, label);
    button.addEventListener('click', () => selectOption(wrapper, letter));

    wrapper.append(button);
  }

  wrapper.addEventListener('keydown', (event) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!step) return;

    const buttons = [...wrapper.children];
    const current = buttons.indexOf(document.activeElement);
    if (current < 0) return;

    event.preventDefault();
    const next = buttons[(current + step + buttons.length) % buttons.length];
    next.focus();
    selectOption(wrapper, next.dataset.letter);
  });

  return wrapper;
}

function selectOption(wrapper, letter) {
  session.answers[session.index] = letter;

  for (const option of wrapper.children) {
    const active = option.dataset.letter === letter;
    option.classList.toggle('selected', active);
    option.setAttribute('aria-checked', String(active));
  }

  renderStrip();
  renderProgress();
}

function renderAnswerField() {
  const label = document.createElement('label');
  label.className = 'answer-field';
  label.textContent = 'Jawabanmu';

  const input = document.createElement('input');
  input.type = 'text';
  input.autocomplete = 'off';
  input.placeholder = 'Tulis jawaban...';
  input.value = session.answers[session.index] ?? '';
  input.addEventListener('input', (event) => {
    session.answers[session.index] = event.target.value;
    renderStrip();
    renderProgress();
  });

  label.append(input);
  return label;
}

function goTo(index) {
  if (!session || index < 0 || index >= session.questions.length) return;
  session.index = index;
  renderSession();
}

function exitSession() {
  if (!confirm('Keluar dari sesi ini? Jawaban yang sudah dipilih akan hilang.')) return;

  window.removeEventListener('beforeunload', confirmLeaving);
  session = null;
  showView('start');
  renderHistory();
}

function finish() {
  const unanswered = session.answers.filter((answer) => !isAnswered(answer)).length;
  if (unanswered && !confirm(`Masih ada ${unanswered} soal yang belum dijawab. Selesaikan sekarang?`)) return;

  const items = session.questions.map((question, index) => ({
    question,
    response: session.answers[index] ?? '',
    correct: isCorrect(question, session.answers[index]),
  }));
  const score = items.filter((item) => item.correct).length;

  result = { items, score, filter: session.filter };
  reviewFilter = 'all';

  saveSession({
    at: new Date().toISOString(),
    subject: session.filter.subject,
    grade: session.filter.grade,
    chapters: session.filter.chapters,
    score,
    total: items.length,
    wrongIds: items.filter((item) => !item.correct).map((item) => item.question.id),
  });

  window.removeEventListener('beforeunload', confirmLeaving);
  session = null;
  renderResult();
  showView('result');
}

/* ---------- result ---------- */

function renderResult() {
  const card = $('result-card');
  card.replaceChildren();

  card.append(renderScore(), renderResultActions(), renderReview());
}

function renderScore() {
  const block = document.createElement('div');
  block.className = 'score-block';

  const score = document.createElement('p');
  score.className = 'score';
  score.append(String(result.score));

  const total = document.createElement('span');
  total.textContent = `dari ${result.items.length} soal`;
  score.append(total);

  const note = document.createElement('p');
  note.className = 'muted';
  note.textContent = scoreNote(result.score, result.items.length);

  block.append(score, note);
  return block;
}

function renderResultActions() {
  const actions = document.createElement('div');
  actions.className = 'row result-actions';

  const wrong = result.items.filter((item) => !item.correct);

  if (wrong.length) {
    const repeatWrong = document.createElement('button');
    repeatWrong.type = 'button';
    repeatWrong.className = 'primary';
    repeatWrong.textContent = 'Ulangi yang salah';
    repeatWrong.addEventListener('click', () =>
      startSession(groupByType(shuffle(wrong.map((item) => item.question))), result.filter)
    );
    actions.append(repeatWrong);
  }

  const repeat = document.createElement('button');
  repeat.type = 'button';
  repeat.className = wrong.length ? 'secondary' : 'primary';
  repeat.textContent = 'Ulangi semua';
  repeat.addEventListener('click', () =>
    startSession(groupByType(shuffle(result.items.map((item) => item.question))), result.filter)
  );
  actions.append(repeat);

  const change = document.createElement('button');
  change.type = 'button';
  change.className = 'link';
  change.textContent = 'Ganti pilihan';
  change.addEventListener('click', () => {
    session = null;
    result = null;
    showView('start');
    renderHistory();
  });
  actions.append(change);

  return actions;
}

function renderReview() {
  const wrapper = document.createElement('div');

  const head = document.createElement('div');
  head.className = 'review-head-row';

  const heading = document.createElement('h2');
  heading.textContent = 'Pembahasan';

  const filters = document.createElement('div');
  filters.className = 'review-filter';

  const counts = {
    all: result.items.length,
    wrong: result.items.filter((item) => !item.correct).length,
  };

  for (const [key, label] of [
    ['all', `Semua (${counts.all})`],
    ['wrong', `Salah (${counts.wrong})`],
  ]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip';
    button.textContent = label;
    button.setAttribute('aria-pressed', String(reviewFilter === key));
    button.addEventListener('click', () => {
      reviewFilter = key;
      renderResult();
      $('result-card').querySelector('.chip[aria-pressed="true"]')?.focus();
    });
    filters.append(button);
  }

  head.append(heading, filters);
  wrapper.append(head);

  const list = document.createElement('ol');
  list.className = 'review';

  result.items.forEach((item, index) => {
    if (reviewFilter === 'wrong' && item.correct) return;
    list.append(renderReviewItem(item, index));
  });

  wrapper.append(list);
  return wrapper;
}

function renderReviewItem({ question, response, correct }, index) {
  const item = document.createElement('li');
  item.className = 'review-item';

  const head = document.createElement('p');
  head.className = 'review-head';

  const answered = isAnswered(response);
  const badge = document.createElement('span');
  badge.className = `badge ${!answered ? 'empty' : correct ? 'correct' : 'wrong'}`;
  badge.textContent = !answered ? 'Tidak dijawab' : correct ? 'Benar' : 'Salah';

  const number = document.createElement('span');
  number.className = 'muted';
  number.textContent = `Soal ${index + 1}`;

  head.append(badge, number);
  item.append(head);

  const prompt = document.createElement('p');
  prompt.className = 'review-prompt';
  prompt.textContent = question.prompt;
  item.append(prompt);

  const imageUrl = publicImageUrl(question.imagePath);
  if (imageUrl) {
    const image = document.createElement('img');
    image.className = 'review-image';
    image.alt = '';
    image.src = imageUrl;
    image.addEventListener('error', () => image.remove());
    item.append(image);
  }

  item.append(reviewLine('Jawabanmu', answerText(question, response)));
  item.append(reviewLine('Kunci', keyText(question)));

  if (question.explanation) {
    const explanation = document.createElement('p');
    explanation.className = 'review-explanation';
    explanation.textContent = question.explanation;
    item.append(explanation);
  }

  return item;
}

function reviewLine(label, value) {
  const line = document.createElement('p');
  line.className = 'review-line';

  const name = document.createElement('span');
  name.className = 'review-label';
  name.textContent = label;

  const strong = document.createElement('strong');
  strong.textContent = value;

  line.append(name, strong);
  return line;
}

const answerText = (question, response) => {
  if (!isAnswered(response)) return '—';
  if (question.type === 'pg') {
    const letter = String(response).toUpperCase();
    const option = optionText(question, letter);
    return option ? `${letter}. ${option}` : letter;
  }
  return String(response);
};

const keyText = (question) => {
  if (question.type === 'pg') {
    const letter = question.answer.toUpperCase();
    const option = optionText(question, letter);
    return option ? `${letter}. ${option}` : letter;
  }
  return question.answer.split('|')[0];
};

const scoreNote = (score, total) => {
  if (score === total) return 'Semua benar. Mantap!';
  if (score >= total * 0.7) return 'Bagus. Pelajari pembahasan yang salah, lalu ulangi.';
  return 'Belum apa-apa. Baca pembahasannya, lalu ulangi yang salah.';
};

/* ---------- history ---------- */

function renderHistory() {
  const saved = loadHistory().slice(0, 5);
  $('history-section').hidden = !saved.length;

  const list = $('history-list');
  list.replaceChildren();

  for (const entry of saved) {
    const item = document.createElement('li');
    const chapterLabel = entry.chapters?.length ? entry.chapters.join(', ') : entry.chapter;
    const label = [entry.subject || 'Semua mapel', entry.grade ? `Kelas ${entry.grade}` : null, chapterLabel]
      .filter(Boolean)
      .join(' · ');
    item.textContent = `${label} · ${entry.score}/${entry.total} · ${shortDate(entry.at)}`;
    list.append(item);
  }
}

/* ---------- wiring ---------- */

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
$('prev').addEventListener('click', () => goTo(session.index - 1));
$('next').addEventListener('click', () => goTo(session.index + 1));
$('finish').addEventListener('click', finish);
$('exit').addEventListener('click', exitSession);

async function boot() {
  if (SUPABASE_URL.includes('YOUR-PROJECT')) {
    $('loading').hidden = true;
    setStatus('Isi SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY di src/config.js dulu.', 'error');
    return;
  }

  try {
    pool = await repository.list({ activeOnly: true });
    const updatedAt = await repository.latestUpdate().catch(() => null);
    $('data-version').textContent = updatedAt ? `Data per ${longDate(updatedAt)}` : '';

    fillFilters();
    syncAmountPresets();
    renderHistory();
    $('loading').hidden = true;
    showView('start');
  } catch (error) {
    $('loading').hidden = true;
    setStatus(error.message, 'error', boot);
  }
}

boot();
