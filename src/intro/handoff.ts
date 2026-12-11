/**
 * One slide handing an object to the next.
 *
 * The population vector is derived on the vector slide and then used on the
 * population slide, so the formula itself travels between them: the vector
 * slide leaves the box's screen position here, and the population slide
 * starts its own copy there and slides it into place. The two stages share a
 * sceneKey, so nothing fades in between and the move reads as one motion.
 */
export const handoff: { pBox: { x: number; y: number; width: number } | null } = {
  pBox: null,
};
