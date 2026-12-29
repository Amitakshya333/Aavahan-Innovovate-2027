# Implementation plan: work still to build

Everything already shipped has been removed from this plan. Only open work is listed.

Both items left need something from outside the code: real content from the organisers, and real phones to test on.

| # | Work | Size | Main files |
|---|------|------|-----------|
| 1 | Real team names on `/team` | S | `website/src/data/teamdata.js`, `website/public/team/members/` |
| 2 | Touch and sound check on real phones | S | none, testing only |

---

## 1. Real team names on `/team`

**Problem:** the Royal Archives page on `/team` uses mock data in `data/teamdata.js`: names like "Member One" and the portrait `public/team/members/placeholder.svg`.

**Build:**
1. Collect each member's name, designation and photo from the organisers.
2. Replace the entries in `data/teamdata.js`. Put the photos in `public/team/members/` as WebP at about 600px wide, and set `objectPosition` per photo.
3. Never publish invented names. Keep the placeholders until real data arrives.

**Accept:** no "Member One" style names or placeholder portraits remain on `/team`.

---

## 2. Touch and sound check on real phones

The schedule map has only been tested with desktop emulation, which sends mouse clicks instead of taps. On iOS Safari and Android Chrome, open `/schedule` and check that:

- vertical page scroll still works over the map when it is not zoomed in
- one-finger pan works only when zoomed in
- pinch zooms toward the fingers
- a swipe in palace view changes the kingdom
- a double-tap zooms toward the finger, and does not zoom the whole page
- the "Swipe to travel" hint shows once, the first time a palace is on screen
- in the overview, The North, Dragonstone and Casterly Rock sit at the screen edge with an arrow, and tapping them opens their day

Sounds have not been listened to yet. Turn the music on from the home page header, then go to `/schedule` and check:

- a low stone rumble plays when a palace rises
- a short parchment rustle plays when moving to another day
- neither is too loud next to the music, and neither plays with `?motion=off`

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
