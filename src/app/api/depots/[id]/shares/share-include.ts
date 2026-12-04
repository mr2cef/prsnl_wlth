/** Shares are always returned with the user they are shared with. */
export const SHARE_INCLUDE = { user: { select: { id: true, name: true, email: true } } } as const;
