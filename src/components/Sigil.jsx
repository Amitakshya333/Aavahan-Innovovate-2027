import { motion } from 'motion/react';
import { ikatPath } from '../stage/shared.js';

const LOCK = { duration: 1.6, times: [0, 0.82, 1], ease: [0.16, 1, 0.3, 1] };
const pivot = { transformOrigin: '50px 50px', transformBox: 'view-box' };

/**
 * Every event gets its own ikat emblem, worked out from its name.
 * The outer band (ring) and the rest (core) are drawn as separate paths so they can turn on their own;
 * the band covers the core an even number of times, so even-odd filling gives the same picture.
 * `lock`: true turns the ring and core in opposite directions until they settle upright;
 * 'wait' keeps the emblem hidden until the lock starts, so it never snaps from rest.
 */
export default function Sigil({ name, size = 72, lock = false }) {
  let h = 2166136261; for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const bit = i => (h >>> i) & 1, inner = 3 + (h % 3), u = 5, ring = [ikatPath(50, 50, 9, u), ikatPath(50, 50, 8, u)], d = [];
  if (bit(3)) d.push(ikatPath(50, 50, inner + 1, u)); d.push(ikatPath(50, 50, inner, u)); if (bit(5) || inner > 3) d.push(ikatPath(50, 50, inner - 2, u)); if (bit(7)) d.push(ikatPath(50, 50, 1, u));
  // The arms overlap the inner diamonds, so they stay in the core path to keep its even-odd fill.
  const far = bit(9) ? 28 : 24, arms = [[0, -1], [1, 0], [0, 1], [-1, 0]].filter((_, i) => bit(11) || i % 2 === bit(12)); arms.forEach(([x, y]) => d.push(ikatPath(50 + x * far, 50 + y * far, 1 + bit(14), 2.6)));
  const turn = from => lock === true ? { initial: { rotate: from, opacity: 0 }, animate: { rotate: [from, from > 0 ? -6 : 8, 0], opacity: [0, 1, 1] }, transition: LOCK }
    : lock === 'wait' ? { initial: { rotate: from, opacity: 0 }, animate: { rotate: from, opacity: 0 } } : {};
  return <svg className="sigil" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
    <motion.path className="sigil-ring" fillRule="evenodd" d={ring.join('')} style={pivot} {...turn(-200)} />
    <motion.path className="sigil-core" fillRule="evenodd" d={d.join('')} style={pivot} {...turn(160)} />
  </svg>;
}
