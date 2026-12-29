import { calm } from './lib/motion.js';

/**
 * Short brass UI sounds, synthesised with Web Audio (no files).
 * They play only while the site music is switched on, never when motion is calm.
 */
let ctx = null, enabled = false;

/** Header's music toggle calls this so UI sounds follow the music switch. */
export function setSoundOn(on) { enabled = on; if (on) ctx ??= new (window.AudioContext || window.webkitAudioContext)(); }

/** Filtered noise burst; `env(t)` shapes the loudness over 0..1 of its length. */
function hit(freq, q, length, gain, env = t => (1 - t) ** 3, type = 'bandpass') {
  if (!enabled || calm || !ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  const n = Math.ceil(ctx.sampleRate * length), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * env(i / n);
  const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), amp = ctx.createGain();
  band.type = type; band.frequency.value = freq; band.Q.value = q;
  amp.gain.value = gain;
  src.buffer = buf; src.connect(band).connect(amp).connect(ctx.destination); src.start();
}

/** A light metal tick, for tiles and gears. */
export const tick = () => hit(2400, 9, 0.05, 0.35);
/** A heavy lock-in clunk, for the pass sigil. */
export const clunk = () => { hit(180, 4, 0.22, 0.9); hit(900, 6, 0.08, 0.25); };
/** A low stone rumble that swells and settles, for a palace rising on the schedule map. */
export const rumble = () => hit(110, 0.7, 1.8, 1.4, t => Math.sin(Math.PI * Math.min(1, t * 1.6)) ** 2 * (1 - t), 'lowpass');
/** A short dry parchment rustle, for the schedule decree turning to another day. */
export const rustle = () => hit(3200, 0.8, 0.32, 0.22, t => (1 - t) ** 2 * (0.4 + 0.6 * Math.random()));
