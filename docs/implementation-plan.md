# Implementation plan: work still to build

Everything already shipped has been removed from this plan. Only open work is listed.

Paths are relative to `website/src/`. The 3D schedule map lives in `components/schedule/`:

- `warTable.js` builds the three.js scene: table, palaces, camera, zoom, pan, swipe.
- `WarTable.jsx` is the React wrapper: pins, tower tag, zoom buttons, zoom keys.
- `SchedulePage.jsx` holds the page layout, day state, pager, decree panel and day keys.
- `schedule.css` styles it all.

Order to build, cheapest and safest first:

| # | Work | Size | Main files |
|---|------|------|-----------|
| 1 | Tests for the schedule map | S | `components/schedule/warTable.js`, new `test/schedule.test.js` |
| 2 | Site header wraps at about 1024px | S | `components/Header.jsx`, `style.css` |
| 3 | Reduced motion on the 3D map | S | `components/schedule/warTable.js`, `WarTable.jsx` |
| 4 | Empty band above the palace on phones | S | `SchedulePage.jsx`, `schedule.css` |
| 5 | Keyboard pan | S | `WarTable.jsx`, `SchedulePage.jsx`, `warTable.js` |
| 6 | Double-click or double-tap to zoom | S | `warTable.js` |
| 7 | One-time swipe hint | S | `WarTable.jsx`, `schedule.css` |
| 8 | Overview pins cut off at the sides | M | `warTable.js`, `SchedulePage.jsx` |
| 9 | Faster first paint | M | `SchedulePage.jsx`, `WarTable.jsx`, `schedule.css` |
| 10 | Real team names on `/team` | S | `data/teamdata.js`, `public/team/members/` |
| 11 | Palace variety | L | `warTable.js` |
| 12 | Map sounds (optional) | S | `sfx.js`, `warTable.js` |
| 13 | Touch check on real phones | S | none, testing only |

Each step ships as its own commit. Run `npm test` and `npx vite build` before every push.

---

## 1. Tests for the schedule map

**Why:** `website/test/` has no schedule tests. `hours()` and the pan clamp are easy to break without noticing.

**Build:**
1. Move `hours()` out of `warTable.js` into a small module with no three.js import, for example `components/schedule/time.js`, and export it. `warTable.js` imports it from there.
2. Pull the pan clamp maths out of the `clampPan` closure into a pure function: `clampPan({ rig, pan, dist, fov, aspect, W, H })` returns the new `{ tx, tz }`. The closure calls it with its own values.
3. Add `test/schedule.test.js` (the runner is `node --test`):
   - `hours('10:00 AM - 1:00 PM')` is `3`.
   - A range under 30 minutes gives `0.5`.
   - A single time gives `2`.
   - A range across noon (`11:30 AM - 12:30 PM`) gives `1`.
   - At full view the pan stays at 0.
   - When zoomed in, the pan never moves the centre past the table edge.
   - A palace near an edge is never pulled back by the clamp.
4. The `?webgl=off` smoke test needs a DOM. If adding `jsdom` is not wanted, test the `hasWebGL` check instead: export it, and assert it returns `false` for `?webgl=off`.

**Accept:** `npm test` passes, and the map behaves exactly as before.

---

## 2. Site header wraps at about 1024px

**Problem:** at about 1024px, "Royal pass" and "T-shirt" break onto two lines. A "Team" link was added since, so the header is now even more crowded.

**Build:**
1. In `style.css`, add `white-space: nowrap` to the header links.
2. Between about 900px and 1180px, tighten the gaps and letter spacing. If the links still do not fit, move the lower-priority links (Team, T-shirt) into the menu used on phones.
3. Check at 1280, 1180, 1024, 900 and 768px.

**Accept:** no link wraps at any width, and nothing overlaps the logo.

---

## 3. Reduced motion on the 3D map

**Problem:** `SchedulePage.jsx` respects `useReducedMotion` for the decree and pager swipes, but `warTable.js` has no reduced-motion handling. The camera glide, palace rise, ground rumble and grit all still run.

**Build:**
1. Pass `calm` from `lib/motion.js` (or the `reduce` value from `SchedulePage.jsx`) into the scene when it is created.
2. When `calm` is true:
   - Camera moves happen in one step, or as a short 0.3 s fade instead of a glide.
   - Palaces appear already raised, with the windows lit. There is no rumble, shake or falling grit.
   - The ember on the route and the marching dashes stand still.
   - A swipe changes the kingdom without a camera arc.
3. Test with `?motion=off` and with the OS reduced-motion setting.

**Accept:** with `?motion=off`, nothing on the map moves by itself, and every control still works.

---

## 4. Empty band above the palace on phones

**Problem:** on phones the hidden title keeps its space when a day is open, so there is an empty band above the palace.

**Build:**
1. In `SchedulePage.jsx`, wrap the title block in a `motion.div` that animates `height` to `0` and `opacity` to `0` when a day is open, and back when the overview returns. Use `height: 'auto'` for the open state.
2. Only do this below 900px. On desktop the title is already out of the way.
3. Update the map's `inset` after the collapse ends, so the camera framing uses the new space.

**Accept:** opening a day on a 375x812 screen moves the palace up smoothly, with no jump and no empty band.

---

## 5. Keyboard pan

**Problem:** arrows change the day in `SchedulePage.jsx`, so there is no keyboard pan.

**Build:**
1. Add a `panBy(dx, dz)` method to the scene in `warTable.js`. It moves `pan.tx` and `pan.tz` and then calls `clampPan()`.
2. In `WarTable.jsx`'s key handler:
   - `W` `A` `S` `D` always pan.
   - Arrows pan only while zoomed in. In that case, call `e.preventDefault()` and stop the day change.
3. In `SchedulePage.jsx`, make the arrow handler skip when the map reports it is zoomed in. Expose this with a `zoomed` flag from the scene or the wrapper.
4. The pan step is about 8% of the visible width, eased over 150 ms.

**Accept:** when zoomed in, arrows and WASD pan. When not zoomed in, arrows change the day as before, and typing in an input never pans.

---

## 6. Double-click or double-tap to zoom

**Build:**
1. In `warTable.js`, listen for `dblclick` on the canvas. Call `zoomAt(0.6, x, y)` with the pointer position in normalised device coordinates, the same maths the wheel uses.
2. For touch, detect two taps within 300 ms and 24px of each other on `pointerup` where `pointerType === 'touch'`. Ignore them while a pinch or drag is running.
3. At maximum zoom, a double-click resets the zoom instead.

**Accept:** a double-click zooms toward the point under the pointer, a single click still picks pins, and a double-tap does not zoom the whole page on iOS.

---

## 7. One-time swipe hint

**Build:**
1. In `WarTable.jsx`, the first time a palace opens on a touch device (`pointer: coarse`), show a small "Swipe to travel" cue with an animated hand or arrows, near the bottom of the map.
2. It hides after 2.5 s or on the first swipe. Store `localStorage['swipe-hint-seen'] = 1` so it shows only once.
3. Skip it when `calm` is true. The text stays, but nothing moves.

**Accept:** shows once per browser, never on desktop, and it never blocks taps on pins.

---

## 8. Overview pins cut off at the sides

**Problem:** portrait phones crop the table, so The North and Casterly Rock can sit off-screen in the overview.

**Build:**
1. In the overview, compute each pin's screen position every frame (it is already projected for the HTML pins).
2. For a pin outside the canvas, show a small arrow at the nearest edge with the kingdom's colour. Tapping the arrow opens that day.
3. When a day is picked from the strip and its pin is off-screen, pan to it first. Better still, the camera glide into the palace already does this, so check that it starts from the current view.

**Accept:** at 375x812, every kingdom can be reached from the overview, and no arrow covers a pin that is on screen.

---

## 9. Faster first paint

**Problem:** the 3D table can take several seconds to appear, especially on phones.

**Build:**
1. Render the flat painted table (the same picture as the `?webgl=off` fallback, at `painted-table.webp` size) at once as a poster behind the canvas.
2. When the scene reports its first frame, cross-fade the canvas in over 400 ms, then remove the poster.
3. Start the dynamic `import()` of three.js and `warTable.js` only when the map is near the viewport (`IntersectionObserver` with a `200px` root margin). Since `/schedule` opens with the map in view, also start it on idle (`requestIdleCallback`) so it is not delayed.
4. Measure before and after with the Performance panel at 4x CPU slowdown.

**Accept:** something painted shows within 1 s on a mid-range phone, and there is no flash or jump when the 3D canvas takes over.

---

## 10. Real team names on `/team`

**Problem:** the Royal Archives page on `/team` uses mock data in `data/teamdata.js`: names like "Member One" and the portrait `public/team/members/placeholder.svg`.

**Build:**
1. Collect each member's name, designation and photo from the organisers.
2. Replace the entries in `data/teamdata.js`. Put the photos in `public/team/members/` as WebP at about 600px wide, and set `objectPosition` per photo.
3. Never publish invented names. Keep the placeholders until real data arrives.

**Accept:** no "Member One" style names or placeholder portraits remain on `/team`.

---

## 11. Palace variety

**Build:** give some kingdoms more distinct silhouettes in the palace builder in `warTable.js`:

- Dragonstone: a basalt crown of dark jagged towers.
- The Reach: low walls around open gardens, with green terraces.
- King's Landing: a domed great hall with five smaller towers.

Keep the triangle count per palace near today's, so phones keep their frame rate. Reuse the existing rise, rumble and window-lighting code.

**Accept:** each of these three is recognisable from the overview, and the frame rate on a phone does not drop.

---

## 12. Map sounds (optional)

**Build:** add to `sfx.js`, synthesised like `tick()` and `clunk()`:

- A low stone rumble when a palace rises.
- A short parchment rustle when the decree swipes.

The same rules as the other sounds apply: play only after the user has interacted with the page, only when the music toggle is on, and never when `calm` is true.

---

## 13. Touch check on real phones

Pinch, pan and swipe have only been tested with desktop emulation. On iOS Safari and Android Chrome, check that:

- vertical page scroll still works over the map when it is not zoomed in
- one-finger pan works only when zoomed in
- pinch zooms toward the fingers
- a swipe in palace view changes the kingdom

Write any bug found as a new item in this plan.

---

## Test checklist for every step

```powershell
cd website; npm test; npx vite build
```

- Check at 1280x800, 1024x768 and 375x812, plus `?motion=off` and `?webgl=off`.
- The console shows no errors.
- Keyboard: Tab order and focus are unchanged, and Esc still closes dialogs.
- Commit each step on `main` as the configured git user, with no AI attribution in messages. Push after each one.
