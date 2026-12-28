import { useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { tick } from '../sfx.js';

// A brass iris of 8 blades between pages. Link clicks close it before the route changes
// (CLOSE ms), back and forward cover at once; then it holds a beat and opens (OPEN ms).
const CLOSE = 220, HOLD = 70, OPEN = 380, STUCK = 1400;
const SHUT = 'rotate(28) translate(0 0) scale(1)', WIDE = 'rotate(-14) translate(160 0) scale(1.08)';
const angles = Array.from({ length: 8 }, (_, i) => i * 45);
const overlay = { position: 'fixed', inset: 0, width: '100%', height: '100%', zIndex: 2147483647, pointerEvents: 'none', visibility: 'hidden' };

export default function Iris({ ref }) {
  const svg = useRef(null), blade = useRef(null), hub = useRef(null);

  useImperativeHandle(ref, () => {
    let tween, timer, shut = false;
    const show = on => { if (svg.current) svg.current.style.visibility = on ? 'visible' : 'hidden'; };
    function reset() {
      clearTimeout(timer); tween?.kill(); shut = false; show(false);
      blade.current?.setAttribute('transform', WIDE); hub.current && gsap.set(hub.current, { opacity: 0, scale: 0.4, svgOrigin: '0 0' });
    }
    // Closed now, no motion: for back/forward and programmatic navigation.
    function cover() {
      tween?.kill(); clearTimeout(timer);
      blade.current.setAttribute('transform', SHUT); gsap.set(hub.current, { opacity: 1, scale: 1, svgOrigin: '0 0' }); show(true); shut = true;
      timer = setTimeout(open, STUCK); // never leave the page covered
    }
    // Blades swing shut; resolves when closed.
    function close() {
      reset(); show(true);
      return new Promise(done => {
        tween = gsap.timeline({ onComplete: () => { shut = true; timer = setTimeout(open, STUCK); done(); } })
          .to(blade.current, { attr: { transform: SHUT }, duration: CLOSE / 1000, ease: 'power2.in' }, 0)
          .to(hub.current, { opacity: 1, scale: 1, duration: CLOSE / 1000 * 0.6, ease: 'back.out(2)' }, CLOSE / 1000 * 0.45);
      });
    }
    function open() {
      if (!shut) return;
      shut = false; clearTimeout(timer); tween?.kill();
      tween = gsap.timeline({ delay: HOLD / 1000, onStart: tick, onComplete: reset })
        .to(hub.current, { opacity: 0, scale: 0.4, duration: 0.16, ease: 'power2.in' }, 0)
        .to(blade.current, { attr: { transform: WIDE }, duration: OPEN / 1000, ease: 'power3.out' }, 0.04);
    }
    return { close, cover, open, reset, get shut() { return shut; } };
  }, []);

  useLayoutEffect(() => { const iris = ref.current; iris?.reset(); return () => iris?.reset(); }, [ref]);

  return <svg ref={svg} data-iris="" aria-hidden="true" focusable="false" style={overlay}
    viewBox="-100 -100 200 200" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="iris-brass" x1="0" y1="0" x2="1" y2=".65" gradientUnits="objectBoundingBox">
        <stop stopColor="#2e2316" /><stop offset=".55" stopColor="#7d5f35" /><stop offset=".85" stopColor="#b8934f" /><stop offset="1" stopColor="#d9b56c" />
      </linearGradient>
      <radialGradient id="iris-hub"><stop stopColor="#f0d28a" /><stop offset=".55" stopColor="#a8813f" /><stop offset="1" stopColor="#3a2c1c" /></radialGradient>
      <path ref={blade} id="iris-blade" fill="url(#iris-brass)" stroke="#1c150c" strokeWidth=".9" strokeLinejoin="round" transform={WIDE}
        d="M0 0 Q64 -35 170 0 A170 170 0 0 1 120.21 120.21 Q70 20.51 0 0Z" />
    </defs>
    {angles.map(angle => <use key={angle} href="#iris-blade" transform={`rotate(${angle})`} />)}
    {/* The hub: a small engraved boss where the blades meet. */}
    <g ref={hub} opacity="0">
      <circle r="9" fill="url(#iris-hub)" stroke="#1c150c" strokeWidth=".8" />
      <circle r="5.5" fill="none" stroke="#3a2c1c" strokeWidth=".6" />
      <path d="M0 -3.2 L3.2 0 L0 3.2 L-3.2 0Z" fill="#2e2316" />
    </g>
  </svg>;
}
