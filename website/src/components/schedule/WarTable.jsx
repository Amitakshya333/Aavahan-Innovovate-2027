import { useEffect, useRef } from 'react';

/**
 * WebGL war table behind the HTML pins. Pins stay real buttons; each frame the
 * scene tells us where their kingdom sits on screen and we move them there.
 * Calls onFail() if WebGL or the textures cannot load, so the flat table stays.
 * focusEvent links a tower to an event; tagRef is the label that floats above it.
 */
export default function WarTable({ days, route, assets, activeId, hoverId, focusEvent, built, fastBuild, phone, pinRefs, mapRef, tagRef, onReady, onFail, onPick, onHover, onEventHover, onEventPick }) {
  const canvas = useRef(null), map = useRef(null), cbs = useRef({});
  cbs.current = { onReady, onFail, onPick, onHover, onEventHover, onEventPick };

  useEffect(() => {
    let gone = false, m;
    import('./warTable.js')
      .then(mod => mod.createWarTable(canvas.current, { days, route, assets, phone }))
      .then(x => {
        if (gone) return x.dispose();
        m = map.current = x;
        x.onPick(id => cbs.current.onPick?.(id));
        x.onHover(id => cbs.current.onHover?.(id));
        x.onEventHover(i => cbs.current.onEventHover?.(i));
        x.onEventPick(i => cbs.current.onEventPick?.(i));
        const spot = {};
        const tagSpot = {};
        x.onFrame((project, projectEvent) => {
          for (const d of days) {
            const el = pinRefs.current[d.id]; if (!el) continue;
            project(d.id, spot); el.style.left = `${spot.x.toFixed(2)}%`; el.style.top = `${spot.y.toFixed(2)}%`;
          }
          const box = mapRef.current, id = box?.dataset.active;
          if (box && id) { project(id, spot); box.style.setProperty('--fx', `${spot.x.toFixed(1)}%`); box.style.setProperty('--fy', `${spot.y.toFixed(1)}%`); }
          const tag = tagRef.current, ev = tag?.dataset.ev;
          if (tag) {
            const at = ev !== undefined && ev !== '' && projectEvent(+ev, tagSpot);
            tag.classList.toggle('on', !!at);
            if (at) { tag.style.left = `${Math.min(88, Math.max(12, at.x)).toFixed(2)}%`; tag.style.top = `${Math.max(24, at.y).toFixed(2)}%`; }
          }
        });
        cbs.current.onReady?.();
      })
      .catch(err => { if (!gone) { console.warn('War table 3D off:', err); cbs.current.onFail?.(); } });
    return () => {
      gone = true; m?.dispose(); map.current = null;
      for (const d of days) { const el = pinRefs.current[d.id]; if (el) { el.style.left = `${d.pin.x}%`; el.style.top = `${d.pin.y}%`; } }
      mapRef.current?.style.removeProperty('--fx'); mapRef.current?.style.removeProperty('--fy');
    };
    // Scene is built once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ready = !!map.current;
  useEffect(() => { if (built) map.current?.build(fastBuild); }, [built, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { map.current?.setActive(activeId); }, [activeId, ready]);
  useEffect(() => { map.current?.setHover(hoverId); }, [hoverId, ready]);
  useEffect(() => { map.current?.setFocusEvent(focusEvent); }, [focusEvent, ready]);

  return <canvas ref={canvas} className="sch-gl" aria-hidden="true" />;
}
