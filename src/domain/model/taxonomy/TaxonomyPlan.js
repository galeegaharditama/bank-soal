import { chapterKey, nameKey, normalizeName } from './Taxonomy.js';

/**
 * Which mapel and bab a batch of questions would create.
 * Read-only and provider-free: the repository uses the same result to preview and to create.
 * @param {import('../question/Question.js').Question[]} questions
 * @param {{ id: string, name: string }[]} subjects
 * @param {{ id: string, subjectId: string, grade: number, name: string }[]} chapters
 */
export function planTaxonomy(questions, subjects, chapters) {
  const subjectByKey = new Map(subjects.map((subject) => [nameKey(subject.name), subject]));
  const missingSubjects = [];
  const missingChapters = [];
  const seenSubjects = new Set();
  const seenChapters = new Set();

  for (const question of questions) {
    const subjectToken = nameKey(question.subject);
    if (!subjectToken) continue;

    const subject = subjectByKey.get(subjectToken);
    const subjectRef = subject ? subject.id : `new:${subjectToken}`;

    if (!subject && !seenSubjects.has(subjectToken)) {
      seenSubjects.add(subjectToken);
      missingSubjects.push(normalizeName(question.subject));
    }

    if (!question.chapter || !question.grade) continue;

    const key = chapterKey(subjectRef, question.grade, question.chapter);
    if (seenChapters.has(key)) continue;

    const exists = chapters.some(
      (chapter) =>
        chapter.subjectId === subjectRef &&
        chapter.grade === question.grade &&
        nameKey(chapter.name) === nameKey(question.chapter)
    );
    if (exists) continue;

    seenChapters.add(key);
    missingChapters.push({
      subjectName: normalizeName(question.subject),
      grade: question.grade,
      name: normalizeName(question.chapter),
    });
  }

  return { missingSubjects, missingChapters };
}
