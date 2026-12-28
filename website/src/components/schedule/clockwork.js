import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import gsap from 'gsap';

/**
 * Clockwork table for the schedule page. The painted table lies flat in 3D; each day
 * is a brass gear and stone dais where a palace unfolds out of the board
 * (its towers grow with event length). Pins stay HTML: `project()` gives their spot.
 */

const W = 16, H = 9;
const toWorld = (x, y) => new THREE.Vector3((x / 100 - 0.5) * W, 0, (y / 100 - 0.5) * H);
const BRASS = 0xa8854f, BG = 0x191410;
// Palace look per day theme: wall stone, roof colour and roof shape.
const STYLES = {
  ice: { stone: 0x8d949a, roof: 0x47525c, roof2: 'cone' },
  fire: { stone: 0x3b3431, roof: 0x7a2a20, roof2: 'spike' },
  silver: { stone: 0xc4c8cc, roof: 0x7f93a8, roof2: 'spire' },
  emerald: { stone: 0xb3a88d, roof: 0x4d6a38, roof2: 'dome' },
  gold: { stone: 0xa38c63, roof: 0xc9a24a, roof2: 'dome', metal: true },
  crimson: { stone: 0x8a4a3c, roof: 0xc29a4e, roof2: 'cone', metal: true },
};

function hours(time) {
  const t = [...time.matchAll(/(\d+):(\d+)\s*(AM|PM)/g)].map(([, h, m, ap]) => (+h % 12) + (ap === 'PM' ? 12 : 0) + +m / 60);
  return t.length > 1 ? Math.max(0.5, t[1] - t[0]) : 2;
}

function gearGeometry(teeth, r, depth) {
  const s = new THREE.Shape(), ri = r * 0.84, step = Math.PI * 2 / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step, pts = [[ri, a], [r, a + step * 0.18], [r, a + step * 0.42], [ri, a + step * 0.6]];
    pts.forEach(([rad, ang], j) => { const x = Math.cos(ang) * rad, y = Math.sin(ang) * rad; i === 0 && j === 0 ? s.moveTo(x, y) : s.lineTo(x, y); });
  }
  const hub = new THREE.Path(); hub.absarc(0, 0, r * 0.16, 0, Math.PI * 2, true); s.holes.push(hub);
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * Math.PI * 2, w = new THREE.Path();
    w.absarc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.17, 0, Math.PI * 2, true); s.holes.push(w);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 });
  g.rotateX(-Math.PI / 2);
  return g;
}

function routeCurve(d) {
  const n = d.match(/-?\d*\.?\d+/g).map(Number), path = new THREE.CurvePath();
  let p = toWorld(n[0], n[1]);
  for (let i = 2; i + 5 < n.length; i += 6) {
    const c1 = toWorld(n[i], n[i + 1]), c2 = toWorld(n[i + 2], n[i + 3]), e = toWorld(n[i + 4], n[i + 5]);
    path.add(new THREE.CubicBezierCurve3(p, c1, c2, e)); p = e;
  }
  return path;
}

export async function createClockworkMap(canvas, { days, route, assets, phone }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !phone, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(BG);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.shadowMap.enabled = !phone;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(BG, 22, 44);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.45;

  const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 100);
  const loader = new THREE.TextureLoader();
  const load = url => new Promise((ok, no) => loader.load(url, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); ok(t); }, undefined, no));
  const [tableTex, litTex] = await Promise.all([load(assets.table), load(assets.illuminated).catch(() => null)]);

  // Board: painted table (unlit, true colours), a shadow catcher on top, dark floor below.
  const tableMat = new THREE.MeshBasicMaterial({ map: tableTex, toneMapped: false });
  tableMat.color.setScalar(0.8);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(W, H), tableMat);
  table.rotation.x = -Math.PI / 2; scene.add(table);
  const litMat = new THREE.MeshBasicMaterial({ map: litTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  if (litTex) { const lit = new THREE.Mesh(table.geometry, litMat); lit.rotation.x = -Math.PI / 2; lit.position.y = 0.002; scene.add(lit); }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.ShadowMaterial({ opacity: 0.5 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.004; shadow.receiveShadow = true; scene.add(shadow);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshBasicMaterial({ color: 0x0f0b08 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; scene.add(floor);

  scene.add(new THREE.HemisphereLight(0xffe2b8, 0x1a120c, 0.22));
  const key = new THREE.DirectionalLight(0xffd59a, 1.5);
  key.position.set(-6, 10, -5); key.castShadow = !phone;
  key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 6, bottom: -6, near: 1, far: 30 });
  key.shadow.bias = -0.0008; scene.add(key);
  [[-7.2, -3.8], [7.2, 3.8]].forEach(([x, z]) => { const c = new THREE.PointLight(0xffb066, 6, 7, 1.6); c.position.set(x, 0.9, z); scene.add(c); });

  // Engraved route, drawn on with drawRange.
  const tubeSeg = 420, radial = 5;
  const routeGeo = new THREE.TubeGeometry(routeCurve(route), tubeSeg, 0.012, radial, false);
  const routeMesh = new THREE.Mesh(routeGeo, new THREE.MeshStandardMaterial({ color: 0x8a6a3e, metalness: 0.8, roughness: 0.5, transparent: true, opacity: 0.75 }));
  routeMesh.position.y = 0.006; scene.add(routeMesh);
  const routeTotal = routeGeo.index.count;
  const routeState = { p: 0 };
  const applyRoute = () => routeGeo.setDrawRange(0, Math.floor(routeTotal * routeState.p / 3) * 3);
  applyRoute();

  const brass = new THREE.MeshStandardMaterial({ color: BRASS, metalness: 0.92, roughness: 0.32 });
  const darkBrass = new THREE.MeshStandardMaterial({ color: 0x6e5431, metalness: 0.85, roughness: 0.45 });
  const daisMat = new THREE.MeshStandardMaterial({ color: 0x3b2f25, roughness: 0.85, metalness: 0.1 });
  const bigGear = gearGeometry(22, 0.78, 0.035), smallGear = gearGeometry(11, 0.36, 0.035);
  const daisGeo = new THREE.CylinderGeometry(0.58, 0.62, 0.08, 28).translate(0, 0.04, 0);
  const roofMats = Object.fromEntries(Object.entries(STYLES).map(([k, v]) => [k, new THREE.MeshStandardMaterial({ color: v.roof, metalness: v.metal ? 0.85 : 0.1, roughness: v.metal ? 0.35 : 0.7 })]));
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x120c08, roughness: 0.9 });
  const flagGeo = new THREE.PlaneGeometry(0.11, 0.065, 4, 1).translate(0.055, 0, 0);
  const poleGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.16, 4).translate(0, 0.08, 0);

  // One palace per day: curtain wall + gatehouse, a two-tier keep for the longest event,
  // corner towers for the rest (height = event length), themed roofs, a flag on the keep.
  function buildPalace(d, g, stone, glow, roofMat) {
    const st = STYLES[d.theme] || STYLES.gold, risers = [], P = 1.3, pg = new THREE.Group();
    pg.scale.setScalar(P); g.add(pg);
    const evH = d.restDay ? [0.4, 0.26, 0.24, 0.26, 0.24] : d.events.map(e => hours(e.time)).sort((a, b) => b - a);
    const keepH = d.restDay ? 0.42 : Math.min(1.25, 0.5 + 0.09 * evH[0]);
    const cornerH = [0, 1, 2, 3].map(i => evH[i + 1] === undefined ? 0.26 : d.restDay ? evH[i + 1] : Math.min(0.85, 0.32 + 0.07 * evH[i + 1]));
    const S = 0.3, WH = 0.14, base = 0.08 / P;
    const add = (parts, mat, parent) => { const m = new THREE.Mesh(mergeGeometries(parts), mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const riser = (x, z, flip = true) => { const r = new THREE.Group(); r.position.set(x, base, z); r.userData = { grow: 0, flip }; pg.add(r); risers.push(r); return r; };
    const merlons = (r, y, n, sz) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return new THREE.BoxGeometry(sz, sz * 1.1, sz).rotateY(-a).translate(Math.cos(a) * r, y + sz * 0.55, Math.sin(a) * r); });
    const roof = (r, y) => {
      const k = st.roof2;
      if (k === 'dome') return [new THREE.SphereGeometry(r * 1.08, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, y, 0), new THREE.ConeGeometry(r * 0.22, r * 1.4, 6).translate(0, y + r * 1.4, 0)];
      if (k === 'spire') return [new THREE.ConeGeometry(r * 1.05, r * 5, 10).translate(0, y + r * 2.5, 0)];
      if (k === 'spike') return [new THREE.ConeGeometry(r * 1.15, r * 3, 5).translate(0, y + r * 1.5, 0)];
      return [new THREE.ConeGeometry(r * 1.25, r * 2.6, 12).translate(0, y + r * 1.3, 0)];
    };
    const windows = (r, h, faces) => faces.flatMap(a => [0.5, 0.75].map(f => new THREE.BoxGeometry(0.018, 0.035, 0.01).translate(0, h * f, r * 1.01).rotateY(a)));
    const tower = (x, z, h, r) => {
      const t = riser(x, z);
      add([new THREE.CylinderGeometry(r, r * 1.1, h, 12).translate(0, h / 2, 0), new THREE.CylinderGeometry(r * 1.18, r * 1.05, 0.03, 12).translate(0, h, 0), ...merlons(r * 1.08, h + 0.015, 8, r * 0.38)], stone, t);
      add(roof(r * 0.95, h + 0.02), roofMat, t);
      add(windows(r, h, [0, Math.PI / 2, -Math.PI / 2]), glow, t);
      return t;
    };

    // Curtain wall with crenellations and a gate.
    const w = riser(0, 0, false), wall = [];
    for (const [x, z, ry] of [[0, -S, 0], [0, S, 0], [-S, 0, Math.PI / 2], [S, 0, Math.PI / 2]]) {
      wall.push(new THREE.BoxGeometry(S * 2, WH, 0.045).translate(0, WH / 2, 0).rotateY(ry).translate(x, 0, z));
      for (let i = -4; i <= 4; i++) wall.push(new THREE.BoxGeometry(0.03, 0.03, 0.05).translate(i * S / 4.5, WH + 0.015, 0).rotateY(ry).translate(x, 0, z));
    }
    for (const sx of [-1, 1]) wall.push(new THREE.BoxGeometry(0.075, WH + 0.09, 0.075).translate(sx * 0.075, (WH + 0.09) / 2, S), ...merlons(0.045, WH + 0.09, 4, 0.025).map(m => m.translate(sx * 0.075, 0, S)));
    add(wall, stone, w);
    add([new THREE.BoxGeometry(0.06, 0.09, 0.05).translate(0, 0.045, S + 0.005)], doorMat, w);

    // Keep: square hall, a round upper tier and the themed roof.
    const keep = riser(0, -0.05), kw = 0.24, k1 = keepH * 0.55, k2 = keepH * 0.45, kr = 0.075;
    const hall = [new THREE.BoxGeometry(kw, k1, kw * 0.85).translate(0, k1 / 2, 0)];
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) hall.push(new THREE.BoxGeometry(0.03, 0.035, 0.03).translate(x * kw * 0.44, k1 + 0.017, z * kw * 0.36));
    hall.push(new THREE.CylinderGeometry(kr, kr * 1.12, k2, 12).translate(0, k1 + k2 / 2, 0), ...merlons(kr * 1.05, k1 + k2, 8, kr * 0.36));
    add(hall, stone, keep);
    add(roof(kr, k1 + k2 + 0.01), roofMat, keep);
    add([...[-0.06, 0, 0.06].map(x => new THREE.BoxGeometry(0.022, 0.05, 0.01).translate(x, k1 * 0.55, kw * 0.43)), ...windows(kr, k2, [0]).map(b => b.translate(0, k1, 0))], glow, keep);
    const roofTop = k1 + k2 + kr * ({ spire: 5, spike: 3, dome: 2.4 }[st.roof2] || 2.6);
    const pole = new THREE.Mesh(poleGeo, darkBrass); pole.position.y = roofTop - 0.02; keep.add(pole);
    const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ color: d.accent, side: THREE.DoubleSide, roughness: 0.8 })); flag.position.y = roofTop + 0.1; keep.add(flag);
    g.userData.flag = flag;

    // Corner towers; the Reach is a garden palace ringed by trees.
    [[-S, -S], [S, -S], [-S, S], [S, S]].forEach(([x, z], i) => tower(x, z, cornerH[i], d.theme === 'silver' ? 0.05 : 0.065));
    if (d.restDay) for (let i = 0; i < 7; i++) { const a = Math.PI * (0.15 + i / 6 * 0.7) + Math.PI, t = riser(Math.cos(a) * 0.48, Math.sin(a) * 0.46); add([new THREE.ConeGeometry(0.06, 0.2, 7).translate(0, 0.13, 0), new THREE.CylinderGeometry(0.012, 0.012, 0.04, 5).translate(0, 0.02, 0)], roofMat, t); }

    return { towers: risers, top: 0.08 + (roofTop + 0.1) * P + 0.5 };
  }

  const clusters = new Map(), pickables = [];
  days.forEach((d, di) => {
    const c = toWorld(d.pin.x, d.pin.y), tone = new THREE.Color(d.accent);
    const g = new THREE.Group(); g.position.copy(c); scene.add(g);
    const stone = new THREE.MeshStandardMaterial({ color: (STYLES[d.theme] || STYLES.gold).stone, roughness: 0.82, metalness: 0.04 });
    const glow = new THREE.MeshStandardMaterial({ color: 0x1a1008, emissive: new THREE.Color(0xffb35a).lerp(tone, 0.2), emissiveIntensity: 0.5 });

    const gear = new THREE.Mesh(bigGear, brass); gear.position.y = 0.003; gear.receiveShadow = true;
    const gear2 = new THREE.Mesh(smallGear, darkBrass); gear2.receiveShadow = true;
    const side = di % 2 ? 1 : -1; gear2.position.set(side * (0.78 + 0.36 - 0.07) * 0.8, 0.004, (0.78 + 0.36 - 0.07) * 0.6);
    const dais = new THREE.Mesh(daisGeo, daisMat); dais.castShadow = dais.receiveShadow = true; dais.scale.y = 0.01;
    g.add(gear, gear2, dais);

    const { towers, top } = buildPalace(d, g, stone, glow, roofMats[d.theme] || roofMats.gold);

    // Astrolabe rings that bloom above the chosen day.
    const astro = new THREE.Group(); astro.position.set(0, top, -0.1); astro.scale.setScalar(0.001); astro.visible = false;
    [0.46, 0.38, 0.3].forEach((rr, i) => { const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.012, 6, 64), i === 1 ? darkBrass : brass); ring.rotation.set(i * 0.9, i * 0.6, 0); astro.add(ring); });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd9a0).lerp(tone, 0.3), toneMapped: false }));
    astro.add(core); g.add(astro);
    const light = new THREE.PointLight(tone.clone().lerp(new THREE.Color(0xffc27a), 0.5), 0, 4.5, 1.4); light.position.set(0, 1.4, 0.3); g.add(light);

    [gear, gear2, dais].forEach(m => { m.userData.day = d.id; pickables.push(m); });
    clusters.set(d.id, { d, g, gear, gear2, dais, towers, glow, astro, light, c, top, spin: 0.12, speed: { v: 0.12 }, built: false, lift: { v: 0 } });
  });

  // Camera rig: tweened target + spherical offset; small pointer parallax in overview.
  const rig = { tx: 0, ty: 0, tz: 0.3, tilt: 0.5, dist: 17, yaw: 0 };
  const parallax = { x: 0, y: 0, cx: 0, cy: 0 };
  let aspect = 16 / 9, activeId = null, hoverId = null, rigTween;
  const overview = () => ({ tx: 0, ty: 0, tz: 0.25, tilt: 0.56, dist: 12.4 * Math.max(1, 1.78 / aspect), yaw: 0 });
  const focusOn = id => { const k = clusters.get(id); return { tx: k.c.x, ty: k.top * 0.42, tz: k.c.z - 0.1, tilt: 0.9, dist: 6.6 * Math.max(1, 1.5 / aspect), yaw: (k.c.x / W) * 0.35 }; };
  Object.assign(rig, overview(), { dist: overview().dist * 1.18, tilt: 0.3 });
  const moveRig = (to, duration = 1.7) => { rigTween?.kill(); rigTween = gsap.to(rig, { ...to, duration, ease: 'power3.inOut' }); };

  const placeCamera = () => {
    const ov = !activeId, px = ov ? parallax.cx * 0.35 : parallax.cx * 0.12, py = ov ? parallax.cy * 0.2 : parallax.cy * 0.08;
    const sy = Math.cos(rig.tilt), sh = Math.sin(rig.tilt);
    camera.position.set(rig.tx + Math.sin(rig.yaw) * sh * rig.dist + px, rig.ty + sy * rig.dist, rig.tz + Math.cos(rig.yaw) * sh * rig.dist + py);
    camera.lookAt(rig.tx + px * 0.4, rig.ty, rig.tz + py * 0.4);
  };

  // Rising: base tiles flip out of the board, then grow; gears whirl while it happens.
  function raise(k, delay = 0, fast = false) {
    if (k.built) return; k.built = true;
    const tl = gsap.timeline({ delay });
    tl.to(k.speed, { v: 2.4, duration: 0.3, ease: 'power2.out' })
      .to(k.dais.scale, { y: 1, duration: fast ? 0.3 : 0.45, ease: 'back.out(2)' }, 0)
      .to(k.towers.map(t => t.userData), { grow: 1, duration: fast ? 0.6 : 1.05, ease: 'back.out(1.5)', stagger: fast ? 0.05 : 0.11 }, 0.12)
      .to(k.speed, { v: 0.12, duration: 1.4, ease: 'power2.inOut' }, '>-0.3');
  }
  function build(fast) {
    gsap.to(routeState, { p: 1, duration: fast ? 1.2 : 2.8, ease: 'power1.inOut', onUpdate: applyRoute });
    moveRig(activeId ? focusOn(activeId) : overview(), fast ? 1.4 : 2.6);
    [...clusters.values()].forEach((k, i) => raise(k, (fast ? 0.12 : 0.42) * i + 0.2, fast));
  }

  function setActive(id) {
    if (id === activeId) return;
    const prev = activeId && clusters.get(activeId); activeId = id && clusters.has(id) ? id : null;
    if (prev) {
      gsap.to(prev.astro.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.4, ease: 'power2.in', onComplete: () => { if (activeId !== prev.d.id) prev.astro.visible = false; } });
      gsap.to(prev.light, { intensity: 0, duration: 0.6 }); gsap.to(prev.glow, { emissiveIntensity: 0.5, duration: 0.6 });
    }
    gsap.to(tableMat.color, { r: activeId ? 0.7 : 0.8, g: activeId ? 0.7 : 0.8, b: activeId ? 0.7 : 0.8, duration: 0.8 });
    gsap.to(litMat, { opacity: activeId ? 0.16 : 0, duration: 1 });
    if (!activeId) { moveRig(overview()); return; }
    const k = clusters.get(activeId);
    moveRig(focusOn(activeId));
    if (!k.built) raise(k, 0.3);
    gsap.timeline().to(k.speed, { v: 1.6, duration: 0.35 }).to(k.speed, { v: 0.35, duration: 1.6, ease: 'power2.out' });
    k.towers.forEach((t, i) => gsap.fromTo(t.userData, { grow: 0.7 }, { grow: 1, duration: 0.9, delay: 0.5 + i * 0.06, ease: 'elastic.out(1, 0.55)' }));
    k.astro.visible = true; gsap.to(k.astro.scale, { x: 1, y: 1, z: 1, duration: 1.1, delay: 0.7, ease: 'back.out(1.7)' });
    gsap.to(k.light, { intensity: 5, duration: 1.2, delay: 0.4 }); gsap.to(k.glow, { emissiveIntensity: 2.6, duration: 1.2, delay: 0.8 });
  }
  function setHover(id) {
    if (id === hoverId) return;
    const prev = hoverId && clusters.get(hoverId); hoverId = id;
    if (prev) gsap.to(prev.lift, { v: 0, duration: 0.4 });
    const k = id && clusters.get(id); if (k) gsap.to(k.lift, { v: 1, duration: 0.4, ease: 'power2.out' });
  }

  // Pointer: parallax + picking towers/gears.
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let onPick = () => {}, onHover = () => {}, pickHover = null;
  const pick = e => {
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); return ray.intersectObjects(pickables, false)[0]?.object.userData.day || null;
  };
  const move = e => {
    const r = canvas.getBoundingClientRect(); parallax.x = ((e.clientX - r.left) / r.width - 0.5) * 2; parallax.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    const id = pick(e); if (id !== pickHover) { pickHover = id; canvas.style.cursor = id ? 'pointer' : ''; onHover(id); }
  };
  const leave = () => { parallax.x = parallax.y = 0; if (pickHover) { pickHover = null; canvas.style.cursor = ''; onHover(null); } };
  const click = e => { const id = pick(e); if (id) onPick(id); };
  if (!phone) { canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerleave', leave); }
  canvas.addEventListener('click', click);

  // Loop: only while on screen and the tab is visible.
  const clock = new THREE.Clock(); let frameCb = () => {}, lastCam = '', visible = true, dirtySize = true;
  const v = new THREE.Vector3();
  const project = (id, out = {}) => {
    const k = clusters.get(id); v.set(k.c.x, 0.06, k.c.z + 0.5).project(camera);
    out.x = (v.x + 1) * 50; out.y = (1 - v.y) * 50; return out;
  };
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.5 : 2)); renderer.setSize(w, h, false);
    const a = w / h, changed = Math.abs(a - aspect) > 0.02; aspect = a; camera.aspect = a; camera.updateProjectionMatrix();
    if (changed && !rigTween?.isActive()) Object.assign(rig, activeId ? focusOn(activeId) : overview());
    dirtySize = true;
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

  function loop() {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    parallax.cx += (parallax.x - parallax.cx) * Math.min(1, dt * 3); parallax.cy += (parallax.y - parallax.cy) * Math.min(1, dt * 3);
    for (const k of clusters.values()) {
      k.spin += dt * (k.speed.v + k.lift.v * 0.6);
      k.gear.rotation.y = k.spin; k.gear2.rotation.y = -k.spin * (22 / 11) + 0.14;
      k.g.position.y = k.lift.v * 0.04;
      for (const tw of k.towers) {
        const gr = Math.max(0, tw.userData.grow);
        tw.visible = gr > 0.001; tw.scale.y = Math.max(0.001, gr);
        if (tw.userData.flip) tw.rotation.x = (1 - Math.min(1, gr * 1.6)) * -Math.PI / 2;
      }
      const flag = k.g.userData.flag; if (flag) flag.rotation.y = Math.sin(t * 2.2 + k.c.x) * 0.35;
      if (k.astro.visible) { const [a, b, c] = k.astro.children; a.rotation.y += dt * 0.6; b.rotation.x += dt * 0.8; c.rotation.z -= dt * 1.1; k.astro.position.y = k.top + Math.sin(t * 1.3) * 0.05; }
    }
    if (activeId) rig.yaw += Math.sin(t * 0.25) * dt * 0.01;
    placeCamera(); renderer.render(scene, camera);
    camera.updateMatrixWorld();
    const sig = camera.matrixWorld.elements.map(n => n.toFixed(4)).join() + aspect;
    if (sig !== lastCam || dirtySize) { lastCam = sig; dirtySize = false; frameCb(project); }
  }
  const run = () => renderer.setAnimationLoop(visible && !document.hidden ? loop : null);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; clock.getDelta(); run(); });
  io.observe(canvas); document.addEventListener('visibilitychange', run); run();
  placeCamera(); renderer.render(scene, camera);

  return {
    build, setActive, setHover, project,
    onFrame(cb) { frameCb = cb; lastCam = ''; },
    onPick(cb) { onPick = cb; }, onHover(cb) { onHover = cb; },
    dispose() {
      renderer.setAnimationLoop(null); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', run);
      canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerleave', leave); canvas.removeEventListener('click', click);
      gsap.killTweensOf([rig, routeState, tableMat.color, litMat]); clusters.forEach(k => gsap.killTweensOf([k.speed, k.lift, k.dais.scale, k.astro.scale, k.light, k.glow, ...k.towers.map(t => t.userData)]));
      scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => m.dispose()); });
      [tableTex, litTex, env].forEach(x => x?.dispose()); pmrem.dispose(); renderer.dispose();
    },
  };
}
