import { useState } from 'react';
import RoyalPass from './RoyalPass.jsx';
import { KINGDOMS } from '../content/kingdoms.js';
import { useSite } from '../lib/site.jsx';
export default function Pass() {
  const { fest } = useSite(), [name, setName] = useState(''), [side, setSide] = useState(0), k = KINGDOMS[side], who = name.trim() || 'Your name';
  return <section className="pass-section" id="pass"><div className="wrap"><div className="pass-copy"><h2>Your royal pass</h2><p>Write a name to forge your own pass. It is a keepsake to share, not an entry ticket, and it is not saved.</p>
      <label className="field">Name on the pass<input value={name} maxLength={22} autoComplete="off" placeholder="Your name" onChange={e => setName(e.target.value)} /></label>
      <div className="filters" role="group" aria-label="Kingdom on the pass">{KINGDOMS.map((q, i) => <button key={q.id} className={`chip ${q.id}`} aria-pressed={side === i} onClick={() => setSide(i)}>{q.name}</button>)}</div></div>
    <RoyalPass key={side} k={k} who={who} label={`Sample ${k.name} pass for ${who}. Press to turn it over.`} front={<small>Sample pass</small>} back={<><span className="qr">Beyond<br />the Wall</span><b>{fest.date_label}</b><small>SUIIT campus, Burla</small></>} /></div></section>;
}
