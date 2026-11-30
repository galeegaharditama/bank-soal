/**
 * Question entity: one exam item, matching the PRD columns.
 * @typedef {Object} Question
 * @property {string|null} id
 * @property {string|null} subjectId     mapel (foreign key)
 * @property {string|null} chapterId     bab (foreign key, optional)
 * @property {string} subject        mapel name, for display
 * @property {number|null} grade     kelas, 1-6
 * @property {string|null} chapter   bab name, for display
 * @property {'pg'|'isian'} type     tipe
 * @property {string} prompt         soal
 * @property {string|null} imagePath gambar (object path inside the bucket, not a URL)
 * @property {string|null} optionA
 * @property {string|null} optionB
 * @property {string|null} optionC
 * @property {string|null} optionD
 * @property {string} answer         jawaban: letter A-D for pg, text otherwise ('|' separates accepted answers)
 * @property {string|null} explanation pembahasan
 * @property {boolean} active        aktif
 */

export const GRADES = [1, 2, 3, 4, 5, 6];
export const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

const text = (value) => (typeof value === 'string' ? value.trim() : '');
const optionalText = (value) => text(value) || null;

/** Lowercased, no edge punctuation, single spaces (PRD 4.1). */
const normalize = (value) =>
  text(value)
    .normalize('NFC')
    .replace(/[\u2018\u2019`\u00b4]/g, "'")
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/[.,!?;:'"()[\]{}]+$/g, '')
    .replace(/^[.,!?;:'"()[\]{}]+/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const NUMBER_UNITS = {
  nol: 0,
  kosong: 0,
  satu: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  sembilan: 9,
};

/** 0-999 from Indonesian number words, or null when the words are not a number. */
function wordsBelow1000(tokens) {
  let value = 0;
  let i = 0;

  if (tokens[i] === 'seratus') {
    value = 100;
    i += 1;
  } else if (tokens[i] in NUMBER_UNITS && tokens[i + 1] === 'ratus') {
    value = NUMBER_UNITS[tokens[i]] * 100;
    i += 2;
  }

  if (i < tokens.length) {
    if (tokens[i] === 'sepuluh') {
      value += 10;
      i += 1;
    } else if (tokens[i] === 'sebelas') {
      value += 11;
      i += 1;
    } else if (tokens[i] in NUMBER_UNITS) {
      const unit = NUMBER_UNITS[tokens[i]];
      if (tokens[i + 1] === 'puluh') {
        value += unit * 10;
        i += 2;
      } else if (tokens[i + 1] === 'belas') {
        value += unit + 10;
        i += 2;
      } else {
        value += unit;
        i += 1;
      }
    }
  }

  if (i < tokens.length && tokens[i] in NUMBER_UNITS) {
    value += NUMBER_UNITS[tokens[i]];
    i += 1;
  }

  return i === tokens.length && tokens.length > 0 ? value : null;
}

/** Whole Indonesian number word ("dua belas", "seribu"), or null. */
function wordsToNumber(value) {
  // "duabelas" is written run-together often; "se..." words already carry their prefix.
  const spaced = value.replace(/(?<!se)(puluh|belas|ratus|ribu|juta)/g, ' $1 ');
  const tokens = spaced.split(/[\s-]+/).filter(Boolean);
  if (!tokens.length) return null;

  let total = 0;
  let i = 0;

  while (i < tokens.length) {
    if (tokens[i] === 'sejuta') {
      total += 1000000;
      i += 1;
      continue;
    }
    if (tokens[i] === 'seribu') {
      total += 1000;
      i += 1;
      continue;
    }

    const group = [];
    while (i < tokens.length && tokens[i] !== 'juta' && tokens[i] !== 'ribu') {
      group.push(tokens[i]);
      i += 1;
    }

    const value = wordsBelow1000(group);
    if (value === null) return null;

    if (tokens[i] === 'juta') {
      total += value * 1000000;
    } else if (tokens[i] === 'ribu') {
      total += value * 1000;
    } else {
      total += value;
    }
    i += 1;
  }

  return total;
}

/** Digits with Indonesian separators ("1.000", "12,5"), or null. */
function digitsToNumber(value) {
  const raw = value.replace(/\s/g, '');
  if (!/^[+-]?\d[\d.,]*$/.test(raw)) return null;

  let cleaned = raw;
  if (raw.includes('.') && raw.includes(',')) {
    cleaned = raw.replace(/\./g, '').replace(',', '.');
  } else if (raw.includes(',')) {
    cleaned = raw.replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(raw)) {
    cleaned = raw.replace(/\./g, '');
  }

  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
}

/** One comparable form per answer: numbers by value, everything else by text. */
const answerKey = (value) => {
  const normalized = normalize(value);
  if (!normalized) return '';
  const number = digitsToNumber(normalized) ?? wordsToNumber(normalized);
  return number === null ? `t:${normalized}` : `n:${number}`;
};

const gradeOf = (value) => {
  const grade = Number(value);
  return GRADES.includes(grade) ? grade : null;
};

export function createQuestion(input = {}) {
  return {
    id: input.id ?? null,
    subjectId: input.subjectId ?? null,
    chapterId: input.chapterId ?? null,
    subject: text(input.subject),
    grade: gradeOf(input.grade),
    chapter: optionalText(input.chapter),
    type: input.type === 'isian' ? 'isian' : 'pg',
    prompt: text(input.prompt),
    imagePath: input.imagePath ?? null,
    optionA: optionalText(input.optionA),
    optionB: optionalText(input.optionB),
    optionC: optionalText(input.optionC),
    optionD: optionalText(input.optionD),
    answer: text(input.answer),
    explanation: optionalText(input.explanation),
    active: Boolean(input.active),
  };
}

export function optionText(question, letter) {
  return question[`option${letter.toUpperCase()}`] ?? null;
}

/** Filled options only, in A-D order. */
export function optionsOf(question) {
  return OPTION_LETTERS.map((letter) => ({ letter, text: optionText(question, letter) })).filter(
    (option) => option.text
  );
}

/**
 * PRD rules. A draft (active = false) is allowed to be incomplete,
 * so the editor can save half-written rows and review them before publishing.
 */
export function validateQuestion(question) {
  if (!question.active) return [];

  const errors = [];
  // The editor stores the id; imported rows arrive with the name only.
  if (!question.subjectId && !question.subject) errors.push('Mapel wajib dipilih.');
  if (!question.grade) errors.push('Kelas harus 1 sampai 6.');
  if (!question.prompt) errors.push('Soal wajib diisi.');
  if (!question.explanation) errors.push('Pembahasan wajib diisi.');

  if (question.type === 'pg') {
    if (optionsOf(question).length < 2) errors.push('Pilihan ganda butuh minimal 2 opsi.');

    const answer = question.answer.toUpperCase();
    if (!OPTION_LETTERS.includes(answer)) {
      errors.push('Jawaban pilihan ganda harus huruf A, B, C, atau D.');
    } else if (!optionText(question, answer)) {
      errors.push(`Opsi ${answer} belum diisi.`);
    }
  } else if (!question.answer) {
    errors.push('Kunci jawaban isian wajib diisi.');
  }

  return errors;
}

/**
 * Empty is always wrong. Isian answers compare by canonical form, so case, edge
 * punctuation and number spelling (12 vs "dua belas") do not matter (PRD 4.1).
 */
export function isCorrect(question, response) {
  const given = normalize(response);
  if (!given) return false;
  if (question.type === 'pg') return given === question.answer.toLowerCase();

  const key = answerKey(given);
  return question.answer.split('|').some((option) => answerKey(option) === key);
}

export function isAnswered(value) {
  return normalize(value) !== '';
}
