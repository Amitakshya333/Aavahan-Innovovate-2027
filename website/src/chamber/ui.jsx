import { useEffect } from 'react';
import { Link } from 'wouter';
import Header from '../components/Header.jsx';
import Reveal from '../components/Reveal.jsx';

export function Page({ title, picture, tone = '', wide, children, lead }) {
  useEffect(() => { document.title = `${title} | AAVAHAN × INNOVOVATE 2027`; }, [title]);
  return <div className={`chamber ${tone}`}><a className="skip" href="#content">Skip to content</a><Header full={false} />{picture && <div className="banner" style={{ backgroundImage: `url(${picture})` }} />}
    <main id="content" tabIndex={-1} className={`${wide ? 'wide' : ''} ${picture ? 'under' : ''}`}><Reveal as="h1" key={title} sigil={title} className={/\S{11}/.test(title) ? 'long' : undefined}>{title}</Reveal>{lead && <Reveal key={lead} variant="body" delay={0.35} className="lead">{lead}</Reveal>}{children}</main><Footer /></div>;
}
export const Footer = () => <footer className="foot"><nav aria-label="More pages">{[['/schedule', 'Schedule'], ['/about', 'About'], ['/contact', 'Contact'], ['/terms', 'Terms'], ['/refunds', 'Refunds']].map(([h, l]) => <Link key={h} href={h}>{l}</Link>)}</nav><p>Sambalpur University Institute of Information Technology</p></footer>;
