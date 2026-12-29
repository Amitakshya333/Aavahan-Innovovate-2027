import { useCallback, useLayoutEffect, useRef } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import gsap from 'gsap';
import { useSite } from '../lib/site.jsx';
import { calm } from '../lib/motion.js';
import { tick } from '../lib/sfx.js';

/** Switching kingdom turns the tiles in view up from the board, hinged at their bottom edge, with soft brass ticks. */
function useTileFlip(box, kingdom, setAuto) {
  const last = useRef(kingdom), flip = useRef(null);
  useLayoutEffect(() => {
    if (last.current === kingdom) return; last.current = kingdom;
    if (calm || !box.current) return;
    const tiles = [...box.current.querySelectorAll('.tile')].filter(t => { const r = t.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
    if (!tiles.length) return;
    // auto-animate would also move these tiles; pause it for the flip (search typing keeps it).
    setAuto(false); flip.current?.kill(); gsap.killTweensOf(tiles);
    let n = 0;
    flip.current = gsap.fromTo(tiles, { rotateX: -90, opacity: 0, transformOrigin: '50% 100%' }, {
      rotateX: 0, opacity: 1, duration: 0.6, ease: 'back.out(1.4)', clearProps: 'transform,opacity,transformOrigin',
      stagger: { each: 0.05, onStart: () => { if (n++ % 2 === 0 && n <= 12) tick(); } },
      onComplete: () => setAuto(true), onInterrupt: () => setAuto(true),
    });
  }, [kingdom]); // eslint-disable-line react-hooks/exhaustive-deps
}

export default function Events({ filter, setFilter, ui }) {
  const { kingdoms } = useSite(), [auto, setAuto] = useAutoAnimate({ duration: 320 }), list = useRef(null), box = useCallback(el => { list.current = el; auto(el); }, [auto]), { kingdom, q } = filter, find = q.trim().toLowerCase(), hit = (...words) => words.join(' ').toLowerCase().includes(find);
  const shown = kingdoms.map((k, side) => ({ ...k, side, groups: kingdom !== 'all' && kingdom !== k.id ? [] : k.groups.map(g => ({ ...g, events: g.events.filter(e => hit(e.name, g.name, k.name)) })).filter(g => g.events.length) })).filter(k => k.groups.length), total = shown.reduce((n, k) => n + k.groups.reduce((m, g) => m + g.events.length, 0), 0);
  useTileFlip(list, kingdom, setAuto);
  return <section className="events" id="events"><div className="wrap">
    <div className="events-top"><h2>Choose your contest</h2><label className="search"><span className="sr">Search events</span><input type="search" placeholder="Search events" value={q} onChange={e => setFilter({ ...filter, q: e.target.value })} /></label></div>
    <div className="filters" role="group" aria-label="Kingdom">{[{ id: 'all', name: 'All events' }, ...kingdoms].map(k => <button key={k.id} className={`chip ${k.id}`} aria-pressed={kingdom === k.id} onClick={() => setFilter({ ...filter, kingdom: k.id })}>{k.name}</button>)}</div>
    <p className="tally" aria-live="polite">{total} {total === 1 ? 'event' : 'events'}</p>
    <div ref={box}>{shown.map(k => <section key={k.id} className={`realm ${k.id}`} aria-label={k.name}><header><h3>{k.name}</h3><p>{k.who}</p></header>
      <ul className="tiles">{k.groups.map(g => <li key={g.id} id={`group-${g.id}`}><div className="tile">
        <img src={`/scenes/${g.id}.webp`} width="1800" height="1200" alt="" loading="lazy" /><div className="tile-body"><div className="tile-head"><h4>{g.name}</h4>{g.more && <p>{g.more}</p>}</div><ul className="picks">{g.events.map(e => <li key={e.slug}><button onClick={() => ui.openEvent(e)}>{e.name}</button></li>)}</ul></div></div></li>)}</ul></section>)}</div>
    {!total && <p className="none">No event matches that search. <button className="text" onClick={() => setFilter({ kingdom: 'all', q: '' })}>Show all events</button></p>}
  </div></section>;
}
