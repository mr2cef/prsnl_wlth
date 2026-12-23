/**
 * Sessions whose user has just entered the password again. Whoever only got hold of a
 * session cannot download, replace or redirect the whole database with it.
 */
const CONFIRMED_MS = 10 * 60 * 1000;

// Every route is a bundle of its own, so a variable of this module would exist several times
const store = globalThis as unknown as { depotConfirmedSessions?: Map<string, number> };
const confirmedUntil = (store.depotConfirmedSessions ??= new Map());

export function confirmSession(sessionId: string, now = Date.now()): void {
  for (const [id, until] of confirmedUntil) if (until <= now) confirmedUntil.delete(id);
  confirmedUntil.set(sessionId, now + CONFIRMED_MS);
}

export const isSessionConfirmed = (sessionId: string, now = Date.now()): boolean =>
  (confirmedUntil.get(sessionId) ?? 0) > now;
