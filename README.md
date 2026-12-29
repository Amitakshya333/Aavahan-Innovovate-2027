# AAVAHAN × INNOVOVATE 2027

**The Realms Awaken** — the official fest website for Sambalpur University Institute of Information Technology (SUIIT), Burla. Scheduled for March 2027.

AAVAHAN is the cultural kingdom (SUIIT students only). INNOVOVATE is the innovation kingdom (open to all colleges). One site joins them into a single experience.

The site is fully static: no server or database. Registration and T-shirt orders go through Google Forms. It is hosted on Vercel.

## Getting started

```bash
npm install
npm run dev      # http://localhost:5174
npm run build    # static site in dist/
npm run preview  # serves dist/ on http://localhost:5174
npm test
```

Add `?motion=off` to any address for the reduced-motion version.

## Folder structure

```
├── src/
│   ├── content/        what the fest team edits
│   │   ├── fest.js       dates, Google Forms, event details, contacts, policies, T-shirt
│   │   ├── kingdoms.js   kingdoms, groups and event names
│   │   ├── schedule.js   schedule days and palaces
│   │   ├── gallery.js    gallery photos
│   │   └── team.js       Royal Archives members
│   ├── pages/          one file per route: Home, Fest (events, about, contact…), Gallery, Team
│   ├── components/     shared UI: Header, Page, dialogs, pass, schedule/, gallery/
│   ├── stage/          Three.js scenes for the home page
│   ├── lib/            site data, formatting, motion, sound
│   ├── hooks/          React hooks
│   ├── styles/         global.css (tokens, home), pages.css (inner pages)
│   ├── App.jsx         routes
│   └── main.jsx        entry
├── public/             images, scene pictures, music and fonts, served as-is
├── assets/             full-size source logos and scene photos (not served)
├── scripts/            turn assets/ into the web copies in public/
├── test/               unit tests
├── docs/               brief, design direction, site plan, open work
├── index.html
├── vite.config.js
└── vercel.json         hosting: redirects, headers, caching
```

## The interface

**Home** (`/`) — a single scroll journey. One fixed Three.js canvas paints every scene behind the page: the castle wall and gates, the bridge between the kingdoms, the dragon at the end. Embers drift. The hero shows both title logos, the dates and a countdown; scrolling flies the camera, and choosing a kingdom flies into it and opens that kingdom's panel. Then the events grid, the royal pass (a CSS 3D keepsake card a visitor can put their name on), the T-shirt section, and the dragon finale with the footer.

**Everywhere** — dark obsidian background, Cinzel for titles and numbers, Hanken Grotesk for text. Gold is the accent for AAVAHAN; INNOVOVATE switches the accent to ice blue. Buttons are cut-corner gold or ghost dark; touch targets are at least 44 px.

**Event pages** (`/event/<name>`) — description, rules, team size, fee, prize, place, time and coordinator, with a Register button that opens the event's Google Form in a new tab.

**Royal Archives** (`/team`) — choose the AAVAHAN or INNOVOVATE chronicle to view its mock council, society heads, members and guardians. The page uses the existing transparent assets in `public/teamassets/`, with responsive site-scene backgrounds when dedicated archive backgrounds are not available.

**Motion and access** — `?motion=off` on the home address draws the scenes once and keeps them still; `prefers-reduced-motion` does the same automatically. Skip link, visible keyboard focus, and alt text throughout. The canvas lowers its own resolution if the device cannot hold about 40 frames per second, and stops drawing when the tab is hidden or content covers it.

## Before opening registration

All of it is in `src/content/fest.js`:

1. Fill `FORMS` with the Google Form for each kingdom. An event with its own form sets `form` in `DETAILS`.
2. Fill `DETAILS` for each event: description, rules, team size, fees, prize, place, time and coordinator.
3. Add contacts, terms and refund rules, and set `FEST.start` for the countdown.
4. Set `FEST.registrationOpen` to `true`. The Register buttons appear.

Commit and push. Vercel rebuilds the site in about a minute.

Seat limits, payment checks and the list of who registered all live in Google Forms and its response sheet. Ask for the SUIIT roll number in the AAVAHAN form, since the site cannot check it.

## Putting it online (Vercel)

1. In Vercel, import the GitHub repository. Leave **Root Directory** as the repository root.
2. Vercel reads `vercel.json`: framework Vite, build `npm run build`, output `dist`. No environment variables are needed.
3. Add the fest domain under **Settings → Domains**. HTTPS is automatic.

Every push to `main` deploys to production; other branches get preview links. `vercel.json` also sends every address to `index.html` so links like `/event/hackverse-3-0` open directly, and sets the security headers.

## Where things are

| To change | Edit |
|---|---|
| Event details, fees, forms, dates, T-shirt, contacts, policies | `src/content/fest.js` |
| Event names, kingdoms, groups and their labels on the scenes | `src/content/kingdoms.js` |
| Colours, spacing, fonts | `src/styles/global.css`, `src/styles/pages.css` |
| 3D scenes | `src/stage` |
| Pages | `src/pages` |
| Hosting, redirects, headers | `vercel.json` |
| Scene pictures | Replace the JPG (3072 px wide) in `assets/scenes`, then run `npm run assets:scenes` |
| Logos | Replace the PNG in `assets/logos`, then run `npm run assets:logos` |

## Royal Archives team data and assets

- Edit `src/content/team.js` to replace mock names, designations, departments, and portrait paths. Keep each member `id` unique and set `objectPosition` (for example, `50% 30%`) when a portrait needs face-framing adjustment.
- Add member photographs under `public/team/members/aavahan/` or `public/team/members/innovovate/`, then update the matching `image` path in `team.js`. Until replaced, portraits use `public/team/members/placeholder.svg`.
- The chronicle books, portrait frame, and nameplate are the existing `public/teamassets/aavahan-book.png`, `innovovate-book.png`, `royal-frame.png`, and `nameplate.png`. Replace those assets in place to update the artwork.
- The team selection and gallery backgrounds use `public/teamassets/environment-desktop.png` on desktop and `public/teamassets/environment-mobile.png` on mobile. Replace those files in place to update the archive environment.
- To revert only this feature, remove the `/team` route and lazy import from `src/App.jsx`, remove the Team entry from `src/components/Header.jsx`, and delete `src/pages/team.jsx`, `src/pages/team.css`, `src/content/team.js`, and `public/team/`. Remove the Royal Archives description above. Leave the pre-existing `public/teamassets/` files untouched.

## Status

Built: all public pages, schedule, team and gallery. Registration is through Google Forms.

Remaining: sponsors page, real team and gallery content, Google Form links, and the first Vercel deploy. Open work is listed in `docs/implementation-plan.md`.

## Tech stack

React 19 · Vite · wouter · Three.js · GSAP + Lenis · Motion · static hosting on Vercel
