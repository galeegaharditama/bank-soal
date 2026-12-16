import { createQuestion, validateQuestion } from '../../domain/model/question/Question.js';
import { createStory, validateStory } from '../../domain/model/story/Story.js';

const PG_KEY_ERROR = 'Jawaban pilihan ganda harus huruf A, B, C, atau D.';

export const STORY_STATUS_LABELS = {
  active: 'Aktif',
  draft: 'Draf',
  mixed: 'Sebagian',
  empty: 'Kosong',
};

export function emptyBlock(key) {
  return {
    key,
    id: null,
    type: 'pg',
    prompt: '',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    answer: '',
    explanation: '',
    imagePath: null,
    file: null,
    fileName: '',
    showImage: false,
  };
}

/** Saved story members become ordered editor blocks. */
export function blocksFromQuestions(questions) {
  return [...questions]
    .sort((a, b) => (a.storyPosition ?? 0) - (b.storyPosition ?? 0))
    .map((question, index) => ({
      key: question.id ?? `saved-${index}`,
      id: question.id ?? null,
      type: question.type === 'isian' ? 'isian' : 'pg',
      prompt: question.prompt ?? '',
      optionA: question.optionA ?? '',
      optionB: question.optionB ?? '',
      optionC: question.optionC ?? '',
      optionD: question.optionD ?? '',
      answer: question.answer ?? '',
      explanation: question.explanation ?? '',
      imagePath: question.imagePath ?? null,
      file: null,
      fileName: '',
      showImage: Boolean(question.imagePath),
    }));
}

export function moveBlock(blocks, index, step) {
  const target = index + step;
  if (index < 0 || index >= blocks.length || target < 0 || target >= blocks.length) return blocks;
  const next = [...blocks];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function storyStatus(members) {
  if (!members.length) return 'empty';
  const activeCount = members.filter((question) => question.active).length;
  if (activeCount === members.length) return 'active';
  return activeCount === 0 ? 'draft' : 'mixed';
}

export function blockSummary(block) {
  const label = block.type === 'isian' ? 'Isian' : 'Pilihan ganda';
  const answer = (block.answer ?? '').trim();
  const key = answer ? (block.type === 'isian' ? answer : answer.toUpperCase()) : null;
  if (key) return `${label} · Kunci ${key}`;
  return `${label} · ${block.type === 'isian' ? 'Kunci belum diisi' : 'Kunci belum dipilih'}`;
}

export function questionFor(block, { form, storyId = null, position = null, imagePath } = {}) {
  return createQuestion({
    subjectId: form.subject || null,
    chapterId: form.chapter || null,
    grade: form.grade,
    type: block.type,
    prompt: block.prompt,
    imagePath: imagePath === undefined ? (block.imagePath ?? null) : imagePath,
    optionA: block.optionA,
    optionB: block.optionB,
    optionC: block.optionC,
    optionD: block.optionD,
    answer: block.answer,
    explanation: block.explanation,
    active: form.active,
    storyId,
    storyPosition: position,
  });
}

/**
 * Word "workspace" rules: draft stories may skip empty new blocks, while saved
 * blocks always stay in the list so an empty draft member is never deleted quietly.
 */
export function validateWorkspace({ form, blocks, storyId = null }) {
  const story = createStory({
    subjectId: form.subject || null,
    chapterId: form.chapter || null,
    grade: form.grade,
    body: form.body,
  });
  const errors = validateStory(story).map((message) => ({ blockKey: null, message }));
  const entries = blocks.filter((block) => form.active || block.prompt.trim() || block.id);

  if (!entries.length) {
    errors.push({ blockKey: null, message: 'Isi minimal satu pertanyaan.' });
  }

  let position = 0;
  for (const block of entries) {
    position += 1;
    const draft = questionFor(block, { form, storyId, position });
    for (const message of validateQuestion(draft)) {
      errors.push({
        blockKey: block.key,
        message: message === PG_KEY_ERROR ? 'Tandai satu opsi sebagai kunci jawaban.' : message,
      });
    }
  }

  return { story, entries, errors };
}
