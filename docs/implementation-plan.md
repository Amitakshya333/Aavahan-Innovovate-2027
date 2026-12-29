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
| 1 | Overview pins cut off at the sides | M | `warTable.js`, `SchedulePage.jsx` |
| 2 | Faster first paint | M | `SchedulePage.jsx`, `WarTable.jsx`, `schedule.css` |
| 3 | Real team names on `/team` | S | `data/teamdata.js`, `public/team/members/` |
| 4 | Palace variety | L | `warTable.js` |
| 5 | Map sounds (optional) | S | `sfx.js`, `warTable.js` |
| 6 | Touch check on real phones | S | none, testing only |

Each step ships as its own commit. Run `npm test` and `npx vite build` before every push.

---

## 1. Overview pins cut off at the sides

**Problem:** portrait phones crop the table, so The North and Casterly Rock can sit off-screen in the overview.

**Build:**
1. In the overview, compute each pin's screen position every frame (it is already projected for the HTML pins).
2. For a pin outside the canvas, show a small arrow at the nearest edge with the kingdom's colour. Tapping the arrow opens that day.
3. When a day is picked from the strip and its pin is off-screen, pan to it first. Better still, the camera glide into the palace already does this, so check that it starts from the current view.

**Accept:** at 375x812, every kingdom can be reached from the overview, and no arrow covers a pin that is on screen.

---

## 2. Faster first paint

**Problem:** the 3D table can take several seconds to appear, especially on phones.

**Build:**
1. Render the flat painted table (the same picture as the `?webgl=off` fallback, at `painted-table.webp` size) at once as a poster behind the canvas.
2. When the scene reports its first frame, cross-fade the canvas in over 400 ms, then remove the poster.
3. Start the dynamic `import()` of three.js and `warTable.js` only when the map is near the viewport (`IntersectionObserver` with a `200px` root margin). Since `/schedule` opens with the map in view, also start it on idle (`requestIdleCallback`) so it is not delayed.
4. Measure before and after with the Performance panel at 4x CPU slowdown.

**Accept:** something painted shows within 1 s on a mid-range phone, and there is no flash or jump when the 3D canvas takes over.

---

## 3. Real team names on `/team`

**Problem:** the Royal Archives page on `/team` uses mock data in `data/teamdata.js`: names like "Member One" and the portrait `public/team/members/placeholder.svg`.

**Build:**
1. Collect each member's name, designation and photo from the organisers.
2. Replace the entries in `data/teamdata.js`. Put the photos in `public/team/members/` as WebP at about 600px wide, and set `objectPosition` per photo.
3. Never publish invented names. Keep the placeholders until real data arrives.

**Accept:** no "Member One" style names or placeholder portraits remain on `/team`.

---

## 4. Palace variety

**Build:** give some kingdoms more distinct silhouettes in the palace builder in `warTable.js`:

- Dragonstone: a basalt crown of dark jagged towers.
- The Reach: low walls around open gardens, with green terraces.
- King's Landing: a domed great hall with five smaller towers.

Keep the triangle count per palace near today's, so phones keep their frame rate. Reuse the existing rise, rumble and window-lighting code.

**Accept:** each of these three is recognisable from the overview, and the frame rate on a phone does not drop.

---

## 5. Map sounds (optional)

**Build:** add to `sfx.js`, synthesised like `tick()` and `clunk()`:

- A low stone rumble when a palace rises.
- A short parchment rustle when the decree swipes.

The same rules as the other sounds apply: play only after the user has interacted with the page, only when the music toggle is on, and never when `calm` is true.

---

## 6. Touch check on real phones

Pinch, pan and swipe have only been tested with desktop emulation. On iOS Safari and Android Chrome, check that:

- vertical page scroll still works over the map when it is not zoomed in
- one-finger pan works only when zoomed in
- pinch zooms toward the fingers
- a swipe in palace view changes the kingdom
- a double-tap zooms toward the finger, and does not zoom the whole page
- the "Swipe to travel" hint shows once, the first time a palace is on screen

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
