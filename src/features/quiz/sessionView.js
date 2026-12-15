import { $, TYPE_LABELS } from '../shared/ui.js';
import { isAnswered, isCorrect } from '../../domain/model/question/Answer.js';
import { optionsOf } from '../../domain/model/question/Question.js';

/** One practice session: question card, number strip, progress, navigation. */
export function createSessionView({ imageRepository, onFinish, onExit }) {
  let session = null;

  const confirmLeaving = (event) => {
    event.preventDefault();
    event.returnValue = '';
  };

  function start(questions, filter) {
    session = { questions, answers: Array(questions.length).fill(null), index: 0, filter };
    window.addEventListener('beforeunload', confirmLeaving);
    render();
  }

  function render() {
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

    const imageUrl = imageRepository.urlFor(question.imagePath);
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
    render();
  }

  function exit() {
    if (!session) return;
    if (!confirm('Keluar dari sesi ini? Jawaban yang sudah dipilih akan hilang.')) return;

    window.removeEventListener('beforeunload', confirmLeaving);
    session = null;
    onExit();
  }

  function finish() {
    if (!session) return;

    const unanswered = session.answers.filter((answer) => !isAnswered(answer)).length;
    if (unanswered && !confirm(`Masih ada ${unanswered} soal yang belum dijawab. Selesaikan sekarang?`)) return;

    const items = session.questions.map((question, index) => ({
      question,
      response: session.answers[index] ?? '',
      correct: isCorrect(question, session.answers[index]),
    }));
    const filter = session.filter;

    window.removeEventListener('beforeunload', confirmLeaving);
    session = null;
    onFinish(items, filter);
  }

  $('prev').addEventListener('click', () => goTo(session?.index - 1));
  $('next').addEventListener('click', () => goTo(session?.index + 1));
  $('finish').addEventListener('click', finish);
  $('exit').addEventListener('click', exit);

  return { start };
}
