/**
 * Answer matching (PRD 4.1): case, edge punctuation and Indonesian number
 * spelling ("12" vs "dua belas") do not matter.
 */

const trimmed = (value) => (typeof value === 'string' ? value.trim() : '');

/** Lowercased, no edge punctuation, single spaces. */
const normalize = (value) =>
  trimmed(value)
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
