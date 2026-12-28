# Title-sequence animations: implementation plans

These are the next animations for the AAVAHAN × INNOVOVATE 2027 site. They take inspiration from the mood of a clockwork title sequence: brass, engraved rings, slow reveals.

> **Rule:** copy the *style* only. Never recreate any show's real intro: not its map, sigils, music, camera path or shot order. Use our own symbols: ikat steps (`stage/shared.js` `ikatPath`), the kingdom logos and the event sigils (`components/Sigil.jsx`).

The first idea, the clockwork schedule map, has shipped as the 3D war table on `/schedule`. Its open items are in [schedule-war-table-plan.md](schedule-war-table-plan.md).

Order to build, cheapest and safest first:

| # | Animation | Size | Main files |
|---|-----------|------|-----------|
| A | Credits-style reveals | S | new `components/Reveal.jsx`, `chamber.css`, `pages/fest.jsx`, `Finale.jsx` |
| B | Event tiles flip up on filter | S | `components/Events.jsx`, `style.css` |
| C | Sigil locks into place on the pass | S | `components/RoyalPass.jsx`, `components/Sigil.jsx` |
| D | Brass iris page transition | M | `Root.jsx`, new `components/Iris.jsx` |
| E | Astrolabe intro on the home hero | L | `stage/film.js` or new `stage/astrolabe.js`, `stage/index.js`, `components/Journey.jsx` |

Each step ships as its own commit. Run `npm test` and `npx vite build` before every push.

---

## 0. Shared groundwork (do first)

**Problem:** the motion switch `calm` is defined inside `App.jsx`. It is true for `?motion=off` or `prefers-reduced-motion: reduce`, and only the home page sees it. Other pages need it too.

**Do:**

1. Create `src/lib/motion.js` with:
   ```js
   const params = new URLSearchParams(location.search);
   export const calm = params.get('motion') === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
   export const phone = matchMedia('(max-width: 767px), (pointer: coarse)').matches; // same test as stage/index.js
   ```
2. In `App.jsx`, import `calm` from there instead of computing it locally. Keep behaviour identical.
3. Add a short UI sound helper, `src/sfx.js`. Today `sound.js` only loops `/gotmusic.mp3`.
   - Use the Web Audio API to synthesise a brass "tick" and a "clunk". This needs no new files: a short noise burst through a band-pass filter at about 2.4 kHz for the tick, and 180 Hz for the clunk.
   - Play only after the user has interacted with the page, and only when the site music toggle is on.
   - Never play when `calm` is true.
   - Export `tick()` and `clunk()`.

**Done when:** `App.jsx` behaves as before, and `import { calm } from './lib/motion.js'` works anywhere.

---

## A. Credits-style reveals

**What:** text arrives like an opening credit. A small sigil fades in beside it, the blur clears, letter spacing tightens from wide to normal, and the opacity rises. The effect is slow and calm, about 1.1 s.

**Where:**
- `About` page (`pages/fest.jsx`): the page title and each prose paragraph.
- `Finale.jsx`: the tagline and the date line. These already fade in through the `.end` timeline, so use the reveal *instead*, not on top of it.
- Event page headings (`EventPage` in `pages/fest.jsx`).
- Later: organiser, team and judge names. **There is no such data today.** Add a list first, for example `contact.team` from the site API or a static `data.js` entry `TEAM = [{ name, role }]`. Then render it on `/about` as a credits roll.

**Build:**
1. Create `components/Reveal.jsx`:
   ```jsx
   // <Reveal as="h2" sigil="Name">Text</Reveal>
   // motion.<as> with whileInView, viewport={{ once: true, margin: '-15% 0px' }}
   initial: { opacity: 0, filter: 'blur(8px)', letterSpacing: '0.35em' }
   animate: { opacity: 1, filter: 'blur(0px)', letterSpacing: 'normal' }, duration 1.1, ease [0.22, 1, 0.36, 1]
   ```
   - If `sigil` is given, place a `<Sigil name={sigil} size={22} />` before the text. It fades in 0.25 s earlier and goes from `scale: 0.8` to `1`.
   - Animating letter spacing on long paragraphs causes layout reflow. Use it only for headings and names. Paragraphs get blur and opacity only (`variant="body"`).
   - When `calm` is true, render plain text with no animation. `MotionConfig reducedMotion="user"` in `Root.jsx` already covers most cases, but check explicitly for `?motion=off`.
2. For a roll of names, use `<Reveal>` per name with `transition.delay = i * 0.18`, capped at 8 names. Later names reveal as they scroll in.

**Accept:**
- The text is readable and selectable at every moment. Screen readers get the text at once, because the effect is CSS only.
- No layout shift after the reveal ends.
- Nothing animates with `?motion=off`.

---

## B. Event tiles flip up on filter

**What:** switching the kingdom filter chips (All / AAVAHAN / INNOVOVATE) in `Events.jsx` makes the event tiles turn up from the board like map tiles hinged at their bottom edge. Each tile ticks softly.

**Now:** `Events.jsx` uses `useAutoAnimate` (`@formkit/auto-animate`) on the list wrapper. That handles add and remove animations, and it will fight a custom flip.

**Build:**
1. Keep auto-animate for search typing, which removes items. For the *kingdom* change, add a flip:
   - Track `kingdom` with a ref. When it changes, wait one frame (`requestAnimationFrame`) for React to render, then run GSAP on `.tiles > li .tile`:
     ```js
     gsap.fromTo(tiles, { rotateX: -90, opacity: 0, transformOrigin: '50% 100%' },
       { rotateX: 0, opacity: 1, duration: 0.6, ease: 'back.out(1.4)', stagger: { each: 0.05, from: 'start' }, clearProps: 'transform,opacity' });
     ```
   - Add `perspective: 900px` to `.tiles` in `style.css`.
   - Only animate tiles in view: filter them with `getBoundingClientRect().top < innerHeight`. The rest just appear.
   - Disable auto-animate during the flip (`enable(false)` from the hook's second return value), then re-enable it on complete.
2. Sound: call `tick()` from `sfx.js` on every 2nd tile's start (`onStart` per tween), at most 6 ticks.
3. When `calm` is true, skip the flip entirely.

**Accept:**
- Switching filters three times quickly leaves no tile stuck sideways. Kill earlier tweens with `gsap.killTweensOf(tiles)` first.
- Search typing still animates as before.
- Keyboard focus stays on the chip.

---

## C. Sigil locks into place on the pass

**What:** when a pass appears, its big sigil turns like an astrolabe ring, slows, overshoots a few degrees and locks with a clunk. Its outer ring and inner core turn in opposite directions.

**Where:** `RoyalPass.jsx`. It is used on `/pass/:token` (`pages/account.jsx`, the real issued pass) and in `Pass.jsx` (sample passes on home).

**Build:**
1. `Sigil.jsx` currently returns one `<path>`. Split it into two groups, keeping the shape identical:
   - `<g className="sigil-ring">` for the outer ring paths: the first two `ikatPath` calls plus the arms.
   - `<g className="sigil-core">` for the rest.
   - Keep `fillRule="evenodd"` for each group's path. Check that the ring and core don't rely on even-odd *across* groups. If they do, keep one path and rotate the whole SVG instead.
2. In `RoyalPass.jsx`, add a prop `issue` that is true on `/pass/:token` and false for samples.
   - On mount with `issue`, animate the sigil groups:
     - Ring: `rotate: [-200, 8, 0]`. Core: `rotate: [160, -6, 0]`. Duration 1.6 s, times `[0, 0.82, 1]`, ease `[0.16, 1, 0.3, 1]`. Use `transformOrigin: '50px 50px'` (the viewBox centre).
     - At the lock moment (82%), call `clunk()` and add a brief gold glint: a `.shine` CSS sweep across the face.
   - Samples on home: run the same animation once, when the pass first scrolls into view (`whileInView`, `once`), with no sound.
3. When `calm` is true, show the sigil at rest.

**Accept:**
- The sigil ends exactly upright, with no sub-pixel drift. Set `rotate: 0` at the end, or clear the props.
- Turning the pass over (the existing `rotateY` spring) still works during and after the lock.

---

## D. Brass iris page transition

**What:** on a route change, a brass iris made of 8 curved blades closes to the centre, holds for about 80 ms while the new page mounts, then opens. The total is about 600 ms, never longer.

**Where:** `Root.jsx`. Route changes come from `wouter`. `Pages()` already watches `path` in an effect that scrolls to the top and focuses `#content`.

**Build:**
1. Create `components/Iris.jsx`: a fixed, full-screen SVG with `pointer-events: none` and `z-index` above everything.
   - 8 blades: each a `<path>` arc wedge with a gradient fill from `#3a2c1c` to `#c8a45c` and a thin dark edge stroke, rotated `i * 45°` around the centre.
   - Exposed API: `close(): Promise` and `open(): Promise`, driven by GSAP.
   - Closed: each blade rotates `+28°` and scales its wedge inward until the aperture radius is 0.
   - Open: the reverse.
2. Intercept navigation:
   - Wouter's `useLocation` navigation happens on `<Link>` click, so a "close first, then navigate" approach needs a custom navigate.
   - Simplest robust option: **cover after the change**, not before. When `path` changes in `Pages()`, instantly show the iris closed (`opacity 1`, aperture 0) in the same frame. Then open it over 450 ms once `Suspense` resolves. Use a small `useEffect` in the lazy page or `requestAnimationFrame` × 2.
   - This avoids delaying navigation and works with the browser's back and forward buttons.
3. Skip the iris:
   - on the first load
   - for hash-only changes (`/#events`)
   - when going between `/schedule?day=…` states (same path)
   - when `calm` is true
   - between admin pages (`/admin/*`)
4. Optional sound: a soft `tick()` on open.

**Accept:**
- Navigation is never slower than before. Measure before and after with the Performance panel.
- No flash of the old page after the iris opens.
- Focus still moves to `#content`.
- Screen readers see no change: the iris is `aria-hidden`.

---

## E. Astrolabe intro on the home hero

**What:** on the first visit, before the hero title appears:
- Three bronze rings turn on different axes around a glowing sun disc.
- The rings carry engraved symbols: a robot, a music note, a code bracket, a paintbrush, a drum and a gear.
- After about 4 s, the rings align. The camera pushes through the sun into the existing first scene (the `film` scene in `stage/film.js`).

**Constraints (from the stage design):**
- **One WebGL canvas only.** `stage/index.js` owns the renderer and runs scenes one at a time, with an `{ scene, cam, update, resize }` shape. The astrolabe must be another scene there, *not* a second renderer.
- Phones: `shared.phone` is already computed. Use fewer ring segments, no sprite bloom and a shorter run (2.5 s). Or skip the astrolabe and keep the current intro.
- `calm`: never runs. `full` in `App.jsx` is already false when `calm` is true, so the stage doesn't start.
- First visit only: store `localStorage['astrolabe-seen'] = 1` when it finishes. Show a "Skip" button, and treat any key, scroll or click as skip.

**Build:**
1. Create `stage/astrolabe.js` exporting `createAstrolabe(shared)`, which returns `{ scene, cam, update(t), resize(aspect, scale), done }`.
   - **Rings:**
     - 3 × `THREE.TorusGeometry(r, 0.035·r, 16, phone ? 96 : 192)` with r = 1.0, 1.25 and 1.5.
     - Material: `MeshStandardMaterial` in brass (`color #b08a4a`, metalness 0.85, roughness 0.35), lit by one warm point light at the sun plus a dim fill.
     - Use `RoomEnvironment` + PMREM for metal reflections only if the frame budget allows; the war table already does this in `schedule/warTable.js`. Otherwise use a hemisphere light.
   - **Engravings:**
     - One `CanvasTexture` (1024×64) per ring, drawn with our own icon glyphs as simple strokes. The icons are robot, note, `</>`, brush, drum and gear, separated by ikat step dividers from `steps()`.
     - Use it as the `map` and `bumpMap` of a thin second torus that wraps the ring, set to `alphaTest`. Or put the glyphs on an `emissiveMap` at low intensity so they read in the dark.
   - **Sun:**
     - A `CircleGeometry` disc with an additive radial gradient (reuse `shared.glow`).
     - Plus 2 `glowSprite(shared.glow, '#ffb45a', size)` from `stage/shared.js` for the halo. Its brightness pulses with `flicker(t)`.
   - **Motion:**
     - Each ring spins on its own axis (X, Y and a tilted Z) at different speeds.
     - Over 0 → 3.2 s the speeds ease down and the rings rotate to align flat (gimbal-lock "click", `clunk()`).
     - Over 3.2 → 4.2 s the camera dollies through the sun's centre: the sun grows to fill the screen, the screen fades to white-gold, then cross-fades to the film scene.
2. `stage/index.js`:
   - Load the astrolabe first (it's tiny) and set `state.scene = 'astrolabe'` when the user hasn't seen it yet.
   - In `draw()`, render it when the scene is `'astrolabe'`.
   - On `done`, switch to `'film'` with the existing `intro` ramp (`smooth(t, .1, 2)`). Reset `t` so the film intro plays from the start.
3. `components/Journey.jsx`:
   - Hold the hero title animation (`gsap.from('.hero-top h1 img, .hero-top .tagline', …)`) until the stage reports the astrolabe is done.
   - Expose `stage.onIntroDone(cb)`, or a promise `stage.introDone`.
   - Lock scrolling (`lenis.stop()`) during the 4 s. Release it on skip.
4. Performance budget:
   - The intro must hold 50 fps or better on a mid laptop.
   - The `slow` auto-downscale in the stage loop already exists, so let it act.
   - No new network requests: everything is procedural.

**Accept:**
- Plays once per browser, is skippable at any time, and never blocks the page for more than 4.5 s.
- After it ends, the home behaves exactly as today: scroll journey, kingdoms and finale embers.
- Second visit and `?motion=off`: no astrolabe.
- Phones: short version or none, with no jank.

---

## Test checklist for every step

```powershell
cd website; npm test; npx vite build
```

- Check at 1280×800, 1024×768 and 375×812, plus `?motion=off` and `?webgl=off`.
- The console shows no errors.
- Keyboard: Tab order and focus are unchanged, and Esc still closes dialogs.
- Commit each step on `main` as the configured git user, with no AI attribution in messages. Push after each one.
