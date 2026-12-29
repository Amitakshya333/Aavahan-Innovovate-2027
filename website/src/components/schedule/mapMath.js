// Pure helpers for the war table, kept free of three.js so they can be unit tested.

/** Length in hours of an event time such as "10:00 AM - 1:00 PM": at least half an hour, 2 when there is no end time. */
export function hours(time) {
  const t = [...time.matchAll(/(\d+):(\d+)\s*(AM|PM)/g)].map(([, h, m, ap]) => (+h % 12) + (ap === 'PM' ? 12 : 0) + +m / 60);
  return t.length > 1 ? Math.max(0.5, t[1] - t[0]) : 2;
}

/**
 * Keep the view on the table: the centre may move only as far as the visible area allows
 * (none at full view), but never fights the rig's own target (a palace near an edge).
 * Returns the clamped pan offset { tx, tz } for a table of size W x H.
 */
export function clampPan({ rig, pan, dist, fov, aspect, W, H }) {
  const hh = dist * Math.tan((fov / 2) * Math.PI / 180), bx = Math.max(0, W / 2 - hh * aspect * 0.95), bz = Math.max(0, H / 2 - hh * 1.1);
  const ax = Math.min(Math.max(rig.tx + pan.tx, Math.min(-bx, rig.tx)), Math.max(bx, rig.tx)), az = Math.min(Math.max(rig.tz + pan.tz, Math.min(-bz, rig.tz)), Math.max(bz, rig.tz));
  return { tx: ax - rig.tx, tz: az - rig.tz };
}

/** `?webgl=off` forces the flat painted table. */
export const webglAllowed = search => new URLSearchParams(search).get('webgl') !== 'off';
