/**
 * Neutral shape every remote story source returns. Physical column names stay
 * inside the provider folder.
 * @typedef {Object} StoryResponse
 * @property {string|null} id
 * @property {string|null} subjectId
 * @property {string|null} chapterId
 * @property {number|null} grade
 * @property {string} body
 */

/** @returns {StoryResponse} */
export const toStoryResponse = (row = {}) => ({
  id: row.id ?? null,
  subjectId: row.subjectId ?? null,
  chapterId: row.chapterId ?? null,
  grade: row.grade ?? null,
  body: row.body ?? '',
});
