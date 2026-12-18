import { startTransition, useActionState } from "react";

import { errorMessage } from "@/lib/api-client";

/** What an action may return: server actions report failures as `{ error }`, other results are ignored. */
type Outcome = { error: string } | object | void;

/**
 * Runs a change from a button, one at a time. `error` is the last failure, hidden while the
 * next attempt runs; `done` stays true after a success (for example while navigating away).
 * State set inside `action` only shows once it has finished, like in every async action.
 */
export function useAction<P = void>(action: (payload: P) => Promise<Outcome>, fallback: string) {
  const [state, dispatch, pending] = useActionState<{ error?: string; done?: boolean }, P>(
    async (_prev, payload) => {
      try {
        const outcome = await action(payload);
        if (outcome && "error" in outcome && typeof outcome.error === "string") {
          return { error: outcome.error };
        }
        return { done: true };
      } catch (err) {
        return { error: errorMessage(err, fallback) };
      }
    },
    {},
  );
  return {
    run: (payload: P) => startTransition(() => dispatch(payload)),
    pending,
    error: pending ? undefined : state.error,
    done: !pending && state.done === true,
  };
}
