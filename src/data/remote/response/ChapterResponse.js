/** @typedef {{ id: string, subjectId: string, grade: number, name: string }} ChapterResponse */

/** @returns {ChapterResponse} */
export const toChapterResponse = (row = {}) => ({
  id: row.id,
  subjectId: row.subjectId,
  grade: row.grade,
  name: row.name ?? '',
});
