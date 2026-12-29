import * as THREE from 'three';
import { OBSIDIAN, noiseTexture, glowTexture, smooth } from './shared.js';
import { createFilm, createKingdoms } from './film.js';
import { createEmbers } from './embers.js';
import { createAstrolabe, markIntroSeen } from './astrolabe.js';
import { clunk } from '../lib/sfx.js';

/** Owns the single canvas. Scenes run one at a time (two only while flying into a kingdom), and nothing is drawn while page content covers it. */
export async function createStage(canvas, { intro = false, onFail } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !matchMedia('(pointer: coarse)').matches, powerPreference: 'high-performance' }); renderer.setClearColor(OBSIDIAN); renderer.autoClear = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const phone = matchMedia('(max-width: 767px), (pointer: coarse)').matches, tall = innerWidth / innerHeight < .9, shared = { noise: noiseTexture(), glow: glowTexture(), phone, tall }, s = {};
  // The first-visit astrolabe (astrolabe.js) plays while the film scene loads behind it.
  let astro = intro ? createAstrolabe(shared, renderer, { onLock: clunk }) : null, fade = 0, introDone; const introP = new Promise(r => { introDone = r; }); if (!astro) introDone();
  const filmP = createFilm(shared).then(f => { s.film = f; size(); return f; });
  const state = { scene: 'film', g: 0, l: 0, p: 0, on: true }; let ratio = Math.min(devicePixelRatio, 2), labels = [], raf = 0, last = 0, t = 0, slow = 0, dead = false, focus = { side: null, tower: null };
  const size = () => { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); Object.values(s).forEach(q => q.resize(w / h, ratio * h / 900)); astro?.resize(w / h); };
  const draw = dt => {
    renderer.clear();
    if (astro) {
      if (!astro.done || !s.film) { astro.update(dt, t); if (!astro.done) renderer.render(astro.scene, astro.cam); renderer.render(astro.veilScene, astro.cam); return; }
      // Hand over: the film intro starts from its beginning under the fading gold veil.
      if (fade === 0) { t = dt; markIntroSeen(); introDone(); }
      fade += dt / .8; s.film.update(0, 0, t, smooth(t, .1, 2), 0); renderer.render(s.film.scene, s.film.cam); astro.fade(fade); renderer.render(astro.veilScene, astro.cam);
      if (fade >= 1) { astro.dispose(); astro = null; } return;
    }
    if (!s.film) return;
    if (state.scene === 'embers') { if (s.embers) { s.embers.update(state.p, t); renderer.render(s.embers.scene, s.embers.cam); } return; }
    const k = s.kingdoms; k?.update(t, dt); const a = k?.alpha ?? 0; if (a < .995) { s.film.update(state.g, state.l, t, smooth(t, .1, 2), a, k?.side); renderer.render(s.film.scene, s.film.cam); }
    if (a > 0) { renderer.clearDepth(); renderer.render(k.scene, k.cam); k.project().forEach(([x, y], i) => { const el = labels[i]; if (el) el.style.transform = `translate(${x * canvas.clientWidth}px,${y * canvas.clientHeight}px) translate(-50%,-100%)`; }); }
  };
  const loop = now => { raf = requestAnimationFrame(loop); const raw = (now - last) / 1000, dt = Math.min(raw, .05); last = now; if (!state.on || document.hidden) return; t += dt; draw(dt);
    // Lower the resolution a step if this device cannot hold about 40 frames a second, but never below one drawn dot per screen dot.
    slow = raw < .3 && raw > .025 ? slow + 1 : Math.max(0, slow - 2); if (slow > 45 && ratio > 1) { ratio = Math.max(1, ratio - .25); slow = 0; size(); } };
  addEventListener('resize', size); size(); raf = requestAnimationFrame(n => { last = n; loop(n); });
  // Without the intro the stage is ready once the film is; with it, a film that fails to load ends the intro and reports the failure.
  if (astro) { renderer.compile(astro.scene, astro.cam); filmP.catch(() => { introDone(); onFail?.(); }); } else await filmP;
  // The later scenes load after the first one is on screen.
  Promise.all([createKingdoms(shared), createEmbers(shared)]).then(([k, e]) => { if (dead) return; s.kingdoms = k; s.embers = e; size(); k.setFocus(focus); for (const q of [k, e]) renderer.compile(q.scene, q.cam); }).catch(() => {});
  return { state, renderer, intro: introP, skipIntro() { astro?.skip(); }, setLabels(els) { labels = els; }, focus(side, tower) { focus = { side, tower }; s.kingdoms?.setFocus(focus); }, get ratio() { return ratio; },
    dispose() { dead = true; astro?.dispose(); introDone(); cancelAnimationFrame(raf); removeEventListener('resize', size); renderer.dispose(); } };
}
