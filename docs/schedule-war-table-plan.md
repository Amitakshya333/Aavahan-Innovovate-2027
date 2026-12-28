# Schedule war table: remaining plans

Status of the 3D schedule map on `/schedule` and the work still open.

Code lives in `website/src/components/schedule/`:

- `warTable.js` builds the three.js scene: table, palaces, camera, zoom, pan, swipe.
- `WarTable.jsx` is the React wrapper: pins, tower tag, zoom buttons.
- `SchedulePage.jsx` holds the page layout, day state, pager and the decree panel.
- `schedule.css` styles it all.

## Done

- **Scene:**
  - Full-screen candlelit war table. Palaces rise for the open day only, with ground rumble, falling grit and windows lighting one by one.
  - No smoke or haze. 4x MSAA, 1024px stone with relief, cleaned 2x table images.
- **Navigation:**
  - Zoom: wheel to cursor, pinch, `+` / `-` / `0` keys and buttons.
  - Drag to pan with a short flick. The pan is bounded to the table.
  - Swipe left or right in palace view to change kingdom. Arrow keys and Esc also work.
- **Layout:**
  - Desktop: the decree is a right-hand drawer, and the camera centres the palace in the free space.
  - Below 900px: the title sits above the table, and the decree follows below it.
- **Animation:**
  - Opening a day folds zoom and pan into one camera glide.
  - The decree and pager label swipe in the direction of travel.
  - Events, pager, back button and zoom controls grow in.
- **Edges:** fog hides the table edge behind a raised palace, and the canvas edges fade into the chamber backdrop.

## Open

### Quality

1. **Higher-resolution map painting.**
   - The source `painted-table.webp` is only 1280x720, which limits close-up sharpness.
   - Needed: an original at 2560px or wider, with the same layout so pin percentages still match.
   - Swap it into `public/schedule/painted-table/` as `painted-table@2x.webp`. Do the same for `illuminated-table@2x.webp`.
2. **Slow first paint.** The 3D table can take several seconds to appear, especially on phones.
   - Show a low-res painted poster at once and cross-fade to the 3D canvas.
   - Lazy-load three.js only when the map scrolls into view (it is already a dynamic import).

### Phone

3. **Empty band above the palace.** On phones the hidden title keeps its space when a day is open. Collapse it smoothly, for example by animating its height to 0, so the palace moves up without a jump.
4. **Pinch, pan and swipe on real devices.** These are tested only with desktop emulation.
   - Check on iOS Safari and Android Chrome.
   - Check that vertical page scroll still works over the map.
   - Check that one-finger pan is enabled only when zoomed.
5. **Overview pins cut at the sides.** Portrait phones crop the table, so The North and Casterly Rock can sit off-screen. Consider a small edge hint or auto-pan when their day is picked from the strip.

### Interaction

6. **Keyboard pan.** Pan with `W` `A` `S` `D` or with arrows while zoomed. Arrows currently change the day.
7. **Double-click or double-tap to zoom** toward a point.
8. **Swipe hint.** Show a one-time "swipe to travel" cue on touch devices the first time a palace opens.
9. **Mid-route travel.** When swiping between distant kingdoms, trace the gold route between them during the camera arc.

### Polish

10. **Reduced motion.** Check that the camera glide, palace rise and swipe all fall back to fades under `prefers-reduced-motion`.
11. **Palace variety.** Give some kingdoms more distinct silhouettes:
    - Dragonstone: a basalt crown.
    - The Reach: open gardens.
    - King's Landing: a domed great sept.
12. **Sound (optional, muted by default):** stone rumble on rise and a parchment rustle on swipe.

### Housekeeping

13. **Site header wraps at about 1024px.** "Royal pass" and "T-shirt" break onto two lines. This is not part of the schedule page, but it shows above the map.
14. **Tests.** Add unit tests for `hours()` and the pan clamp, and a smoke test that the page renders the flat fallback with `?webgl=off`.

## How to check

```powershell
cd website; npm test; npx vite build
```

Run the dev server, open `/schedule` and test these sizes:

- 1280x800 (desktop drawer)
- 1024x768 (tablet)
- 375x812 (phone)
- `?webgl=off` (flat fallback)

Next site-wide animations (credits reveals, tile flips, pass sigil, iris transition, astrolabe intro) are planned in [animation-plans.md](animation-plans.md).
