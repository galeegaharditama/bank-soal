/** Remote response -> domain object. */
export const toSubject = (response) => ({ id: response.id, name: response.name });

export const toChapter = (response) => ({
  id: response.id,
  subjectId: response.subjectId,
  grade: response.grade,
  name: response.name,
});
