/**
 * How many of the requested questions are multiple choice. Keep it here so it is easy to change.
 */
export const PG_SHARE = 0.75;

const countOf = (questions, type) => questions.filter((question) => question.type === type).length;

/** Does a question pass the editor/quiz filter? Empty values mean "no filter". */
export function matchesFilter(question, { subject = '', grade = '', chapters = [], query = '' } = {}) {
  if (subject && question.subject !== subject) return false;
  if (grade && String(question.grade) !== String(grade)) return false;
  if (chapters.length && !chapters.includes(question.chapter)) return false;
  if (!query) return true;

  return [question.prompt, question.storyBody, question.chapter, question.subject]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .includes(query.toLowerCase());
}

/** Fisher-Yates, returns a new array. */
export function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const byStoryPosition = (a, b) => (a.storyPosition ?? 0) - (b.storyPosition ?? 0);

/**
 * Split a pool into story blocks (members ordered by position, blocks in first-appearance
 * order) plus standalone questions in their original order.
 */
function splitUnits(pool) {
  const stories = [];
  const byId = new Map();
  const singles = [];

  for (const question of pool) {
    if (!question.storyId) {
      singles.push(question);
      continue;
    }

    let group = byId.get(question.storyId);
    if (!group) {
      group = [];
      byId.set(question.storyId, group);
      stories.push(group);
    }
    group.push(question);
  }

  for (const group of stories) group.sort(byStoryPosition);
  return { stories, singles };
}

/**
 * Pick one session out of the candidates.
 * Story blocks stay whole and ordered: a block joins when it fits in the remaining count, or
 * when the session is still empty. Standalone questions fill the rest with multiple choice
 * first, taking PG_SHARE of what remains. The result is stories, then PG, then isian.
 * @param {import('./Question.js').Question[]} pool already shuffled by the caller
 * @param {number} amount how many questions were asked for
 * @param {number} [pgShare]
 * @returns {import('./Question.js').Question[]}
 */
export function selectQuestions(pool, amount, pgShare = PG_SHARE) {
  const requested = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
  if (!requested) return [];

  const { stories, singles } = splitUnits(pool);
  const pickedStories = [];
  let count = 0;

  for (const group of stories) {
    if (count === 0 || count + group.length <= requested) {
      pickedStories.push(...group);
      count += group.length;
    }
  }

  const remaining = requested - count;
  if (remaining <= 0) return pickedStories;

  const pg = singles.filter((question) => question.type === 'pg');
  const isian = singles.filter((question) => question.type === 'isian');

  const pgTarget = Math.min(pg.length, Math.round(remaining * pgShare));
  const isianTarget = Math.min(isian.length, remaining - pgTarget);

  const shortfall = remaining - pgTarget - isianTarget;
  const pgExtra = Math.min(shortfall, pg.length - pgTarget);
  const isianExtra = Math.min(shortfall - pgExtra, isian.length - isianTarget);

  return [
    ...pickedStories,
    ...pg.slice(0, pgTarget + pgExtra),
    ...isian.slice(0, isianTarget + isianExtra),
  ];
}

/**
 * Same grouping without picking: used by "repeat the wrong ones" and "repeat all", which keep
 * exactly that set. Story blocks come first with members in order, then standalone PG, then isian.
 */
export function arrangeForSession(questions) {
  const { stories, singles } = splitUnits(questions);
  return [
    ...stories.flat(),
    ...singles.filter((question) => question.type === 'pg'),
    ...singles.filter((question) => question.type === 'isian'),
  ];
}

/** Counts shown on the start screen. */
export function countByType(questions) {
  return { total: questions.length, pg: countOf(questions, 'pg'), isian: countOf(questions, 'isian') };
}
