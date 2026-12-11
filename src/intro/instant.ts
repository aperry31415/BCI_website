import { createContext, useContext } from "react";
import type { Transition } from "framer-motion";

/** True while the viewer is stepping *backwards* through the deck. */
export const InstantContext = createContext(false);

/**
 * Scenes build their intro timings through this. Going back is a hard cut onto
 * a slide the viewer has already watched, so nothing should replay: every
 * delay and duration collapses to zero and the slide arrives finished.
 */
export function useTiming() {
  const instant = useContext(InstantContext);
  return {
    instant,
    /** a plain fade / slide in */
    T: (delay: number, duration = 1.1, ease: Transition["ease"] = "easeOut"): Transition =>
      instant ? { duration: 0 } : { delay, duration, ease },
    /** a stroke drawing itself on */
    D: (delay: number, duration = 1.1): Transition =>
      instant
        ? { duration: 0 }
        : {
            pathLength: { delay, duration, ease: "easeInOut" },
            opacity: { delay, duration: 0.35 },
          },
  };
}
