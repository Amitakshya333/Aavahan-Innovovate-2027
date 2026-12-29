/** Site-wide motion switches, read once at load. */
const params = new URLSearchParams(location.search);

/** True for ?motion=off or the reduced-motion preference: animations should rest. */
export const calm = params.get('motion') === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Small or touch screens: lighter effects (same test as stage/index.js). */
export const phone = matchMedia('(max-width: 767px), (pointer: coarse)').matches;
