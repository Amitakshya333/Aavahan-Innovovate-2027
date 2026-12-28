import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { clamp, smooth, glowSprite, flicker, steps } from './shared.js';

const KEY = 'astrolabe-seen';
/** The intro plays once per browser, only from the top of the home page; `?intro=on` forces it for testing. */
export function introWanted() {
  const q = new URLSearchParams(location.search).get('intro');
  if (q === 'on') return true;
  if (q === 'off' || location.hash || scrollY > 10) return false;
  try { return !localStorage.getItem(KEY); } catch { return false; }
}
export function markIntroSeen() { try { localStorage.setItem(KEY, '1'); } catch { /* private mode */ } }

// The six crafts of the fest, cut as simple strokes into the brass bands.
function glyph(x, kind, cx, cy, s) {
  x.save(); x.translate(cx, cy); x.beginPath();
  if (kind === 'robot') { x.rect(-s * .5, -s * .35, s, s * .75); x.moveTo(0, -s * .35); x.lineTo(0, -s * .6); x.moveTo(-s * .2, -s * .05); x.arc(-s * .2, -s * .05, s * .08, 0, 7); x.moveTo(s * .28, -s * .05); x.arc(s * .2, -s * .05, s * .08, 0, 7); x.moveTo(-s * .2, s * .22); x.lineTo(s * .2, s * .22); }
  if (kind === 'note') { x.ellipse(-s * .2, s * .32, s * .2, s * .14, -.4, 0, 7); x.moveTo(0, s * .3); x.lineTo(0, -s * .55); x.quadraticCurveTo(s * .3, -s * .35, s * .38, -s * .1); }
  if (kind === 'code') { x.moveTo(-s * .2, -s * .4); x.lineTo(-s * .55, 0); x.lineTo(-s * .2, s * .4); x.moveTo(s * .2, -s * .4); x.lineTo(s * .55, 0); x.lineTo(s * .2, s * .4); x.moveTo(s * .1, -s * .5); x.lineTo(-s * .1, s * .5); }
  if (kind === 'brush') { x.moveTo(s * .45, -s * .5); x.lineTo(-s * .05, s * .05); x.moveTo(-s * .05, s * .05); x.quadraticCurveTo(-s * .45, s * .05, -s * .5, s * .5); x.quadraticCurveTo(-s * .05, s * .45, s * .05, s * .15); }
  if (kind === 'drum') { x.ellipse(0, -s * .3, s * .48, s * .14, 0, 0, 7); x.moveTo(-s * .48, -s * .3); x.lineTo(-s * .48, s * .35); x.moveTo(s * .48, -s * .3); x.lineTo(s * .48, s * .35); x.moveTo(-s * .48, s * .35); x.quadraticCurveTo(0, s * .55, s * .48, s * .35); x.moveTo(-s * .48, -s * .2); x.lineTo(-s * .15, s * .45); x.moveTo(s * .48, -s * .2); x.lineTo(s * .15, s * .45); }
  if (kind === 'gear') { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; x.moveTo(Math.cos(a) * s * .32, Math.sin(a) * s * .32); x.lineTo(Math.cos(a) * s * .52, Math.sin(a) * s * .52); } x.moveTo(s * .34, 0); x.arc(0, 0, s * .34, 0, 7); x.moveTo(s * .12, 0); x.arc(0, 0, s * .12, 0, 7); }
  x.stroke(); x.restore();
}
const KINDS = ['robot', 'note', 'code', 'brush', 'drum', 'gear'];

/** One band texture: brass with the six glyphs between small ikat diamonds. Returns colour and glow maps. */
function bandTextures(offset) {
  const W = 2048, H = 128, make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; };
  const [cc, c] = make(), [gc, g] = make(), n = 12, step = W / n;
  const brass = c.createLinearGradient(0, 0, 0, H); brass.addColorStop(0, '#6e5430'); brass.addColorStop(.5, '#c39a57'); brass.addColorStop(1, '#6e5430');
  c.fillStyle = brass; c.fillRect(0, 0, W, H); c.strokeStyle = '#3a2a14'; c.lineWidth = 3; c.strokeRect(0, 10, W, H - 20);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  for (const [x, col, w] of [[c, '#2b1e0e', 7], [g, '#ffcf7a', 4]]) {
    x.strokeStyle = col; x.fillStyle = col; x.lineWidth = w; x.lineCap = x.lineJoin = 'round';
    for (let i = 0; i < n; i++) {
      const cx = (i + .5) * step; glyph(x, KINDS[(i + offset) % 6], cx, H / 2, H * .62);
      x.beginPath(); steps(2).forEach(([a, b], j) => x[j ? 'lineTo' : 'moveTo'](cx + step / 2 + a * 5, H / 2 + b * 5)); x.closePath(); x.fill();
    }
  }
  return [new THREE.CanvasTexture(cc), new THREE.CanvasTexture(gc)].map(t => { t.anisotropy = 8; return t; });
}

/** A flat annulus whose texture runs around the circle (u) and across the band (v). */
function band(r0, r1, seg) {
  // RingGeometry lays out (seg + 1) vertices per row, inner row first, so the seam has its own vertices.
  // u runs clockwise so the glyphs read left to right with their tops facing out.
  const g = new THREE.RingGeometry(r0, r1, seg, 1), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - (i % (seg + 1)) / seg, Math.floor(i / (seg + 1)));
  return g;
}

/**
 * The first-visit intro: three brass rings, engraved with the fest's crafts, spin on their own axes
 * around a small sun, lock flat, and the camera pushes through the sun into the film scene.
 */
export function createAstrolabe(shared, renderer, { onLock } = {}) {
  const phone = shared.phone, T = phone ? 2.6 : 4.2, k = T / 4.2, ALIGN = 3.2 * k, seg = phone ? 96 : 192;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .05, 50);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose(); scene.environment = env;
  scene.add(new THREE.HemisphereLight('#ffe2b0', '#140e08', .5));
  const key = new THREE.DirectionalLight('#ffd9a0', 2.2); key.position.set(-2, 3, 4); scene.add(key);
  const sunLight = new THREE.PointLight('#ffb060', 6, 6, 1.4); sunLight.position.set(0, 0, .6); scene.add(sunLight);

  const metal = { color: '#b08a4a', metalness: .85, roughness: .34, envMapIntensity: .9 };
  const rim = new THREE.MeshStandardMaterial(metal), rings = [];
  [[1, new THREE.Vector3(1, 0, 0), 2 * Math.PI * 1.6], [1.25, new THREE.Vector3(0, 1, 0), -2 * Math.PI * 1.3], [1.5, new THREE.Vector3(1, 1, .35).normalize(), 2 * Math.PI * 1.1]].forEach(([r, axis, total], i) => {
    const grp = new THREE.Group(), w = .16 * r, [map, glow] = bandTextures(i * 2);
    const face = new THREE.MeshStandardMaterial({ ...metal, color: '#ffffff', map, emissive: '#ff9a3c', emissiveMap: glow, emissiveIntensity: 0, side: THREE.DoubleSide });
    grp.add(new THREE.Mesh(band(r - w, r, seg), face));
    for (const rr of [r, r - w]) grp.add(new THREE.Mesh(new THREE.TorusGeometry(rr, .028 * r, 12, seg), rim));
    scene.add(grp); rings.push({ grp, axis, total, face, spin: (i % 2 ? -1 : 1) * .25 });
  });

  const sun = new THREE.Group(), core = glowSprite(shared.glow, '#fff0c8', .9), halo = glowSprite(shared.glow, '#ffb45a', 3, .55), wide = glowSprite(shared.glow, '#ff8a3a', 7, .18);
  sun.add(wide, halo, core); scene.add(sun);

  // A full-screen veil: black at the start, gold-white at the push-through. Drawn last, ignores the camera.
  const veilU = { color: { value: new THREE.Color('#000000') }, alpha: { value: 1 } };
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: veilU, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform vec3 color;uniform float alpha;void main(){gl_FragColor=vec4(color,alpha);}' }));
  veil.frustumCulled = false; const veilScene = new THREE.Scene(); veilScene.add(veil);
  const GOLD = new THREE.Color('#fff1cf'), BLACK = new THREE.Color('#000000');

  let a = 0, dist = 5.2, locked = false, skipAt = -1, done = false;
  const q = new THREE.Quaternion(), turn = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  return {
    scene, cam, veilScene, get done() { return done; },
    skip() { if (skipAt < 0 && !done) skipAt = a; },
    resize(aspect) { cam.aspect = aspect; dist = 5.2 * Math.max(1, .95 / aspect); cam.updateProjectionMatrix(); },
    update(dt, t) {
      a += dt; const u = clamp(a / ALIGN, 0, 1), left = (1 - u) ** 3;
      rings.forEach(({ grp, axis, total, face, spin }) => {
        q.setFromAxisAngle(axis, total * left); turn.setFromAxisAngle(Z, spin * a * left); grp.quaternion.copy(turn).multiply(q);
        face.emissiveIntensity = .12 + .55 * smooth(a, ALIGN - .15, ALIGN + .25) * (1 - smooth(a, ALIGN + .4, T));
      });
      if (!locked && u >= 1) { locked = true; onLock?.(); }
      const push = smooth(a, ALIGN, T), pulse = flicker(t) * (1 + .6 * smooth(a, ALIGN - .1, ALIGN + .15) * (1 - smooth(a, ALIGN + .15, ALIGN + .6)));
      cam.position.set(0, 0, dist * (1 - push ** 2.2) + .15 * push); cam.lookAt(0, 0, -1);
      core.scale.setScalar(.9 * pulse * (1 + push * 3)); halo.scale.setScalar(3 * pulse * (1 + push * 2)); sunLight.intensity = 6 * pulse;
      // Fade in from black, then out to gold as the camera reaches the sun (or quickly, when skipped).
      const flash = Math.max(smooth(a, T - .55 * k, T), skipAt < 0 ? 0 : clamp((a - skipAt) / .3, 0, 1));
      if (flash > 0) { veilU.color.value.copy(GOLD); veilU.alpha.value = flash; } else { veilU.color.value.copy(BLACK); veilU.alpha.value = 1 - smooth(a, 0, .7); }
      if (flash >= 1) done = true;
    },
    /** After the switch, the gold veil fades off over the film scene. */
    fade(f) { veilU.color.value.copy(GOLD); veilU.alpha.value = 1 - smooth(f, 0, 1); },
    dispose() { env.dispose(); scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose(); }); }); veil.geometry.dispose(); veil.material.dispose(); },
  };
}
