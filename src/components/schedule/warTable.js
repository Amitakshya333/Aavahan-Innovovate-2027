import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { hours, clampPan as clampPanTo } from './mapMath.js';
import { rumble } from '../../lib/sfx.js';

/**
 * Candlelit war table for the schedule page. The painted table lies flat in 3D with only
 * the house pins on it; choosing a day raises that day's stone palace through the map.
 * Each tower is one event (height = length) and lights up when that event is focused. Pins stay HTML buttons:
 * `project()` tells the page where each one sits on screen.
 */

const W = 16, H = 9, BG = 0x191410;
const toWorld = (x, y) => new THREE.Vector3((x / 100 - 0.5) * W, 0, (y / 100 - 0.5) * H);

// Palace look per day theme.
const STYLES = {
  ice: { stone: 0x9aa1a6, roof: 0xc3cbd2, roof2: 'cone', lamp: 0xffc98a },
  fire: { stone: 0x4a4240, roof: 0x5c1d15, roof2: 'spike', lamp: 0xff7a2a },
  silver: { stone: 0xd6d6d2, roof: 0x6f8296, roof2: 'spire', lamp: 0xffd9a0, slender: true },
  emerald: { stone: 0xc2b494, roof: 0x4d6a38, roof2: 'dome', lamp: 0xffd08a },
  gold: { stone: 0xc4a77a, roof: 0xc9a24a, roof2: 'dome', lamp: 0xffc070, metal: true },
  crimson: { stone: 0xa05a48, roof: 0xb98d48, roof2: 'cone', lamp: 0xffb060, metal: true },
};

function seeded(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function canvasTexture(size, draw, color = true) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Ashlar blocks with mortar and grit, greyscale so the theme tints it.
// Ashlar blocks with mortar, chipped edges and weathering; greyscale so the theme tints it.
// Brightness doubles as height for the relief in the shader.
const stoneTexture = rnd => canvasTexture(1024, (g, s) => {
  g.fillStyle = '#2e2c2a'; g.fillRect(0, 0, s, s);
  const rows = 16, rh = s / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rnd() * 60;
    while (x < s) {
      const w = 56 + rnd() * 70, v = 150 + rnd() * 80, y = r * rh;
      for (const o of [0, -s, s]) {
        const gr = g.createLinearGradient(0, y, 0, y + rh);
        gr.addColorStop(0, `rgb(${v + 18 | 0},${v + 15 | 0},${v + 10 | 0})`); gr.addColorStop(1, `rgb(${v - 22 | 0},${v - 25 | 0},${v - 30 | 0})`);
        g.fillStyle = gr; g.beginPath();
        const x0 = x + o + 3, y0 = y + 3, x1 = x + o + w - 3, y1 = y + rh - 3, c = () => rnd() * 3;
        g.moveTo(x0 + c(), y0 + c()); g.lineTo(x1 - c(), y0 + c()); g.lineTo(x1 - c(), y1 - c()); g.lineTo(x0 + c(), y1 - c()); g.closePath(); g.fill();
      }
      x += w;
    }
  }
  for (let i = 0; i < 60000; i++) { const d = rnd() < 0.55; g.fillStyle = d ? `rgba(0,0,0,${0.08 + rnd() * 0.14})` : `rgba(255,255,255,${0.04 + rnd() * 0.07})`; g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 2.5, 1 + rnd() * 2.5); }
  for (let i = 0; i < 40; i++) { const x = rnd() * s, y = rnd() * s, r = 20 + rnd() * 80, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(20,16,12,${0.12 + rnd() * 0.12})`); gr.addColorStop(1, 'rgba(20,16,12,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
});
// Overlapping roof tiles, each darker at its lower lip.
const roofTexture = rnd => canvasTexture(512, (g, s) => {
  g.fillStyle = '#222'; g.fillRect(0, 0, s, s);
  const rows = 28, rh = s / rows;
  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * -9;
    while (x < s) {
      const w = 15 + rnd() * 6, v = 140 + rnd() * 100 | 0, grad = g.createLinearGradient(0, r * rh, 0, (r + 1) * rh);
      grad.addColorStop(0, `rgb(${v},${v},${v})`); grad.addColorStop(1, `rgb(${v * 0.45 | 0},${v * 0.45 | 0},${v * 0.45 | 0})`);
      g.fillStyle = grad; g.fillRect(x + 1, r * rh, w - 1.5, rh - 1); x += w;
    }
  }
});
const softDot = () => canvasTexture(64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
// World-space (triplanar) texturing so blocks keep one size on every tower, plus soot near the ground.
function triplanar(mat, tex, scale, bump = 0.9) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.tTri = { value: tex }; sh.uniforms.triScale = { value: scale }; sh.uniforms.triBump = { value: bump };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTriPos;\nvarying vec3 vTriN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTriPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvTriN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D tTri; uniform float triScale, triBump; varying vec3 vTriPos; varying vec3 vTriN;
        vec3 triPerturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDir) {
          vec3 sx = normalize(dFdx(surf_pos)), sy = normalize(dFdy(surf_pos));
          vec3 r1 = cross(sy, surf_norm), r2 = cross(surf_norm, sx);
          float det = dot(sx, r1) * faceDir;
          return normalize(abs(det) * surf_norm - sign(det) * (dHdxy.x * r1 + dHdxy.y * r2));
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 bw = pow(abs(vTriN), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
        vec3 tp = vTriPos * triScale;
        vec3 tri = texture2D(tTri, tp.zy).rgb * bw.x + texture2D(tTri, tp.xz).rgb * bw.y + texture2D(tTri, tp.xy).rgb * bw.z;
        float triH = dot(tri, vec3(0.333));
        diffuseColor.rgb *= tri * 1.35;
        diffuseColor.rgb *= mix(0.42, 1.0, smoothstep(0.0, 0.14, vTriPos.y));`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = triPerturb(-vViewPosition, normal, vec2(dFdx(triH), dFdy(triH)) * triBump, faceDirection);');
  };
  mat.customProgramCacheKey = () => `tri${scale}-${bump}`;
  return mat;
}


// The painting is a top-down map of one continent in a dark sea that reaches every edge of the image.
// The board sets it in an endless sea of the same colour (see endlessMap), so the map has no edge.
const MAP_EDGE = { x0: 0, x1: 1, y0: 0, y1: 1 }; // glow overlay fades out inside these image bounds
// Average linear sea colour along the painting's border, so the generated sea meets it seamlessly.
const SEA = [0.0044, 0.0157, 0.0229];

// Board material: the painting in the middle, its border dissolving over a band into an endless,
// slowly moving sea of the same colour; the far sea sinks into BG. mat.userData.sea.value is the clock.
function endlessMap(mat, w, h, bg, tint = 1) {
  const sea = { value: 0 }; mat.userData.sea = sea;
  const c = SEA.map(v => (v * tint).toFixed(5)).join(', ');
  const img = mat.map.image, texSize = new THREE.Vector2(img.width || 4096, img.height || 2304);
  mat.onBeforeCompile = sh => {
    sh.uniforms.bgTone = { value: new THREE.Color(bg) }; sh.uniforms.seaTime = sea; sh.uniforms.texSize = { value: texSize };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 bgTone;
uniform float seaTime;
uniform vec2 texSize;
// Catmull-Rom bicubic in 9 bilinear taps: on close zoom the painting stays smooth and keeps
// its edges instead of showing the bilinear texel grid.
vec4 sampleBicubic(sampler2D t, vec2 uv) {
  vec2 sp = uv * texSize, tp = floor(sp - 0.5) + 0.5, f = sp - tp;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2, t0 = (tp - 1.0) / texSize, t3 = (tp + 2.0) / texSize, t12 = (tp + w2 / w12) / texSize;
  vec4 r = vec4(0.0);
  r += texture2D(t, vec2(t0.x, t0.y)) * w0.x * w0.y + texture2D(t, vec2(t12.x, t0.y)) * w12.x * w0.y + texture2D(t, vec2(t3.x, t0.y)) * w3.x * w0.y;
  r += texture2D(t, vec2(t0.x, t12.y)) * w0.x * w12.y + texture2D(t, vec2(t12.x, t12.y)) * w12.x * w12.y + texture2D(t, vec2(t3.x, t12.y)) * w3.x * w12.y;
  r += texture2D(t, vec2(t0.x, t3.y)) * w0.x * w3.y + texture2D(t, vec2(t12.x, t3.y)) * w12.x * w3.y + texture2D(t, vec2(t3.x, t3.y)) * w3.x * w3.y;
  return max(r, 0.0);
}
const vec2 board = vec2(${w.toFixed(1)}, ${h.toFixed(1)});
const vec3 seaBase = vec3(${c});
float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + 1.0), f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return v; }`)
      .replace('#include <map_fragment>', `
  vec2 muv = clamp(vMapUv, 0.0, 1.0);
  // Texels per screen pixel: below 1 the painting is magnified (zoomed in).
  vec2 tpp = fwidth(vMapUv) * texSize; float mag = 1.0 - smoothstep(0.6, 1.1, max(tpp.x, tpp.y));
  vec4 sampledDiffuseColor = texture2D(map, muv);
  if (mag > 0.0) {
    vec4 cub = sampleBicubic(map, muv);
    // Fine brushed-paper grain, sub-texel, fading in only while magnified, so close-ups read
    // as painted texture rather than a smooth smear.
    vec2 gp = vMapUv * texSize * 3.0;
    float grain = (vnoise(gp) - 0.5) * 0.7 + (vnoise(gp * 2.3 + 7.0) - 0.5) * 0.3;
    cub.rgb *= 1.0 + grain * 0.07 * smoothstep(0.0, 0.6, mag) * (1.0 - smoothstep(0.98, 1.0, max(abs(vMapUv.x - 0.5), abs(vMapUv.y - 0.5)) * 2.0));
    sampledDiffuseColor = mix(sampledDiffuseColor, cub, mag);
  }
  diffuseColor *= sampledDiffuseColor;`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
{
  vec2 p = (vMapUv - 0.5) * board;                                   // world x, -z
  vec2 dd = abs(p) - board * 0.5;
  float out_ = length(max(dd, 0.0)), sd = out_ + min(max(dd.x, dd.y), 0.0); // signed: negative inside
  // Sea: the painting's own colour with a slow swell and a faint shimmer.
  float swell = fbm(p * 0.45 + vec2(seaTime * 0.025, seaTime * 0.012));
  float ripple = fbm(p * 2.6 - vec2(seaTime * 0.06, -seaTime * 0.04));
  vec3 seaCol = seaBase * (0.75 + 0.6 * swell) + seaBase * 1.6 * pow(ripple, 4.0);
  // The painting's border dissolves into that sea over a ragged band, so no straight edge shows.
  float n = fbm(p * 0.8) - 0.5;
  float inside = 1.0 - smoothstep(-1.1, -0.05, sd + n * 0.35);
  gl_FragColor.rgb = mix(seaCol, gl_FragColor.rgb, inside);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, bgTone, smoothstep(8.0, 28.0, out_));
}`);
  };
  mat.customProgramCacheKey = () => 'endless-sea-2';
  return mat;
}
function edgeFade(mat, to) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.fadeTo = { value: new THREE.Color(to) };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 fadeTo;
float mapEdge(vec2 uv) {
  vec2 p = vec2(uv.x, 1.0 - uv.y);
  vec2 lo = vec2(${MAP_EDGE.x0.toFixed(3)}, ${MAP_EDGE.y0.toFixed(3)}), hi = vec2(${MAP_EDGE.x1.toFixed(3)}, ${MAP_EDGE.y1.toFixed(3)});
  vec2 c = (lo + hi) * 0.5, h = (hi - lo) * 0.5 - 0.06;
  vec2 q = max(abs(p - c) - h, 0.0) * vec2(1.0, 0.5625);
  // Rounded, uneven falloff so the glow overlay never reaches the frame.
  float wob = 0.012 * sin(p.x * 23.0 + p.y * 9.0) + 0.009 * sin(p.y * 31.0 - p.x * 13.0) + 0.005 * sin((p.x + p.y) * 71.0);
  float e = smoothstep(0.0, 0.075, length(q) + wob);
  return 1.0 - e * e * (3.0 - 2.0 * e);
}`)
      // Before tone mapping and colour-space output, so the fade meets the floor colour exactly.
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
gl_FragColor.rgb = mix(fadeTo, gl_FragColor.rgb, mapEdge(vMapUv));`);
  };
  mat.customProgramCacheKey = () => `edge-${to}`;
  return mat;
}

export async function createWarTable(canvas, { days, route, assets, phone, calm = false }) {
  // Reduced motion: every tween lands at once (no camera glide, palace rise, rumble or grit),
  // and the ember, marching dashes and pointer parallax rest. Controls still work.
  const still = v => ({ ...v, duration: 0, delay: 0, stagger: 0 });
  const tween = calm ? { to: (t, v) => gsap.to(t, still(v)), fromTo: (t, a, b) => gsap.fromTo(t, a, still(b)), delayedCall: () => null } : gsap;
  const rnd = seeded(2027);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(BG);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = !phone;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env; scene.environmentIntensity = 0.3;

  const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 100);
  const loader = new THREE.TextureLoader();
  const load = url => new Promise((ok, no) => loader.load(url, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); ok(t); }, undefined, no));
  const hd = url => phone ? url : url.replace(/\.webp$/, '@2x.webp');
  // The map is what people zoom into: phones with a sharp screen and room for a 4096px texture get the full-size painting too.
  // Desktop GPUs that take 8K textures get the native 5120px AI upscale (@3x).
  const maxTex = renderer.capabilities.maxTextureSize;
  const mapHd = url => !phone && maxTex >= 8192 ? url.replace(/\.webp$/, '@3x.webp')
    : (!phone || (devicePixelRatio >= 2 && maxTex >= 4096)) ? url.replace(/\.webp$/, '@2x.webp') : url;
  const [tableTex, litTex] = await Promise.all([load(mapHd(assets.table)).catch(() => load(assets.table)), load(hd(assets.illuminated)).catch(() => load(assets.illuminated)).catch(() => null)]);
  const texStone = stoneTexture(rnd), texRoof = roofTexture(rnd), texDot = softDot();
  // Average map colour in a ring around a pin (map %), so a palace's base can take on its land's tone.
  const groundAt = (() => {
    const img = tableTex.image, cv = document.createElement('canvas'); cv.width = 256; cv.height = 144;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 256, 144);
    const px = g.getImageData(0, 0, 256, 144).data;
    return (x, y) => {
      let r = 0, gg = 0, b = 0, n = 0; const cx = x / 100 * 256, cy = y / 100 * 144;
      for (let a = 0; a < 24; a++) for (const rad of [5, 8, 11]) {
        const ix = Math.round(cx + Math.cos(a / 24 * 6.283) * rad), iy = Math.round(cy + Math.sin(a / 24 * 6.283) * rad * 0.8);
        if (ix < 0 || iy < 0 || ix >= 256 || iy >= 144) continue; const i = (iy * 256 + ix) * 4; r += px[i]; gg += px[i + 1]; b += px[i + 2]; n++;
      }
      return new THREE.Color().setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace);
    };
  })();
  const palaceTex = Object.fromEntries(await Promise.all(Object.entries(assets.palaces || {}).map(([t, url]) => load(hd(url)).catch(() => load(url)).catch(() => null).then(x => [t, x]))));

  // Post (desktop): 4x MSAA target and a light bloom so lit windows and candles glow.
  let composer = null, bloom = null;
  if (!phone) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.35, 0.9); composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  // Board: painted table, a shadow catcher on top, dark floor below. Palaces rise up through it.
  const TABLE = phone ? 0.8 : 1.05;
  const tableMat = endlessMap(new THREE.MeshBasicMaterial({ map: tableTex, toneMapped: false }), W, H, BG, TABLE);
  tableMat.color.setScalar(TABLE);
  // One big board; its UVs run past 0..1 at the painting's scale so the shader can draw sea beyond the map.
  const BOARD = 160, boardGeo = new THREE.PlaneGeometry(BOARD, BOARD), bp = boardGeo.attributes.position, buv = boardGeo.attributes.uv;
  for (let i = 0; i < bp.count; i++) buv.setXY(i, bp.getX(i) / W + 0.5, bp.getY(i) / H + 0.5);
  const table = new THREE.Mesh(boardGeo, tableMat);
  table.rotation.x = -Math.PI / 2; scene.add(table);
  const litMat = edgeFade(new THREE.MeshBasicMaterial({ map: litTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0x000000);
  if (litTex) { const lit = new THREE.Mesh(new THREE.PlaneGeometry(W, H), litMat); lit.rotation.x = -Math.PI / 2; lit.position.y = 0.002; scene.add(lit); }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.ShadowMaterial({ opacity: 0.55 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.004; shadow.receiveShadow = true; scene.add(shadow);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshBasicMaterial({ color: BG }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -3; scene.add(floor);

  scene.add(new THREE.HemisphereLight(0xffe2b8, 0x1a120c, 0.35));
  // Cool moonlight from behind outlines palaces against the dark room.
  const rim = new THREE.DirectionalLight(0x9fb4d6, 0.9); rim.position.set(3, 4, -9); scene.add(rim);
  const key = new THREE.DirectionalLight(0xffd59a, 2);
  key.position.set(-6, 10, -5); key.castShadow = !phone;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 6, bottom: -6, near: 1, far: 30 });
  key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; scene.add(key); scene.add(key.target);
  const KEY_OFFSET = new THREE.Vector3(-6, 10, -5);
  // Wide shadow frustum for the whole table, tight (4x sharper) around the raised palace.
  const aimShadow = c => {
    const b = c ? 2.6 : 9;
    key.target.position.set(c ? c.x : 0, 0, c ? c.z : 0); key.position.copy(key.target.position).add(KEY_OFFSET);
    Object.assign(key.shadow.camera, { left: -b, right: b, top: c ? b : 6, bottom: c ? -b : -6 }); key.shadow.camera.updateProjectionMatrix();
  };


  // Route: an old-map journey line. A flat ribbon follows the curve; its shader draws gold dashes
  // inside a dark ink border, reveals it up to routeU, and on the travelled leg (segA..segB) turns
  // the dashes bright and marches them toward the chosen kingdom (segDir).
  const curve = (() => {
    const n = route.match(/-?\d*\.?\d+/g).map(Number), path = new THREE.CurvePath(); let p = toWorld(n[0], n[1]);
    for (let i = 2; i + 5 < n.length; i += 6) { const e = toWorld(n[i + 4], n[i + 5]); path.add(new THREE.CubicBezierCurve3(p, toWorld(n[i], n[i + 1]), toWorld(n[i + 2], n[i + 3]), e)); p = e; }
    return path;
  })();
  const ROUTE_N = 900, ROUTE_W = 0.045, routeLen = curve.getLength();
  const routeGeo = (() => {
    const pos = new Float32Array((ROUTE_N + 1) * 6), uv = new Float32Array((ROUTE_N + 1) * 4), idx = [];
    const pt = new THREE.Vector3(), tan = new THREE.Vector3();
    for (let i = 0; i <= ROUTE_N; i++) {
      const u = i / ROUTE_N; curve.getPointAt(u, pt); curve.getTangentAt(u, tan);
      const sx = -tan.z, sz = tan.x, l = Math.hypot(sx, sz) || 1;
      pos.set([pt.x + sx / l * ROUTE_W, 0, pt.z + sz / l * ROUTE_W, pt.x - sx / l * ROUTE_W, 0, pt.z - sz / l * ROUTE_W], i * 6);
      uv.set([u * routeLen, 0, u * routeLen, 1], i * 4);
      if (i < ROUTE_N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  })();
  const routeMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { routeU: { value: 0 }, segA: { value: -1 }, segB: { value: -1 }, segDir: { value: 1 }, time: { value: 0 }, gold: { value: new THREE.Color(0xd9a650) }, hot: { value: new THREE.Color(0xffe6a8) }, ink: { value: new THREE.Color(0x1a110a) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float routeU, segA, segB, segDir, time; uniform vec3 gold, hot, ink; varying vec2 vUv;
      void main() {
        if (vUv.x > routeU) discard;
        float x = abs(vUv.y * 2.0 - 1.0), aa = fwidth(vUv.x) * 6.0 + 0.02;
        float seg = step(segA, vUv.x) * step(vUv.x, segB);
        float d = fract(vUv.x / 0.16 - seg * segDir * time * 1.6);
        float dash = smoothstep(0.0, aa, d) * (1.0 - smoothstep(0.55 - aa, 0.55, d));
        float border = 1.0 - smoothstep(0.82, 1.0, x), core = 1.0 - smoothstep(0.38, 0.55, x);
        vec3 fill = mix(gold * 0.85, hot * 1.35, seg);
        vec3 c = mix(ink, fill, core * dash);
        float a = border * mix(0.55, 0.95, core * dash) * mix(0.8, 1.0, seg);
        gl_FragColor = vec4(c, a);
      }`,
  });
  const routeMesh = new THREE.Mesh(routeGeo, routeMat);
  routeMesh.position.y = 0.008; routeMesh.renderOrder = 2; routeMesh.frustumCulled = false; scene.add(routeMesh);
  const routeState = { p: 0 };
  const applyRoute = () => { routeMat.uniforms.routeU.value = routeState.p * routeLen; };
  applyRoute();
  // Where each kingdom lies along the road (0..1), for the active leg and the lanterns.
  const routeAt = (() => { const pts = Array.from({ length: 801 }, (_, i) => curve.getPointAt(i / 800)); return c => { let best = 0, bd = Infinity; pts.forEach((p, i) => { const dd = p.distanceToSquared(c); if (dd < bd) { bd = dd; best = i; } }); return best / 800; }; })();

  // Particles: one pool for embers and dust bursts (additive, colour fades with life).
  const POOL = phone ? 260 : 600;
  const pPos = new Float32Array(POOL * 3).fill(-50), pCol = new Float32Array(POOL * 3), pVel = new Float32Array(POOL * 3), pBase = new Float32Array(POOL * 3);
  const pLife = new Float32Array(POOL), pMax = new Float32Array(POOL).fill(1), pDrag = new Float32Array(POOL), pGrav = new Float32Array(POOL), pPhase = new Float32Array(POOL);
  const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const sparks = new THREE.Points(pGeo, new THREE.PointsMaterial({ map: texDot, size: 0.045, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  sparks.frustumCulled = false; scene.add(sparks);
  let pNext = 0;
  function spawn(x, y, z, vx, vy, vz, life, r, g, b, drag = 0.98, grav = 0) {
    const i = pNext; pNext = (pNext + 1) % POOL;
    pPos.set([x, y, z], i * 3); pVel.set([vx, vy, vz], i * 3); pBase.set([r, g, b], i * 3);
    pLife[i] = pMax[i] = life; pDrag[i] = drag; pGrav[i] = grav; pPhase[i] = rnd() * 6.28;
  }

  // ---- Palaces ----
  const P = 2, ACCENT = 0xffc26a;
  const lampDark = new THREE.MeshStandardMaterial({ color: 0x0b0806, roughness: 0.9 });
  const flagGeo = new THREE.PlaneGeometry(0.1, 0.06, 4, 1).translate(0.05, 0, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a2c1e, roughness: 0.6, metalness: 0.4 });
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const cyl = (rt, rb, h, x, y, z, seg = 14) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);

  function buildPalace(d) {
    const st = STYLES[d.theme] || STYLES.gold, pg = new THREE.Group(); pg.scale.setScalar(P);
    const stone = triplanar(new THREE.MeshStandardMaterial({ color: st.stone, roughness: 0.9, metalness: 0 }), texStone, 7 / P * 1.3);
    const roofMat = triplanar(new THREE.MeshStandardMaterial({ color: st.roof, roughness: st.metal ? 0.4 : 0.75, metalness: st.metal ? 0.75 : 0.05 }), texRoof, 9 / P * 1.3);
    const risers = [], flags = [], events = [];
    const add = (parts, mat, parent) => { if (!parts.length) return; const m = new THREE.Mesh(mergeGeometries(parts), mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    // Each riser owns its window material, so lights can come on piece by piece.
    const riser = (x, z, h, top, rad, ev) => {
      const r = new THREE.Group(); r.position.set(x, -h, z);
      r.userData = { grow: 0, h, y0: 0, on: 0, hl: 0, top, rad, ev, lamp: new THREE.MeshStandardMaterial({ color: 0x140c06, emissive: st.lamp, emissiveIntensity: 0 }) };
      pg.add(r); risers.push(r); if (ev !== undefined) events.push(r); return r;
    };

    const ring = (r, y, n, m) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return new THREE.BoxGeometry(m, m * 1.2, m * 0.8).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * r, y + m * 0.6, Math.sin(a) * r); });
    const rect = (w, dp, y, m) => { const out = [], nx = Math.max(2, Math.round(w / (m * 2.2))), nz = Math.max(2, Math.round(dp / (m * 2.2))); for (let i = 0; i <= nx; i++) { const x = -w / 2 + i * w / nx; out.push(box(m, m * 1.2, m, x, y + m * 0.6, -dp / 2), box(m, m * 1.2, m, x, y + m * 0.6, dp / 2)); } for (let j = 1; j < nz; j++) { const z = -dp / 2 + j * dp / nz; out.push(box(m, m * 1.2, m, -w / 2, y + m * 0.6, z), box(m, m * 1.2, m, w / 2, y + m * 0.6, z)); } return out; };
    const roofH = r => ({ spire: r * 5.2, spike: r * 3.2, dome: r * 2.2 }[st.roof2] || r * 2.8);
    const roof = (r, y) => {
      if (st.roof2 === 'dome') return [new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.25, 1).translate(0, y, 0), cyl(0, r * 0.18, r * 0.95, 0, y + r * 1.25 + r * 0.47, 0, 8)];
      if (st.roof2 === 'spire') return [cyl(0, r, r * 5.2, 0, y + r * 2.6, 0, 12)];
      if (st.roof2 === 'spike') return [cyl(0, r * 1.05, r * 3.2, 0, y + r * 1.6, 0, 6)];
      return [cyl(0, r * 1.1, r * 2.8, 0, y + r * 1.4, 0, 14)];
    };
    const slits = (r, h, n) => { const lit = [], dark = []; for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, y = h * (0.3 + rnd() * 0.55); (rnd() < 0.65 ? lit : dark).push(box(0.012, 0.03, 0.012, 0, y, r).rotateY(a)); } return { lit, dark }; };
    const hoist = (t, top) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.12, 4).translate(0, 0.06, 0), poleMat); pole.position.y = top; t.add(pole);
      const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ color: d.accent, side: THREE.DoubleSide, roughness: 0.85 }));
      flag.userData = { low: top + 0.02, high: top + 0.09, up: 0 }; flag.position.y = flag.userData.low; flag.scale.set(0.001, 1, 1); t.add(flag); flags.push(flag);
    };
    // Round tower: battered base, string course, corbelled parapet, merlons, themed roof.
    const tower = (x, z, h, r, ev) => {
      const top = h + roofH(r * 1.1), t = riser(x, z, top, top, r * 1.3, ev);
      add([cyl(r * 1.1, r * 1.32, h * 0.14, 0, h * 0.07, 0), cyl(r, r * 1.06, h, 0, h / 2, 0), cyl(r * 1.05, r * 1.05, 0.007, 0, h * 0.5, 0), cyl(r * 1.2, r * 1.01, 0.03, 0, h - 0.012, 0), cyl(r * 1.2, r * 1.2, 0.012, 0, h + 0.006, 0), ...ring(r * 1.13, h + 0.012, 10, r * 0.3)], stone, t);
      add(roof(r * 1.1, h + 0.012), roofMat, t);
      const s = slits(r, h, 7); add(s.lit, t.userData.lamp, t); add(s.dark, lampDark, t);
      return { t, top };
    };

    // Towers stand for events: longest event = keep, the rest = corner towers.
    const order = d.restDay ? [] : d.events.map((e, i) => ({ i, h: hours(e.time) })).sort((a, b) => b.h - a.h);
    const keepH = d.restDay ? 0.4 : Math.min(1.15, 0.48 + 0.08 * order[0].h);
    const corners = [0, 1, 2, 3].map(i => ({ ev: order[i + 1]?.i, h: d.restDay ? 0.24 + (i % 2) * 0.05 : order[i + 1] ? Math.min(0.75, 0.3 + 0.06 * order[i + 1].h) : 0.24 }));
    const S = 0.3, WH = 0.12, WT = 0.05, cr = st.slender ? 0.05 : 0.062;

    // Curtain wall, outer merlons, gatehouse with two drum towers and a dark arch.
    const walls = riser(0, 0, WH + 0.2, WH + 0.1, 0), wall = [];
    for (const [x, z, ry] of [[0, -S, 0], [0, S, 0], [-S, 0, Math.PI / 2], [S, 0, Math.PI / 2]]) {
      wall.push(box(S * 2, WH, WT, 0, WH / 2, 0).rotateY(ry).translate(x, 0, z), box(S * 2, 0.02, WT * 1.15, 0, 0.01, 0).rotateY(ry).translate(x, 0, z));
      for (let i = -6; i <= 6; i++) wall.push(box(0.022, 0.026, 0.014, i * S / 6.5, WH + 0.013, WT / 2 - 0.007).rotateY(ry + (z > 0 || x > 0 ? 0 : Math.PI)).translate(x, 0, z));
    }
    for (const sx of [-1, 1]) wall.push(cyl(0.045, 0.052, WH + 0.08, sx * 0.07, (WH + 0.08) / 2, S + 0.01), ...ring(0.042, WH + 0.08, 7, 0.018).map(g => g.translate(sx * 0.07, 0, S + 0.01)));
    wall.push(box(0.1, WH + 0.04, WT * 1.4, 0, (WH + 0.04) / 2, S), ...rect(0.1, WT * 1.4, WH + 0.04, 0.016).map(g => g.translate(0, 0, S)));
    add(wall, stone, walls);
    add([box(0.05, 0.075, 0.02, 0, 0.0375, S + 0.03), cyl(0.025, 0.025, 0.02, 0, 0.075, S + 0.03, 10).rotateX(Math.PI / 2)], lampDark, walls);
    add([box(0.03, 0.05, 0.004, 0, 0.03, S + 0.041)], walls.userData.lamp, walls);
    for (const sx of [-1, 1]) add(roof(0.05, WH + 0.08).map(g => g.translate(sx * 0.07, 0, S + 0.01)), roofMat, walls);

    // Great hall with a gabled roof and a row of tall windows.
    const hallW = d.restDay ? 0.3 : 0.28, hallD = 0.17, hallH = d.restDay ? 0.16 : 0.2, hz = 0.06;
    const hall = riser(0, hz, hallH + hallD * 0.4, hallH + hallD * 0.4, 0.15);
    add([box(hallW, hallH, hallD, 0, hallH / 2, 0), box(hallW + 0.02, 0.015, hallD + 0.02, 0, 0.0075, 0)], stone, hall);
    add([box(hallW + 0.02, hallD * 0.72, hallD * 0.72, 0, hallH, 0).rotateX(Math.PI / 4)], roofMat, hall);
    add([-0.09, -0.045, 0, 0.045, 0.09].map(x => box(0.018, 0.055, 0.01, x, hallH * 0.55, hallD / 2 + 0.002)), hall.userData.lamp, hall);

    // Keep: square, battered, crenellated, with a banner on its roof.
    const kz = -0.13, kw = 0.13, kTop = keepH + roofH(0.07), keep = riser(0, kz, kTop + 0.05, kTop, 0.12, order[0]?.i);
    add([box(kw * 1.25, keepH * 0.12, kw * 1.25, 0, keepH * 0.06, 0), box(kw, keepH, kw, 0, keepH / 2, 0), box(kw * 1.18, 0.03, kw * 1.18, 0, keepH - 0.005, 0), ...rect(kw * 1.12, kw * 1.12, keepH + 0.01, 0.02),
      ...[-1, 1].flatMap(sx => [-1, 1].map(sz => box(0.018, keepH * 0.9, 0.018, sx * kw * 0.5, keepH * 0.45, sz * kw * 0.5)))], stone, keep);
    add(roof(0.07, keepH + 0.02), roofMat, keep);
    const ks = { lit: [], dark: [] };
    for (let l = 0; l < 4; l++) for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) (rnd() < 0.6 ? ks.lit : ks.dark).push(box(0.016, 0.034, 0.01, 0, keepH * (0.3 + l * 0.15), kw / 2 + 0.002).rotateY(a));
    add(ks.lit, keep.userData.lamp, keep); add(ks.dark, lampDark, keep);
    hoist(keep, kTop);

    corners.forEach(({ ev, h }, i) => { const { t, top } = tower(i % 2 ? S : -S, i < 2 ? -S : S, h, cr, ev); if (i >= 2) hoist(t, top); });
    if (!d.restDay && d.events.length >= 4) for (const sx of [-1, 1]) tower(sx * S, 0, Math.min(corners[0].h, corners[1].h) * 0.8, cr * 0.85);

    // Gardens around the Reach's palace.
    if (d.restDay) {
      const leaf = new THREE.MeshStandardMaterial({ color: 0x3e5a2c, roughness: 0.9 }), bark = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 });
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (1.08 + i / 8 * 0.84), r = 0.43 + (i % 2) * 0.05, s = 0.8 + rnd() * 0.5, t = riser(Math.cos(a) * r, Math.sin(a) * r, 0.2 * s, 0.2 * s, 0.05);
        add([cyl(0.008, 0.01, 0.06 * s, 0, 0.03 * s, 0, 5)], bark, t);
        add(i % 3 ? [new THREE.SphereGeometry(0.045 * s, 10, 8).translate(0, 0.09 * s, 0)] : [cyl(0, 0.04 * s, 0.16 * s, 0, 0.13 * s, 0, 8)], leaf, t);
      }
    }
    events.forEach(r => r.traverse(o => { if (o.isMesh) o.userData.ev = r.userData.ev; }));
    // Painted palace: the built towers stay as invisible anchors (picking, event labels, focus ring)
    // and a painting of the kingdom's palace stands on the map, rising up through it with the rest.
    const art = palaceTex[d.theme];
    if (!art) return { pg, risers, flags, events, top: (kTop + 0.1) * P };
    const hidden = new THREE.MeshBasicMaterial({ visible: false });
    pg.traverse(o => { if (o.isMesh) { o.material = hidden; o.castShadow = o.receiveShadow = false; } });
    const PH = 1.3, img = art.image, aspect = img.width / img.height;
    const painted = riser(0, 0, PH, PH, 0);
    // The base takes on the colour of the land under it and dissolves into the map with a ragged
    // edge; the whole painting is toned down a touch to the map's exposure.
    const artMat = new THREE.SpriteMaterial({ map: art, transparent: true, alphaTest: 0.02, depthWrite: false });
    artMat.color.setScalar(0.9);
    const soil = groundAt(d.pin.x, d.pin.y);
    // Casterly Rock's art is buildings only, standing straight on the map's own ground: no fade.
    const groundless = d.theme === 'gold';
    if (!groundless) artMat.onBeforeCompile = sh => {
      sh.uniforms.soil = { value: soil };
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 soil;')
        .replace('#include <map_fragment>', `#include <map_fragment>
  { float y = vMapUv.y, rag = 0.035 * fract(sin(vMapUv.x * 91.7) * 437.58) + 0.02 * sin(vMapUv.x * 23.0);
    diffuseColor.rgb = mix(soil * 1.05, diffuseColor.rgb, 0.45 + 0.55 * smoothstep(0.02, 0.3, y));
    diffuseColor.a *= smoothstep(0.0, 0.16, y - rag); }`);
    };
    artMat.customProgramCacheKey = () => groundless ? 'palace-flat' : 'palace-art';
    const sprite = new THREE.Sprite(artMat);
    risers.unshift(risers.pop());
    sprite.center.set(0.5, 0.035); sprite.scale.set(PH * aspect, PH, 1); sprite.renderOrder = 3; painted.add(sprite);
    // Soft contact shadow where the painting meets the map.
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texDot, color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false }));
    sh.position.y = 0.004; sh.renderOrder = 1; painted.add(sh);
    return { pg, risers, flags, events, top: PH * 0.92 * P };
  }

  const clusters = new Map(), pickables = [];
  const hitGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.6, 12).translate(0, 0.3, 0), hitMat = new THREE.MeshBasicMaterial({ visible: false });
  days.forEach(d => {
    const c = toWorld(d.pin.x, d.pin.y), g = new THREE.Group(); g.position.copy(c); scene.add(g);
    const p = buildPalace(d); g.add(p.pg);
    const hit = new THREE.Mesh(hitGeo, hitMat); hit.userData.day = d.id; g.add(hit); pickables.push(hit);
    clusters.set(d.id, { d, g, c, ...p, up: false, anchor: { v: 0 }, focus: { v: 0 }, rumble: { v: 0 } });
  });
  // Warm courtyard glow for the raised palace, and a soft ring that marks a focused tower.
  const court = new THREE.PointLight(0xffb36a, 0, 4, 1.6); scene.add(court);
  const courtState = { v: 0 };
  const mark = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  mark.position.y = 0.012; scene.add(mark);

  // An ember travels the lit leg of the road toward the chosen kingdom, again and again.
  const trail = new THREE.Group();
  const trailGeometry = new THREE.SphereGeometry(0.02, 12, 8);
  const trailMaterial = new THREE.MeshBasicMaterial({ color: 0xffe2a8, toneMapped: false });
  const ember = new THREE.Mesh(trailGeometry, trailMaterial);
  const emberGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: texDot, color: 0xffb35a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 }));
  emberGlow.scale.setScalar(0.32); trail.add(ember, emberGlow);
  const leg = { from: 0, to: 0 };
  trail.visible = false;
  scene.add(trail);
  const dayMark = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.76, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false })
  );
  dayMark.position.y = 0.025;
  // Hidden: the painted palace marks the chosen kingdom; a ground ring would cut across its rock base.
  dayMark.visible = false;
  scene.add(dayMark);

  // Camera rig: tweened target + spherical offset; arcs up between kingdoms; small pointer parallax.
  const rig = { tx: 0, ty: 0, tz: 0.3, tilt: 0.5, dist: 17, yaw: 0 }, parallax = { x: 0, y: 0, cx: 0, cy: 0 };
  let aspect = 16 / 9, activeId = null, hoverId = null, focusEv = null, rigTween;
  // Target insets (px) of page UI over the canvas; the palace is framed in the space left over.
  const insetTo = { top: 0, right: 0, bottom: 0 };
  // A palace is taller than wide, so a portrait screen frames it without backing off for width.
  // Back off further by the share of the canvas height that page UI covers, so the spires clear the header.
  const fit = () => {
    const w = canvas.clientWidth || 16, h = canvas.clientHeight || 9;
    const fh = h - insetTo.top - insetTo.bottom, fw = w - insetTo.right;
    if (fh < h * 0.3 || fw < w * 0.3) return aspect < 1 ? 1.25 : Math.max(1, 1.5 / aspect);
    const a = fw / fh, base = a < 1 ? 1.25 : Math.max(1, 1.5 / a);
    return base * (h / fh) * 1.08;
  };
  // Portrait screens crop the table's sides (drag to pan) rather than shrinking it to a strip.
  const overview = () => ({ tx: 0, ty: 0, tz: 0.25, tilt: aspect < 1 ? 0.42 : 0.56, dist: 12.4 * Math.max(1, 1.78 / aspect) ** (aspect < 1 ? 0.55 : 1), yaw: 0 });
  const focusOn = id => { const k = clusters.get(id); return { tx: k.c.x, ty: k.top * 0.42, tz: k.c.z + (phone ? 0.4 : 0.05), tilt: 0.84, dist: (2.8 + k.top * 1.6) * fit(), yaw: (k.c.x / W) * 0.35 }; };
  Object.assign(rig, overview(), { dist: overview().dist * 1.18, tilt: 0.3 });
  const moveRig = (to, duration = 1.8, arc = 0) => {
    rigTween?.kill(); const from = { ...rig }, prog = { p: 0 };
    rigTween = tween.to(prog, { p: 1, duration, ease: 'power2.inOut', onUpdate: () => {
      const p = prog.p, lift = Math.sin(p * Math.PI);
      for (const key of Object.keys(to)) rig[key] = from[key] + (to[key] - from[key]) * p;
      rig.dist += lift * arc; rig.tilt -= lift * Math.min(0.25, arc * 0.05);
    } });
  };
  // User zoom (wheel, pinch, buttons) on top of the rig: a distance factor plus a pan that
  // keeps the point under the cursor in place. Both ease toward their targets each frame.
  const ZOOM_IN = 0.42, ZOOM_OUT = 1.22;
  const zoom = { v: 1, to: 1 }, pan = { x: 0, z: 0, tx: 0, tz: 0 };
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3();
  function zoomAt(f, nx = 0, ny = 0) {
    const old = zoom.to, next = Math.min(ZOOM_OUT, Math.max(ZOOM_IN, old * f));
    if (Math.abs(next - old) < 1e-4) return false;
    plane.constant = -rig.ty; ndc.set(nx, ny); ray.setFromCamera(ndc, camera);
    if (ray.ray.intersectPlane(plane, hitP)) {
      const k = 1 - next / old, cx = rig.tx + pan.tx, cz = rig.tz + pan.tz;
      pan.tx += (hitP.x - cx) * k; pan.tz += (hitP.z - cz) * k;
      if (next >= 0.999) { pan.tx *= 0.5; pan.tz *= 0.5; }
      clampPan();
    }
    zoom.to = next; clampPan(); syncTouch(); return true;
  }
  // Keep the view on the table: the centre may move only as far as the visible area allows
  // (none at full view), but never fights the rig's own target (a palace near an edge).
  const clampPan = () => { Object.assign(pan, clampPanTo({ rig, pan, dist: rig.dist * zoom.to, fov: camera.fov, aspect, W, H })); };
  // Touch: one finger scrolls the page until the map is zoomed in, then it pans the map.
  const syncTouch = () => { canvas.style.touchAction = zoom.to < 0.97 ? 'none' : 'pan-y'; };
  const resetZoom = () => { zoom.to = 1; pan.tx = pan.tz = 0; syncTouch(); };
  // Before a scripted camera move, fold the user's zoom and pan into the rig so the move
  // starts exactly where the view is and glides as one motion.
  const bakeZoom = () => {
    rig.dist *= zoom.v; rig.tx += pan.x; rig.tz += pan.z;
    zoom.v = zoom.to = 1; pan.x = pan.tx = pan.z = pan.tz = 0; syncTouch();
  };
  // Screen insets (px) covered by page UI; the view shifts so the scene centres in what is left.
  const inset = { top: 0, right: 0, bottom: 0 };
  let insetTween;
  const setInset = (to = {}) => {
    const next = { top: to.top || 0, right: to.right || 0, bottom: to.bottom || 0 };
    const moved = next.top !== insetTo.top || next.right !== insetTo.right || next.bottom !== insetTo.bottom;
    Object.assign(insetTo, next);
    insetTween?.kill(); insetTween = tween.to(inset, { ...next, duration: 0.9, ease: 'power3.inOut' });
    // A palace already in view re-frames for the new free space (e.g. the side panel opening on resize).
    if (moved && activeId && !rigTween?.isActive()) { bakeZoom(); moveRig(focusOn(activeId), 0.9); }
  };
  const applyInset = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const ox = inset.right / 2, oy = (inset.bottom - inset.top) / 2;
    if (Math.abs(ox) + Math.abs(oy) < 0.5) { if (camera.view?.enabled) camera.clearViewOffset(); return; }
    camera.setViewOffset(w, h, ox, oy, w, h);
  };
  const placeCamera = () => {
    const ov = !activeId, px = parallax.cx * (ov ? 0.35 : 0.12), py = parallax.cy * (ov ? 0.2 : 0.08), sy = Math.cos(rig.tilt), sh = Math.sin(rig.tilt);
    const d = rig.dist * zoom.v, tx = rig.tx + pan.x, tz = rig.tz + pan.z;
    camera.position.set(tx + Math.sin(rig.yaw) * sh * d + px, rig.ty + sy * d, tz + Math.cos(rig.yaw) * sh * d + py);
    camera.lookAt(tx + px * 0.4, rig.ty, tz + py * 0.4);
  };

  // Rising: each part pushes up through the map with a small settle and dust; then lights
  // come on piece by piece and the banners are hoisted. Lowering reverses it quickly.
  function raise(k, delay = 0) {
    if (k.up) return; k.up = true;
    const us = k.risers.map(r => r.userData);
    gsap.killTweensOf(us); gsap.killTweensOf(k.flags.map(f => f.userData));
    tween.to(us, { grow: 1, duration: 2.1, ease: 'power3.out', stagger: 0.09, delay });
    tween.fromTo(k.rumble, { v: 1 }, { v: 0, duration: 2.4, ease: 'power2.in', delay });
    tween.delayedCall(delay, rumble);
    tween.to(us, { on: 1, duration: 0.5, ease: 'power1.in', stagger: { each: 0.12, from: 'random' }, delay: delay + 1.7 });
    tween.to(k.flags.map(f => f.userData), { up: 1, duration: 1.1, ease: 'power2.out', stagger: 0.15, delay: delay + 2.1 });
    tween.to(k.anchor, { v: 1, duration: 1, delay, ease: 'power2.inOut' });
    tween.delayedCall(delay + 0.1, () => {
      for (let i = 0; i < (phone ? 30 : 80); i++) { const a = rnd() * 6.28, r = (0.32 + rnd() * 0.12) * P; spawn(k.c.x + Math.cos(a) * r, 0.02, k.c.z + Math.sin(a) * r, Math.cos(a) * (0.1 + rnd() * 0.35), 0.2 + rnd() * 0.5, Math.sin(a) * (0.1 + rnd() * 0.35), 0.8 + rnd() * 0.6, 0.26, 0.2, 0.14, 0.97, -1.6); }
    });
  }
  function lower(k) {
    if (!k.up) return; k.up = false;
    const us = k.risers.map(r => r.userData);
    gsap.killTweensOf(us); gsap.killTweensOf(k.flags.map(f => f.userData));
    tween.to(us, { on: 0, hl: 0, duration: 0.25 });
    tween.to(k.flags.map(f => f.userData), { up: 0, duration: 0.3 });
    tween.to([...us].reverse(), { grow: 0, duration: 0.8, ease: 'power2.in', stagger: 0.03, delay: 0.1 });
    tween.fromTo(k.rumble, { v: 0.6 }, { v: 0, duration: 1.1, delay: 0.1 });
    tween.to(k.anchor, { v: 0, duration: 0.7, ease: 'power2.inOut' });
  }
  let built = false;
  function build(fast) {
    if (built) return; built = true;
    tween.to(routeState, { p: 1, duration: fast ? 1.2 : 2.8, ease: 'power1.inOut', onUpdate: applyRoute });
    moveRig(activeId ? focusOn(activeId) : overview(), fast ? 1.4 : 2.6);
  }
  function setActive(id) {
    if (id === activeId) return;
    const prev = activeId && clusters.get(activeId); activeId = id && clusters.has(id) ? id : null;
    setFocusEvent(null); bakeZoom();
    if (prev) lower(prev);
    tween.to(tableMat.color, { r: TABLE * (activeId ? 0.82 : 1), g: TABLE * (activeId ? 0.82 : 1), b: TABLE * (activeId ? 0.82 : 1), duration: 0.8 });
    tween.to(litMat, { opacity: activeId ? 0.14 : 0, duration: 1 });
    tween.to(courtState, { v: 0, duration: 0.3 });
    if (!activeId) { gsap.killTweensOf(dayMark.material); dayMark.material.opacity = 0; trail.visible = false; routeMat.uniforms.segA.value = routeMat.uniforms.segB.value = -1; aimShadow(null); moveRig(overview(), 1.6); return; }
    const k = clusters.get(activeId); aimShadow(k.c);
    trail.visible = true;
    dayMark.position.set(k.c.x, 0.025, k.c.z);
    dayMark.material.color.set(k.d.accent);
    gsap.killTweensOf(dayMark.material);
    dayMark.material.opacity = 0;
    // The leg of road from the last kingdom (or a short run-in) lights up; the ember walks it.
    const uTo = routeAt(k.c), uFrom = prev ? routeAt(prev.c) : Math.max(0, uTo - 0.12), lo = Math.min(uFrom, uTo), hi = Math.max(uFrom, uTo);
    routeMat.uniforms.segA.value = lo * routeLen; routeMat.uniforms.segB.value = hi * routeLen; routeMat.uniforms.segDir.value = uTo >= uFrom ? 1 : -1;
    const near = 0.5 * P / routeLen; leg.from = uFrom; leg.to = uTo + (uFrom < uTo ? -near : near);
    tween.to(dayMark.material, { opacity: 0.9, duration: 0.3, delay: 0.55 });
    const hop = prev ? Math.min(6, prev.c.distanceTo(k.c) * 0.7 + 1.5) : 0;
    moveRig(focusOn(activeId), prev ? 2.1 : 1.8, hop);
    raise(k, prev ? 0.9 : 0.5);
    tween.to(courtState, { v: 1, duration: 1.4, delay: prev ? 2.6 : 2.2 });
  }
  function setHover(id) { hoverId = id; }
  function setFocusEvent(i) {
    focusEv = i ?? null; const k = activeId && clusters.get(activeId); if (!k) return;
    tween.to(k.focus, { v: focusEv === null ? 0 : 1, duration: 0.35 });
    k.events.forEach(r => tween.to(r.userData, { hl: r.userData.ev === focusEv ? 1 : 0, duration: 0.35 }));
  }

  // Pointer: parallax, picking kingdoms in the overview, and towers once a palace is up.
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let onSwipe = () => {}, onPick = () => {}, onHover = () => {}, onEventHover = () => {}, onEventPick = () => {}, pickHover = null, evHover = null;
  const aim = e => { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); };
  const pickTower = () => { const k = activeId && clusters.get(activeId); if (!k || !k.up) return null; const meshes = []; k.events.forEach(r => r.traverse(o => o.isMesh && meshes.push(o))); return ray.intersectObjects(meshes, false)[0]?.object.userData.ev ?? null; };
  const pickDay = () => ray.intersectObjects(pickables, false)[0]?.object.userData.day || null;
  const move = e => {
    if (!calm) { const r = canvas.getBoundingClientRect(); parallax.x = ((e.clientX - r.left) / r.width - 0.5) * 2; parallax.y = ((e.clientY - r.top) / r.height - 0.5) * 2; }
    aim(e); const ev = pickTower(), id = ev === null && !activeId ? pickDay() : null;
    if (ev !== evHover) { evHover = ev; onEventHover(ev); }
    if (id !== pickHover) { pickHover = id; onHover(id); }
    if (!drag.moved || drag.id === null) canvas.style.cursor = ev !== null || id ? 'pointer' : 'grab';
  };
  const leave = () => { parallax.x = parallax.y = 0; if (pickHover) { pickHover = null; onHover(null); } if (evHover !== null) { evHover = null; onEventHover(null); } canvas.style.cursor = ''; };
  // Drag to pan: the table point under the pointer stays under it; a flick carries on briefly.
  const hitAt = (x, y, out) => { const r = canvas.getBoundingClientRect(); plane.constant = -rig.ty; ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.ray.intersectPlane(plane, out); };
  const drag = { id: null, x: 0, y: 0, sx: 0, sy: 0, moved: false, vx: 0, vz: 0, t: 0 }, hA = new THREE.Vector3(), hB = new THREE.Vector3();
  const dDown = e => {
    if (e.button !== 0 || drag.id !== null) return;
    Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, vx: 0, vz: 0, t: performance.now() });
  };
  const dMove = e => {
    if (e.pointerId !== drag.id || touches.size > 1) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return;
      drag.moved = true; canvas.setPointerCapture?.(e.pointerId); canvas.style.cursor = 'grabbing'; mapEl()?.classList.add('is-panning');
    }
    if (hitAt(drag.x, drag.y, hA) && hitAt(e.clientX, e.clientY, hB)) {
      const dx = hA.x - hB.x, dz = hA.z - hB.z, now = performance.now(), ms = Math.max(8, now - drag.t);
      pan.tx += dx; pan.tz += dz; const bx = pan.tx, bz = pan.tz; clampPan();
      pan.x += dx - (bx - pan.tx); pan.z += dz - (bz - pan.tz);
      drag.vx = drag.vx * 0.6 + (dx / ms) * 0.4; drag.vz = drag.vz * 0.6 + (dz / ms) * 0.4; drag.t = now;
    }
    drag.x = e.clientX; drag.y = e.clientY;
  };
  const dUp = e => {
    if (e.pointerId !== drag.id) return;
    if (drag.moved) {
      if (performance.now() - drag.t < 80) { pan.tx += drag.vx * 140; pan.tz += drag.vz * 140; clampPan(); }
      canvas.style.cursor = ''; mapEl()?.classList.remove('is-panning'); suppressClick = true; setTimeout(() => { suppressClick = false; }, 0);
      // Palace view at full zoom: a horizontal swipe travels to the next or previous kingdom.
      const sx = e.clientX - drag.sx, sy = e.clientY - drag.sy;
      if (activeId && zoom.to >= 0.97 && Math.abs(sx) > 60 && Math.abs(sx) > Math.abs(sy) * 1.4) onSwipe(sx < 0 ? 1 : -1);
    }
    drag.id = null;
  };
  let suppressClick = false;
  const mapEl = () => canvas.parentElement;
  canvas.addEventListener('pointerdown', dDown); canvas.addEventListener('pointermove', dMove);
  canvas.addEventListener('pointerup', dUp); canvas.addEventListener('pointercancel', dUp);
  syncTouch();
  const click = e => { if (suppressClick) return; aim(e); const ev = pickTower(); if (ev !== null) return onEventPick(ev); const id = pickDay(); if (id && id !== activeId) onPick(id); };
  if (!phone) { canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerleave', leave); }
  canvas.addEventListener('click', click);
  // Double-click or double-tap zooms toward that point; at full zoom it zooms back out.
  const zoomHere = (x, y) => {
    if (zoom.to <= ZOOM_IN + 1e-3) { resetZoom(); return; }
    const r = canvas.getBoundingClientRect(); zoomAt(0.6, ((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  };
  let lastPointer = 'mouse', tap = null, lastTap = null;
  const dbl = e => { if (lastPointer !== 'touch') zoomHere(e.clientX, e.clientY); };
  const tapDown = e => { lastPointer = e.pointerType; if (e.pointerType === 'touch' && e.isPrimary) tap = { x: e.clientX, y: e.clientY }; };
  const tapUp = e => {
    if (e.pointerType !== 'touch' || !tap || touches.size > 1) { tap = null; return; }
    const still = Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10, now = performance.now(); tap = null;
    if (!still) { lastTap = null; return; }
    if (lastTap && now - lastTap.t < 300 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 24) { lastTap = null; zoomHere(e.clientX, e.clientY); }
    else lastTap = { x: e.clientX, y: e.clientY, t: now };
  };
  canvas.addEventListener('dblclick', dbl); canvas.addEventListener('pointerdown', tapDown); canvas.addEventListener('pointerup', tapUp);

  // Wheel zooms toward the cursor; at either limit the wheel scrolls the page as usual.
  const wheel = e => {
    const r = canvas.getBoundingClientRect(), dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    if (zoomAt(Math.exp(Math.max(-120, Math.min(120, dy)) * 0.0022), ((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)) { e.preventDefault(); e.stopPropagation(); }
  };
  canvas.addEventListener('wheel', wheel, { passive: false });
  // Two-finger pinch on touch screens.
  const touches = new Map(); let pinchDist = 0;
  const pinchSpan = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const tDown = e => { if (e.pointerType !== 'touch') return; touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size === 2) { pinchDist = pinchSpan(); drag.id = null; } };
  const tMove = e => {
    if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size !== 2 || !pinchDist) return;
    const d = pinchSpan(), [a, b] = [...touches.values()], r = canvas.getBoundingClientRect();
    zoomAt(pinchDist / d, (((a.x + b.x) / 2 - r.left) / r.width) * 2 - 1, -(((a.y + b.y) / 2 - r.top) / r.height) * 2 + 1); pinchDist = d;
  };
  const tUp = e => { touches.delete(e.pointerId); if (touches.size < 2) pinchDist = 0; };
  canvas.addEventListener('pointerdown', tDown); canvas.addEventListener('pointermove', tMove);
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) canvas.addEventListener(ev, tUp);

  const clock = new THREE.Clock(); let frameCb = () => {}, lastCam = '', visible = true, dirtySize = true;
  const v = new THREE.Vector3(), w3 = new THREE.Vector3();
  const project = (id, out = {}) => { const k = clusters.get(id); v.set(k.c.x, 0.06, k.c.z + (0.3 * P + 0.32) * k.anchor.v).project(camera); out.x = (v.x + 1) * 50; out.y = (1 - v.y) * 50; return out; };
  const towerOf = i => { const k = activeId && clusters.get(activeId); return k?.events.find(r => r.userData.ev === i) || null; };
  const projectEvent = (i, out = {}) => {
    const r = towerOf(i); if (!r || r.userData.grow < 0.5) return null;
    r.getWorldPosition(w3); w3.y += (r.userData.top + 0.06) * P; v.copy(w3).project(camera);
    out.x = (v.x + 1) * 50; out.y = (1 - v.y) * 50; return out;
  };
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    // Native pixel ratio: a non-integer CSS downscale of a supersampled canvas makes fine lines crunchy; MSAA does the smoothing.
    const dpr = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    if (composer) { composer.setPixelRatio(dpr); composer.setSize(w, h); }
    const a = w / h, changed = Math.abs(a - aspect) > 0.02; aspect = a; camera.aspect = a; camera.updateProjectionMatrix();
    if (changed && !rigTween?.isActive()) Object.assign(rig, activeId ? focusOn(activeId) : overview());
    dirtySize = true;
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

  function loop() {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    tableMat.userData.sea.value = calm ? 0 : t; routeMat.uniforms.time.value = calm ? 0 : t;
    if (trail.visible && !calm) {
      const f = (t * 0.4) % 1, u = leg.from + (leg.to - leg.from) * f; curve.getPointAt(Math.min(1, Math.max(0, u)), w3);
      trail.position.set(w3.x, 0.04, w3.z); const fade = Math.min(1, f * 6, (1 - f) * 6);
      trail.scale.setScalar(Math.max(0.001, fade)); emberGlow.material.opacity = 0.85 * fade * (0.85 + 0.15 * Math.sin(t * 9));
    }
    parallax.cx += (parallax.x - parallax.cx) * Math.min(1, dt * 3); parallax.cy += (parallax.y - parallax.cy) * Math.min(1, dt * 3);
    const ze = 1 - Math.exp(-dt * 9); zoom.v += (zoom.to - zoom.v) * ze; pan.x += (pan.tx - pan.x) * ze; pan.z += (pan.tz - pan.z) * ze;

    let shake = 0;
    for (const k of clusters.values()) {
      const shown = k.up || k.risers.some(r => r.userData.grow > 0.001);
      k.pg.visible = shown; if (!shown) continue;
      const q = k.rumble.v * 0.006; k.pg.position.set((rnd() - 0.5) * q, 0, (rnd() - 0.5) * q); shake = Math.max(shake, k.rumble.v);
      for (const r of k.risers) {
        const u = r.userData; r.visible = u.grow > 0.001; r.position.y = u.y0 - (1 - u.grow) * (u.h + 0.04);
        const dim = u.ev === undefined ? 1 - k.focus.v * 0.45 : 1 - k.focus.v * 0.45 * (1 - u.hl);
        u.lamp.emissiveIntensity = u.on * dim * (1.2 + u.hl * 2.6) * (0.92 + 0.08 * Math.sin(t * 6 + r.position.x * 40));
      }
      k.flags.forEach((f, i) => { const u = f.userData; f.position.y = u.low + (u.high - u.low) * u.up; f.scale.x = Math.max(0.001, u.up); f.rotation.y = Math.sin(t * 2.4 + k.c.x + i) * 0.4 * u.up; });
    }
    const ak = activeId && clusters.get(activeId);
    if (ak) {
      court.position.set(ak.c.x, 0.3 * P, ak.c.z + 0.15);
      court.intensity = courtState.v * (ak.d.theme === 'silver' || ak.d.theme === 'ice' ? 0.7 : 1.4) * (1 + 0.06 * Math.sin(t * 3.1));
      const r = focusEv !== null && towerOf(focusEv);
      if (r) { r.getWorldPosition(w3); mark.position.x = w3.x; mark.position.z = w3.z; mark.scale.setScalar(r.userData.rad * P * 1.6); }
      mark.material.opacity = ak.focus.v * (0.55 + 0.25 * Math.sin(t * 4));
    } else { court.intensity = 0; mark.material.opacity = 0; }
    mark.visible = mark.material.opacity > 0.01;

    for (let i = 0; i < POOL; i++) {
      if (pLife[i] <= 0) continue; pLife[i] -= dt; const j = i * 3;
      if (pLife[i] <= 0) { pPos[j + 1] = -50; pCol[j] = pCol[j + 1] = pCol[j + 2] = 0; continue; }
      pVel[j + 1] += pGrav[i] * dt; pVel[j] *= pDrag[i]; pVel[j + 1] *= pDrag[i]; pVel[j + 2] *= pDrag[i];
      pPos[j] += (pVel[j] + Math.sin(t * 3 + pPhase[i]) * 0.04) * dt; pPos[j + 1] = Math.max(0.01, pPos[j + 1] + pVel[j + 1] * dt); pPos[j + 2] += pVel[j + 2] * dt;
      const a = Math.min(1, pLife[i] / pMax[i] * 1.5);
      pCol[j] = pBase[j] * a; pCol[j + 1] = pBase[j + 1] * a; pCol[j + 2] = pBase[j + 2] * a;
    }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;

    if (activeId && !rigTween?.isActive()) rig.yaw += Math.sin(t * 0.25) * dt * 0.012;
    applyInset(); placeCamera();
    if (shake > 0.01) { camera.position.y += (rnd() - 0.5) * shake * 0.012; camera.position.x += (rnd() - 0.5) * shake * 0.008; }
    if (composer) composer.render(dt); else renderer.render(scene, camera);
    camera.updateMatrixWorld();
    const sig = camera.matrixWorld.elements.map(n => n.toFixed(4)).join() + aspect;
    if (sig !== lastCam || dirtySize || focusEv !== null) { lastCam = sig; dirtySize = false; frameCb(project, projectEvent); }
  }
  const run = () => renderer.setAnimationLoop(visible && !document.hidden ? loop : null);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; clock.getDelta(); run(); });
  io.observe(canvas); document.addEventListener('visibilitychange', run); run();

  return {
    build, setActive, setHover, setFocusEvent, project, projectEvent, resetZoom, setInset,
    zoomBy(f) { zoomAt(f); },
    /** True once the user has zoomed in past the rig's own framing. */
    zoomed: () => zoom.to < 0.97,
    /** Pan by a share of the visible width (x right, y down); the view eases there and stays on the table. */
    panBy(x, y) {
      const hh = rig.dist * zoom.to * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), step = hh * 2 * aspect * 0.08;
      pan.tx += x * step; pan.tz += y * step; clampPan();
    },
    onSwipe(fn) { onSwipe = fn; },
    onFrame(cb) { frameCb = cb; lastCam = ''; },
    onPick(cb) { onPick = cb; }, onHover(cb) { onHover = cb; },
    onEventHover(cb) { onEventHover = cb; }, onEventPick(cb) { onEventPick = cb; },
    dispose() {
      renderer.setAnimationLoop(null); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', run);
      canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerleave', leave); canvas.removeEventListener('click', click); canvas.removeEventListener('dblclick', dbl); canvas.removeEventListener('pointerdown', tapDown); canvas.removeEventListener('pointerup', tapUp); canvas.removeEventListener('wheel', wheel); canvas.removeEventListener('pointerdown', dDown); canvas.removeEventListener('pointermove', dMove); canvas.removeEventListener('pointerup', dUp); canvas.removeEventListener('pointercancel', dUp);
      canvas.removeEventListener('pointerdown', tDown); canvas.removeEventListener('pointermove', tMove); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) canvas.removeEventListener(ev, tUp);
      emberGlow.material.dispose(); routeMat.dispose(); routeGeo.dispose(); gsap.killTweensOf(dayMark.material); trailGeometry.dispose(); trailMaterial.dispose(); dayMark.geometry.dispose(); dayMark.material.dispose(); rigTween?.kill(); insetTween?.kill(); gsap.killTweensOf([routeState, tableMat.color, litMat, courtState]);
      clusters.forEach(k => gsap.killTweensOf([k.anchor, k.focus, k.rumble, ...k.risers.map(r => r.userData), ...k.flags.map(f => f.userData)]));
      scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { m.map?.dispose?.(); m.dispose(); }); });
      clusters.forEach(k => k.risers.forEach(r => r.userData.lamp.dispose()));
      [tableTex, litTex, env, texStone, texRoof, texDot].forEach(x => x?.dispose()); pmrem.dispose(); composer?.dispose(); renderer.dispose();
    },
  };
}
