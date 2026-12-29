import { useEffect, useRef, useState } from 'react';
import { motion, useInView, useSpring } from 'motion/react';
import Sigil from './Sigil.jsx';
import { calm } from '../lib/motion.js';
import { clunk } from '../lib/sfx.js';
/** The 3D pass. It stays still until it is pressed, then turns over. */
// The sigil locks into place the first time the front of the pass is in view.
// `issued` (a real pass) adds the brass clunk and a glint at the lock.
export default function RoyalPass({ k, who, front, back, label, startBack = false, issued = false }) {
  const turn = useSpring(startBack ? 180 : 0, { stiffness: 90, damping: 18 }), [over, setOver] = useState(startBack);
  const box = useRef(null), seen = useInView(box, { once: true, amount: 0.5 }), [lock, setLock] = useState(calm ? false : 'wait'), [glint, setGlint] = useState(false);
  useEffect(() => {
    if (lock !== 'wait' || !seen || over) return;
    // Let the turn-over spring finish before the emblem spins.
    const go = setTimeout(() => setLock(true), startBack ? 450 : 150);
    return () => clearTimeout(go);
  }, [lock, seen, over, startBack]);
  // The ring passes upright at 82% of its 1.6 s turn: that is the lock moment.
  useEffect(() => {
    if (lock !== true) return;
    const at = setTimeout(() => { if (issued) clunk(); setGlint(true); }, 1310);
    return () => clearTimeout(at);
  }, [lock, issued]);
  return <div className="pass-space" ref={box}><motion.button className={`pass ${k.id} ${glint ? 'glint' : ''}`} style={{ rotateY: turn, '--shine': '32% 18%' }} onClick={() => { turn.set(over ? 0 : 180); setOver(!over); }} aria-label={label}>
    {[...Array(7)].map((_, i) => <span key={i} className="edge" style={{ transform: `translateZ(${i - 3}px)` }} />)}
    <span className="face front"><img src={k.logo} width={k.w} height={k.h} alt="" /><span className="big"><Sigil name={who} size={190} lock={lock} /></span><b>{who}</b>{front}</span><span className="face back">{back}</span></motion.button></div>;
}
