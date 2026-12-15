/** Turn provider errors into a message a teacher can act on. */
export const translateError = (error) => {
  if (error?.code === '23505') return new Error('Nama itu sudah dipakai.');
  return error;
};
