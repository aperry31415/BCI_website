/**
 * Some slides are built in pieces rather than all at once. A slide registers a
 * handler here; the forward key asks it first, and only moves on to the next
 * slide once the slide says it has nothing left to reveal.
 */
type Handler = () => boolean;

let handler: Handler | null = null;

export const stepGate = {
  /** returns the un-register, for the effect's cleanup */
  register(h: Handler) {
    handler = h;
    return () => {
      if (handler === h) handler = null;
    };
  },
  /** true if the current slide consumed the press */
  advance(): boolean {
    return handler ? handler() : false;
  },
};
