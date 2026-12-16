import { createQuestion, validateQuestion } from '../../domain/model/question/Question.js';
import { nameKey } from '../../domain/model/taxonomy/Taxonomy.js';
import { normalizeHeader, parseCsv } from './CsvParser.js';

/** Header aliases, so an existing sheet works without renaming columns. */
const ALIASES = {
  mapel: ['mapel', 'mata_pelajaran', 'subject'],
  kelas: ['kelas', 'grade'],
  bab: ['bab', 'chapter'],
  cerita: ['cerita', 'teks_cerita', 'story'],
  urutan: ['urutan', 'posisi', 'story_position'],
  tipe: ['tipe', 'type'],
  soal: ['soal', 'pertanyaan', 'prompt'],
  gambar: ['gambar', 'image', 'image_path'],
  opsi_a: ['opsi_a', 'option_a'],
  opsi_b: ['opsi_b', 'option_b'],
  opsi_c: ['opsi_c', 'option_c'],
  opsi_d: ['opsi_d', 'option_d'],
  jawaban: ['jawaban', 'answer'],
  pembahasan: ['pembahasan', 'explanation'],
  aktif: ['aktif', 'active'],
};

/** One header for export and for the downloadable template. */
export const CSV_COLUMNS = [
  'mapel', 'kelas', 'bab', 'cerita', 'urutan', 'tipe', 'soal', 'gambar',
  'opsi_a', 'opsi_b', 'opsi_c', 'opsi_d', 'jawaban', 'pembahasan', 'aktif',
];

const quote = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

/**
 * Questions -> CSV that this same importer reads back unchanged.
 * Semicolon, because Excel in an Indonesian locale expects it (the parser detects both).
 */
export function questionsToCsv(questions) {
  const lines = [CSV_COLUMNS.map(quote).join(';')];

  for (const question of questions) {
    const hasStory = Boolean(question.storyBody);
    lines.push([
      question.subject,
      question.grade ?? '',
      question.chapter ?? '',
      hasStory ? question.storyBody : '',
      hasStory ? (question.storyPosition ?? '') : '',
      question.type,
      question.prompt,
      question.imagePath ?? '',
      question.optionA ?? '',
      question.optionB ?? '',
      question.optionC ?? '',
      question.optionD ?? '',
      question.answer,
      question.explanation ?? '',
      question.active ? 'ya' : 'tidak',
    ].map(quote).join(';'));
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

const findColumn = (headers, key) => {
  for (const alias of ALIASES[key]) {
    const index = headers.indexOf(alias);
    if (index !== -1) return index;
  }
  return -1;
};

const typeOf = (value) => {
  const raw = value.toLowerCase();
  if (!raw || raw === 'pg' || raw === 'pilihan ganda' || raw === 'pilihan_ganda') return 'pg';
  if (raw === 'isian' || raw === 'jawaban singkat' || raw === 'jawaban_singkat') return 'isian';
  return null;
};

const activeOf = (value, hasColumn) => {
  if (!hasColumn || !value) return true;
  return ['ya', 'y', 'true', '1', 'aktif'].includes(value.toLowerCase());
};

/**
 * Turn a CSV export into validated questions.
 * Rows that break the PRD rules are returned separately with their line number,
 * nothing is written by this function.
 */
export function rowsToQuestions(text) {
  const rows = parseCsv(text);
  if (!rows.length) return { questions: [], rejected: [] };

  const headers = rows[0].map(normalizeHeader);
  const missing = ['mapel', 'soal'].filter((key) => findColumn(headers, key) === -1);
  if (missing.length) {
    throw new Error(`Kolom wajib tidak ditemukan: ${missing.join(', ')}.`);
  }

  const columns = Object.fromEntries(
    Object.keys(ALIASES).map((key) => [key, findColumn(headers, key)])
  );
  const hasActiveColumn = columns.aktif !== -1;

  const questions = [];
  const rejected = [];

  rows.slice(1).forEach((cells, index) => {
    const line = index + 2;
    if (cells.every((cell) => cell.trim() === '')) return;

    const value = (key) => (columns[key] === -1 ? '' : (cells[columns[key]] ?? '').trim());

    const type = typeOf(value('tipe'));
    if (!type) {
      rejected.push({ line, errors: [`Tipe tidak dikenal: "${value('tipe')}". Pakai pg atau isian.`] });
      return;
    }

    const storyText = value('cerita');
    const orderText = value('urutan');

    const question = createQuestion({
      subject: value('mapel'),
      grade: value('kelas'),
      chapter: value('bab'),
      storyBody: storyText || null,
      storyPosition: orderText || null,
      type,
      prompt: value('soal'),
      imagePath: value('gambar') || null,
      optionA: value('opsi_a'),
      optionB: value('opsi_b'),
      optionC: value('opsi_c'),
      optionD: value('opsi_d'),
      answer: value('jawaban'),
      explanation: value('pembahasan'),
      active: activeOf(value('aktif'), hasActiveColumn),
    });

    const errors = validateQuestion(question);

    if (storyText || orderText) {
      if (!storyText) errors.push('Cerita wajib diisi jika urutan diisi.');
      if (!orderText) errors.push('Urutan wajib diisi untuk soal cerita.');
      else if (!question.storyPosition) errors.push('Urutan harus bilangan bulat mulai 1.');
      if (!question.subject && !errors.includes('Mapel wajib dipilih.')) {
        errors.push('Mapel wajib dipilih untuk soal cerita.');
      }
      if (!question.grade && !errors.includes('Kelas harus 1 sampai 6.')) {
        errors.push('Kelas harus 1 sampai 6 untuk soal cerita.');
      }
    }

    if (errors.length) rejected.push({ line, errors, prompt: question.prompt });
    else questions.push(question);
  });

  return { questions, rejected };
}

/**
 * Group imported questions that carry a story into one story per
 * mapel + kelas + bab + teks cerita. Members are ordered by `urutan`, then row order.
 * Pure: callers create the stories and hand back `storyId` for each member.
 * @returns {{ subjectId: string|null, chapterId: string|null, grade: number|null, body: string, questions: import('../../domain/model/question/Question.js').Question[] }[]}
 */
export function groupStoryRows(questions) {
  const groups = [];
  const byKey = new Map();

  questions.forEach((question, index) => {
    if (!question.storyBody) return;

    const subjectKey = question.subjectId ? `id:${question.subjectId}` : `name:${nameKey(question.subject)}`;
    const chapterPart = question.chapterId
      ? `id:${question.chapterId}`
      : `name:${nameKey(question.chapter ?? '')}`;
    const key = [subjectKey, question.grade ?? '', chapterPart, nameKey(question.storyBody)].join('|');

    let group = byKey.get(key);
    if (!group) {
      group = {
        subjectId: question.subjectId ?? null,
        chapterId: question.chapterId ?? null,
        grade: question.grade ?? null,
        body: question.storyBody,
        entries: [],
      };
      byKey.set(key, group);
      groups.push(group);
    }
    group.entries.push({ question, index });
  });

  return groups.map(({ entries, ...group }) => ({
    ...group,
    questions: entries
      .sort(
        (a, b) =>
          (a.question.storyPosition ?? 0) - (b.question.storyPosition ?? 0) || a.index - b.index
      )
      .map((entry) => entry.question),
  }));
}
