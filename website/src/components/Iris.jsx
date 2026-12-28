import { useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';

// Leave a frame of headroom under the 600 ms visual budget.
const HOLD = 80, OPEN = 450, LIMIT = 575;
const angles = Array.from({ length: 8 }, (_, i) => i * 45);
const overlay = { position: 'fixed', inset: 0, width: '100%', height: '100%', zIndex: 2147483647, pointerEvents: 'none', visibility: 'hidden' };

export default function Iris({ ref }) {
  const svg = useRef(null), blade = useRef(null);

  useImperativeHandle(ref, () => {
    let tween, timer, deadline, closedAt, opening, finish;
    function reset() {
      clearTimeout(timer);
      clearTimeout(deadline);
      tween?.kill();
      finish?.();
      finish = null;
      opening = null;
      closedAt = null;
      if (svg.current) svg.current.style.visibility = 'hidden';
    }

    function open() {
      if (closedAt == null) return Promise.resolve();
      if (opening) return opening;
      clearTimeout(timer);
      opening = new Promise(resolve => {
        finish = resolve;
        const elapsed = performance.now() - closedAt;
        const delay = Math.max(0, HOLD - elapsed);
        tween = gsap.to(blade.current, {
          attr: { transform: 'rotate(0) translate(156 0) scale(1.08)' },
          delay: delay / 1000,
          duration: Math.max(0, Math.min(OPEN, LIMIT - elapsed - delay)) / 1000,
          ease: 'power2.inOut',
          onComplete: reset,
        });
      });
      return opening;
    }

    function close() {
      reset();
      blade.current.setAttribute('transform', 'rotate(28) translate(0 0) scale(1)');
      svg.current.style.visibility = 'visible';
      closedAt = performance.now();
      // Reveal Suspense's loading state if the destination is still downloading.
      timer = setTimeout(open, LIMIT - HOLD);
      deadline = setTimeout(reset, LIMIT);
      return Promise.resolve();
    }
    return { close, open, reset };
  }, []);

  useLayoutEffect(() => {
    const iris = ref.current;
    return () => iris.reset();
  }, [ref]);

  return <svg ref={svg} data-iris="" aria-hidden="true" focusable="false" style={overlay}
    viewBox="-100 -100 200 200" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="iris-brass" x1="0" y1="0" x2="1" y2=".65" gradientUnits="objectBoundingBox">
        <stop stopColor="#3a2c1c" /><stop offset=".62" stopColor="#87683b" /><stop offset="1" stopColor="#c8a45c" />
      </linearGradient>
      <path ref={blade} id="iris-blade" fill="url(#iris-brass)" stroke="#362a1c" strokeWidth=".6"
        d="M0 0 Q64 -35 170 0 A170 170 0 0 1 120.21 120.21 Q70 20.51 0 0Z" />
    </defs>
    {angles.map(angle => <use key={angle} href="#iris-blade" transform={`rotate(${angle})`} />)}
  </svg>;
}
