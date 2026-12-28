import { calm } from './lib/motion.js';

/**
 * Short brass UI sounds, synthesised with Web Audio (no files).
 * They play only while the site music is switched on, never when motion is calm.
 */
let ctx = null, enabled = false;

/** Header's music toggle calls this so UI sounds follow the music switch. */
export function setSoundOn(on) { enabled = on; if (on) ctx ??= new (window.AudioContext || window.webkitAudioContext)(); }

function hit(freq, q, length, gain) {
  if (!enabled || calm || !ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  const n = Math.ceil(ctx.sampleRate * length), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), amp = ctx.createGain();
  band.type = 'bandpass'; band.frequency.value = freq; band.Q.value = q;
  amp.gain.value = gain;
  src.buffer = buf; src.connect(band).connect(amp).connect(ctx.destination); src.start();
}

/** A light metal tick, for tiles and gears. */
export const tick = () => hit(2400, 9, 0.05, 0.35);
/** A heavy lock-in clunk, for the pass sigil. */
export const clunk = () => { hit(180, 4, 0.22, 0.9); hit(900, 6, 0.08, 0.25); };
