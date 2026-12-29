# AAVAHAN × INNOVOVATE 2027

**The Realms Awaken** — the official fest website for Sambalpur University Institute of Information Technology (SUIIT), Burla. Scheduled for March 2027.

AAVAHAN is the cultural kingdom (SUIIT students only). INNOVOVATE is the innovation kingdom (open to all colleges). One site joins them into a single experience.

## Repository

| Path | Contents |
|---|---|
| `0-project-brief.md` | Confirmed requirements and decisions |
| `1-refined-prompt.md` | Refined design direction |
| `2-website-plan.md` | Site plan — pages, flows, design system, phases |
| `prototype/` | Interactive homepage prototype |
| `website/` | The site — static, deployed on Vercel |
| `assets/logo-options/` | Candidate logos and mark variants |

## Getting started

```bash
# Prototype → http://localhost:5173
cd prototype
npm install && npm run dev

# Website → http://localhost:5174
cd website
npm install && npm run dev
```

Add `?motion=off` to either address for the reduced-motion version. Content editing and Vercel setup live in `website/README.md`.

## Interface

- Dark obsidian theme — gold accents for AAVAHAN, ice blue for INNOVOVATE
- Cinzel for titles and numbers, Hanken Grotesk for body text
- Home is a 3D scroll journey (Three.js): gates, the bridge between kingdoms, the dragon finale
- Events grid with search and filters; flipping 3D royal pass keepsake
- Registration and T-shirt orders through Google Forms, linked from each event page
- Accessible by default: skip link, keyboard focus, reduced-motion support

## Status

Built: all public pages, schedule, team and gallery. Registration is through Google Forms.

Remaining: sponsors page, real team and gallery content, Google Form links, and the first Vercel deploy. Exact dates, fees and contacts are still being confirmed.

## Tech stack

React 19 · Vite · wouter · Three.js · GSAP + Lenis · Motion · static hosting on Vercel