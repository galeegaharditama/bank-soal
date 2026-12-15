/** @typedef {{ id: string, name: string }} SubjectResponse */

/** @returns {SubjectResponse} */
export const toSubjectResponse = (row = {}) => ({ id: row.id, name: row.name ?? '' });
