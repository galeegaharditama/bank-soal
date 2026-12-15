import { $ } from '../shared/ui.js';
import { isAnswered } from '../../domain/model/question/Answer.js';
import { optionText } from '../../domain/model/question/Question.js';
import { groupByType, shuffle } from '../../domain/model/question/Selection.js';

const scoreNote = (score, total) => {
  if (score === total) return 'Semua benar. Mantap!';
  if (score >= total * 0.7) return 'Bagus. Pelajari pembahasan yang salah, lalu ulangi.';
  return 'Belum apa-apa. Baca pembahasannya, lalu ulangi yang salah.';
};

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

/** Score, retry actions and the full review. */
export function createResultView({ imageRepository, onRepeat, onChangeFilter }) {
  let result = null;
  let reviewFilter = 'all';

  function show(next) {
    result = next;
    reviewFilter = 'all';
    render();
  }

  function render() {
    const card = $('result-card');
    card.replaceChildren(renderScore(), renderResultActions(), renderReview());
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
        onRepeat(groupByType(shuffle(wrong.map((item) => item.question))), result.filter)
      );
      actions.append(repeatWrong);
    }

    const repeat = document.createElement('button');
    repeat.type = 'button';
    repeat.className = wrong.length ? 'secondary' : 'primary';
    repeat.textContent = 'Ulangi semua';
    repeat.addEventListener('click', () =>
      onRepeat(groupByType(shuffle(result.items.map((item) => item.question))), result.filter)
    );
    actions.append(repeat);

    const change = document.createElement('button');
    change.type = 'button';
    change.className = 'link';
    change.textContent = 'Ganti pilihan';
    change.addEventListener('click', () => {
      result = null;
      onChangeFilter();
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
        render();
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

    const imageUrl = imageRepository.urlFor(question.imagePath);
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

  return { show };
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
