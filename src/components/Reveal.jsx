import { motion } from 'motion/react';
import Sigil from './Sigil.jsx';
import { calm } from '../lib/motion.js';

const EASE = [0.22, 1, 0.36, 1];
// Headings and names: blur clears while wide letter spacing settles. Body text: blur and fade only,
// since animating letter spacing on long text reflows every line.
const LOOK = {
  title: { hidden: { opacity: 0, filter: 'blur(8px)', letterSpacing: '0.32em' }, shown: { opacity: 1, filter: 'blur(0px)', letterSpacing: '0em' } },
  body: { hidden: { opacity: 0, filter: 'blur(6px)', y: 6 }, shown: { opacity: 1, filter: 'blur(0px)', y: 0 } },
};
const MARK = { hidden: { opacity: 0, scale: 0.7, rotate: -40 }, shown: { opacity: 1, scale: 1, rotate: 0 } };

/**
 * Credits-style reveal: text arrives like an opening title, a small sigil beside it.
 * `show` controls it from outside; without it the text reveals once when scrolled into view.
 * The text is in the page from the start (only its look animates), so readers and search see it.
 */
export default function Reveal({ as = 'p', variant = 'title', sigil, delay = 0, show, className, children, ...rest }) {
  const Tag = motion[as] ?? motion.p;
  if (calm) {
    const Plain = as;
    return <Plain className={className} {...rest}>{sigil && <span className="reveal-mark" aria-hidden="true"><Sigil name={sigil} size={22} /></span>}{children}</Plain>;
  }
  const look = LOOK[variant] ?? LOOK.title;
  const trigger = show === undefined
    ? { initial: 'hidden', whileInView: 'shown', viewport: { once: true, margin: '0px 0px -12% 0px' } }
    : { initial: 'hidden', animate: show ? 'shown' : 'hidden' };
  return (
    <Tag className={className} {...trigger} {...rest}
      variants={look} transition={{ duration: variant === 'title' ? 1.1 : 0.9, ease: EASE, delay: delay + (sigil ? 0.2 : 0) }}>
      {sigil && (
        <motion.span className="reveal-mark" aria-hidden="true" variants={MARK} transition={{ duration: 0.9, ease: EASE, delay }}>
          <Sigil name={sigil} size={22} />
        </motion.span>
      )}
      {children}
    </Tag>
  );
}
