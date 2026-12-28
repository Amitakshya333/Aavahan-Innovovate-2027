import { useEffect, useRef } from 'react';

/**
 * WebGL clockwork table behind the HTML pins. Pins stay real buttons; each frame the
 * scene tells us where their kingdom sits on screen and we move them there.
 * Calls onFail() if WebGL or the textures cannot load, so the flat table stays.
 */
export default function ClockworkMap({ days, route, assets, activeId, hoverId, built, fastBuild, phone, pinRefs, mapRef, onReady, onFail, onPick, onHover }) {
  const canvas = useRef(null), map = useRef(null), cbs = useRef({});
  cbs.current = { onReady, onFail, onPick, onHover };

  useEffect(() => {
    let gone = false, m;
    import('./clockwork.js')
      .then(mod => mod.createClockworkMap(canvas.current, { days, route, assets, phone }))
      .then(x => {
        if (gone) return x.dispose();
        m = map.current = x;
        x.onPick(id => cbs.current.onPick?.(id));
        x.onHover(id => cbs.current.onHover?.(id));
        const spot = {};
        x.onFrame(project => {
          for (const d of days) {
            const el = pinRefs.current[d.id]; if (!el) continue;
            project(d.id, spot); el.style.left = `${spot.x.toFixed(2)}%`; el.style.top = `${spot.y.toFixed(2)}%`;
          }
          const box = mapRef.current, id = box?.dataset.active;
          if (box && id) { project(id, spot); box.style.setProperty('--fx', `${spot.x.toFixed(1)}%`); box.style.setProperty('--fy', `${(spot.y - 8).toFixed(1)}%`); }
        });
        cbs.current.onReady?.();
      })
      .catch(err => { if (!gone) { console.warn('Clockwork map off:', err); cbs.current.onFail?.(); } });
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

  return <canvas ref={canvas} className="sch-gl" aria-hidden="true" />;
}
