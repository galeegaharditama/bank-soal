/** @typedef {{ id: string, email: string }} AuthUserResponse */

/** @returns {AuthUserResponse|null} */
export const toAuthUserResponse = (user) => (user ? { id: user.id, email: user.email ?? '' } : null);
