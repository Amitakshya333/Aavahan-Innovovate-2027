import { useEffect, useRef, useState } from 'react';
import { calm } from '../../lib/motion.js';

/**
 * WebGL war table behind the HTML pins. Pins stay real buttons; each frame the
 * scene tells us where their kingdom sits on screen and we move them there.
 * Calls onFail() if WebGL or the textures cannot load, so the flat table stays.
 * focusEvent links a tower to an event; tagRef is the label that floats above it.
 * Wheel / pinch / the zoom buttons zoom; inset keeps the scene clear of page UI.
 */
const HINT_KEY = 'schedule-swipe-hint-seen';

export default function WarTable({ days, route, assets, activeId, hoverId, focusEvent, inset, built, fastBuild, phone, pinRefs, mapRef, tagRef, onReady, onFail, onPick, onHover, onEventHover, onEventPick, onSwipe }) {
  const canvas = useRef(null), map = useRef(null), cbs = useRef({}), [ready, setReady] = useState(false);
  cbs.current = { onReady, onFail, onPick, onHover, onEventHover, onEventPick, onSwipe };

  useEffect(() => {
    let gone = false, m;
    import('./warTable.js')
      .then(mod => mod.createWarTable(canvas.current, { days, route, assets, phone, calm }))
      .then(x => {
        if (gone) return x.dispose();
        m = map.current = x;
        x.onPick(id => cbs.current.onPick?.(id));
        x.onHover(id => cbs.current.onHover?.(id));
        x.onEventHover(i => cbs.current.onEventHover?.(i));
        x.onEventPick(i => cbs.current.onEventPick?.(i));
        x.onSwipe(d => cbs.current.onSwipe?.(d));
        const spot = {};
        const tagSpot = {};
        x.onFrame((project, projectEvent) => {
          // In the overview a pin past the side of a narrow screen is held at that edge with an
          // arrow pointing out toward its kingdom, so every day can still be picked.
          const box = mapRef.current, id = box?.dataset.active, bw = box?.clientWidth || 0;
          for (const d of days) {
            const el = pinRefs.current[d.id]; if (!el) continue;
            project(d.id, spot);
            let left = spot.x, side = '';
            if (!id && bw) {
              const half = (el.offsetWidth / 2 + 8) / bw * 100;
              if (left < half) { left = half; side = 'l'; } else if (left > 100 - half) { left = 100 - half; side = 'r'; }
            }
            el.style.left = `${left.toFixed(2)}%`; el.style.top = `${spot.y.toFixed(2)}%`;
            if (el.dataset.edge !== side) { if (side) el.dataset.edge = side; else delete el.dataset.edge; }
          }
          if (box && id) { project(id, spot); box.style.setProperty('--fx', `${spot.x.toFixed(1)}%`); box.style.setProperty('--fy', `${spot.y.toFixed(1)}%`); }
          const tag = tagRef.current, ev = tag?.dataset.ev;
          if (tag) {
            const at = ev !== undefined && ev !== '' && projectEvent(+ev, tagSpot);
            tag.classList.toggle('on', !!at);
            if (at) { tag.style.left = `${Math.min(88, Math.max(12, at.x)).toFixed(2)}%`; tag.style.top = `${Math.max(24, at.y).toFixed(2)}%`; }
          }
        });
        setReady(true); cbs.current.onReady?.();
      })
      .catch(err => { if (!gone) { console.warn('War table 3D off:', err); cbs.current.onFail?.(); } });
    return () => {
      gone = true; m?.dispose(); map.current = null;
      for (const d of days) { const el = pinRefs.current[d.id]; if (el) { el.style.left = `${d.pin.x}%`; el.style.top = `${d.pin.y}%`; delete el.dataset.edge; } }
      mapRef.current?.style.removeProperty('--fx'); mapRef.current?.style.removeProperty('--fy');
    };
    // Scene is built once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (built) map.current?.build(fastBuild); }, [built, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  // Insets first: the palace framing reads them when a kingdom is chosen.
  useEffect(() => { map.current?.setInset(inset); }, [inset?.top, inset?.right, inset?.bottom, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { map.current?.setActive(activeId); }, [activeId, ready]);
  useEffect(() => { map.current?.setHover(hoverId); }, [hoverId, ready]);
  useEffect(() => { map.current?.setFocusEvent(focusEvent); }, [focusEvent, ready]);

  useEffect(() => {
    if (!ready) return;
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      if (e.key === '+' || e.key === '=') map.current?.zoomBy(0.8);
      else if (e.key === '-' || e.key === '_') map.current?.zoomBy(1.25);
      else if (e.key === '0') map.current?.resetZoom();
      else {
        // W A S D always pan; arrows pan only while zoomed in, otherwise they change the day.
        const dir = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0], ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0] }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
        if (!dir || (e.key.startsWith('Arrow') && !map.current?.zoomed())) return;
        e.preventDefault(); map.current?.panBy(...dir);
      }
    };
    // Capture runs before the page's own arrow handler, which skips keys already used here.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [ready]);

  // Touch screens: the first time a palace is on screen, a short cue says a swipe travels on.
  // It waits until the map is in view and the camera has arrived, goes after 2.5 s or when
  // the day changes, and never shows again in this browser.
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!ready || !activeId || !matchMedia('(pointer: coarse)').matches || localStorage.getItem(HINT_KEY)) return;
    let wait, hide, shownAt = 0;
    const seen = () => localStorage.setItem(HINT_KEY, '1'), openedAt = performance.now();
    const io = new IntersectionObserver(([e]) => {
      clearTimeout(wait);
      if (!e.isIntersecting || shownAt) return;
      wait = setTimeout(() => {
        io.disconnect(); shownAt = performance.now(); setHint(true);
        hide = setTimeout(() => { setHint(false); seen(); }, 2500);
      }, Math.max(0, 1800 - (performance.now() - openedAt)));
    }, { threshold: 0.6 });
    io.observe(canvas.current);
    return () => { io.disconnect(); clearTimeout(wait); clearTimeout(hide); setHint(false); if (shownAt && performance.now() - shownAt > 400) seen(); };
  }, [ready, activeId]);

  return <>
    <canvas ref={canvas} className="sch-gl" aria-hidden="true" />
    {hint && <p className={`sch-swipe-hint ${calm ? 'is-calm' : ''}`} aria-hidden="true"><span>‹</span> Swipe to travel <span>›</span></p>}
    {ready && (
      <div className="sch-zoom" role="group" aria-label="Map zoom">
        <button onClick={() => map.current?.zoomBy(0.75)} aria-label="Zoom in" title="Zoom in (+)">+</button>
        <button onClick={() => map.current?.zoomBy(1.33)} aria-label="Zoom out" title="Zoom out (−)">−</button>
        <button onClick={() => map.current?.resetZoom()} aria-label="Reset zoom" title="Reset (0)" className="sch-zoom-reset">⤢</button>
      </div>
    )}
  </>;
}
