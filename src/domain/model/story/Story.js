/**
 * Story entity: one reading passage shared by a numbered group of questions.
 * @typedef {Object} Story
 * @property {string|null} id
 * @property {string|null} subjectId mapel (foreign key)
 * @property {string|null} chapterId bab (foreign key, optional)
 * @property {number|null} grade     kelas, 1-6
 * @property {string} body           isi cerita
 */

const GRADES = [1, 2, 3, 4, 5, 6];

const text = (value) => (typeof value === 'string' ? value.trim() : '');

const gradeOf = (value) => {
  const grade = Number(value);
  return GRADES.includes(grade) ? grade : null;
};

export function createStory(input = {}) {
  return {
    id: input.id ?? null,
    subjectId: input.subjectId ?? null,
    chapterId: input.chapterId ?? null,
    grade: gradeOf(input.grade),
    body: text(input.body),
  };
}

/** A story always needs a mapel, a kelas, and a reading text; bab stays optional. */
export function validateStory(story) {
  const errors = [];
  if (!story.subjectId) errors.push('Mapel wajib dipilih.');
  if (!story.grade) errors.push('Kelas harus 1 sampai 6.');
  if (!story.body) errors.push('Teks cerita wajib diisi.');
  return errors;
}
