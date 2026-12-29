import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'wouter';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import gsap from 'gsap';
import Header from '../Header.jsx';
import AtmosphereLayer from './AtmosphereLayer.jsx';
import WarTable from './WarTable.jsx';
import { webglAllowed } from './mapMath.js';
import { rustle } from '../../lib/sfx.js';
import { CONQUEST_ROUTE_D, SCHEDULE_ASSETS, SCHEDULE_DAYS } from '../../content/schedule.js';
import './schedule.css';

const INTRO_KEY = 'aavahan-schedule-intro-v2';

// 3D war table needs WebGL2; `?webgl=off` forces the flat painted table.
const canWarTable = (() => {
  if (!webglAllowed(window.location.search)) return false;
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
})();

const dayFromUrl = () => {
  const id = new URLSearchParams(window.location.search).get('day');
  return SCHEDULE_DAYS.some(d => d.id === id) ? id : null;
};

const syncUrl = (id) => {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('day', id);
  else url.searchParams.delete('day');
  window.history.replaceState(null, '', url.pathname + url.search + url.hash);
};

export default function SchedulePage() {
  const reduce = useReducedMotion();
  const [introDone, setIntroDone] = useState(() => {
    try { return sessionStorage.getItem(INTRO_KEY) === '1'; } catch { return false; }
  });
  const [view, setView] = useState('map');
  const [activeId, setActiveId] = useState(dayFromUrl);
  const [hoverId, setHoverId] = useState(null);
  const [mobile, setMobile] = useState(() => window.innerWidth < 600);
  const [wide, setWide] = useState(() => window.innerWidth >= 1100);
  const [narrow, setNarrow] = useState(() => window.innerWidth < 900);
  const decreeRef = useRef(null);
  const pinRefs = useRef({});
  const mapRef = useRef(null);
  const tagRef = useRef(null);
  const [focusEv, setFocusEv] = useState(null);
  const [touched, setTouched] = useState(() => !!dayFromUrl());
  const [gl, setGl] = useState(canWarTable ? 'loading' : 'off');
  const [fastBuild] = useState(introDone);
  const table3d = gl !== 'off' && !reduce;
  const is3d = table3d && gl === 'on';
  // Full-screen table whenever the 3D map is in use; the flat fallback keeps the framed box.
  const full = table3d && view === 'map';

  const active = useMemo(() => SCHEDULE_DAYS.find(d => d.id === activeId) || null, [activeId]);
  // Screen space covered by page UI, so the 3D view centres in what is left.
  const inset = useMemo(() => !full ? null : active
    ? (narrow ? { top: 40, right: 0, bottom: 80 } : { top: 110, right: wide ? 440 : 0, bottom: 150 })
    : (narrow ? { top: 0, right: 0, bottom: 80 } : { top: wide ? 170 : 150, right: 0, bottom: 100 }), [full, active, wide, narrow]);
  const theme = active?.theme || 'default';

  useEffect(() => { document.title = 'Schedule | AAVAHAN × INNOVOVATE 2027'; }, []);
  useEffect(() => {
    const phone = window.matchMedia('(max-width: 599px)'), desk = window.matchMedia('(min-width: 1100px)'), slim = window.matchMedia('(max-width: 899px)');
    const onPhone = () => { setMobile(phone.matches); setWide(desk.matches); setNarrow(slim.matches); };
    onPhone();
    phone.addEventListener('change', onPhone); desk.addEventListener('change', onPhone); slim.addEventListener('change', onPhone);
    return () => { phone.removeEventListener('change', onPhone); desk.removeEventListener('change', onPhone); slim.removeEventListener('change', onPhone); };
  }, []);

  // Opening cinematic — once per session, skippable.
  useEffect(() => {
    if (introDone || reduce) { setIntroDone(true); return; }
    const ctx = gsap.context(() => {
      gsap.timeline({ defaults: { ease: 'power2.out' }, onComplete: finishIntro })
        .fromTo('.sch-intro-table', { scale: 1.08, opacity: 0.15 }, { scale: 1, opacity: 1, duration: 1.5 })
        .fromTo('.sch-intro-sweep', { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 1.25 }, '-=1.15')
        .fromTo('.sch-intro-copy', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.7 }, '-=0.9')
        .to('.sch-intro', { opacity: 0, duration: 0.55, delay: 0.35 });
    });
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function finishIntro() {
    setIntroDone(true);
    try { sessionStorage.setItem(INTRO_KEY, '1'); } catch {}
  }

  useEffect(() => {
    if (introDone || reduce) return;
    const onKey = (e) => { if (e.key === 'Escape') finishIntro(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [introDone, reduce]);

  const openDay = useCallback((id, scroll = true) => {
    setView('map');
    setActiveId(id);
    setTouched(true);
    syncUrl(id);
    if (scroll && window.innerWidth < 1100) {
      setTimeout(() => decreeRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }), 140);
    }
  }, [reduce]);

  const closeDay = useCallback(() => {
    const lastId = activeId;
    setActiveId(null);
    syncUrl(null);
    if (lastId) pinRefs.current[lastId]?.focus();
  }, [activeId]);

  const activeIndex = active ? SCHEDULE_DAYS.indexOf(active) : -1;
  const prevDay = activeIndex > 0 ? SCHEDULE_DAYS[activeIndex - 1] : null;
  const nextDay = activeIndex >= 0 && activeIndex < SCHEDULE_DAYS.length - 1 ? SCHEDULE_DAYS[activeIndex + 1] : null;
  const stepDay = useCallback((d) => { if (d) openDay(d.id, false); }, [openDay]);
  // Direction of travel between days drives the swipe animations (-1 back, 1 forward, 0 from the overview).
  const [travel, setTravel] = useState({ idx: activeIndex, dir: 0 });
  if (travel.idx !== activeIndex) setTravel({ idx: activeIndex, dir: travel.idx < 0 || activeIndex < 0 ? 0 : activeIndex > travel.idx ? 1 : -1 });
  // The decree turns like parchment when travelling from one day to another (sound only with the music on).
  useEffect(() => { if (travel.dir) rustle(); }, [travel]);
  const dir = travel.dir;
  useEffect(() => { setFocusEv(null); }, [activeId]);

  const pickEvent = useCallback((i) => {
    setFocusEv(i);
    const ev = active?.events[i];
    if (ev) document.getElementById(`sch-ev-${ev.id}`)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
  }, [active, reduce]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e) => {
      if (e.key === 'Escape') return closeDay();
      if (e.defaultPrevented || e.target.closest?.('input, textarea, select')) return;
      if (e.key === 'ArrowLeft' && prevDay) stepDay(prevDay);
      if (e.key === 'ArrowRight' && nextDay) stepDay(nextDay);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, closeDay, prevDay, nextDay, stepDay]);

  // Gentle camera move inside the table's own frame, never pushing it outside.
  const cameraStyle = useMemo(() => {
    if (!active || reduce || is3d) return undefined;
    const tx = (50 - active.pin.x) * 0.7;
    const ty = (50 - active.pin.y) * 0.7;
    return { transform: `scale(1.07) translate(${tx}%, ${ty}%)` };
  }, [active, reduce, is3d]);

  const focusStyle = active
    ? { '--fx': `${active.pin.x}%`, '--fy': `${active.pin.y}%` }
    : undefined;

  return (
    <motion.div
      className={`sch-page theme-${theme} ${active ? 'is-open' : ''} ${full ? 'is-full' : ''}`}
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      <a className="skip" href="#sch-main">Skip to schedule</a>
      <Header full={false} />
      <div className="sch-bg" style={{ backgroundImage: `url(${SCHEDULE_ASSETS.chamber})` }} aria-hidden="true" />
      <div className="sch-smoke" aria-hidden="true" />

      <main id="sch-main" className="sch-main" tabIndex={-1}>
        <div className="sch-head">
          <div className="sch-identity">
            <p className="sch-kicker">Aavahan × Innovovate · 11–16 March 2027</p>
            <h1 className="sch-title">The Chronicles of the Fest</h1>
            <p className="sch-sub">Six days. Seven kingdoms. One convergence.</p>
          </div>
          <div className="sch-view-toggle" role="group" aria-label="Schedule view">
            <button aria-pressed={view === 'map'} onClick={() => setView('map')}>Map View</button>
            <span aria-hidden="true" />
            <button aria-pressed={view === 'list'} onClick={() => setView('list')}>List View</button>
          </div>
        </div>

        {view === 'list' ? <ListView days={SCHEDULE_DAYS} /> : (
          <div className={`sch-stage ${active ? 'is-open' : ''}`} style={focusStyle}>
            <section className="sch-map-wrap" aria-label="The Painted Table">
              <div className="sch-table-edge">
                <div className={`sch-map ${is3d ? 'is-3d' : ''}`} ref={mapRef} data-active={activeId || undefined}>
                  {table3d && (
                    <WarTable
                      days={SCHEDULE_DAYS}
                      route={CONQUEST_ROUTE_D}
                      assets={SCHEDULE_ASSETS}
                      activeId={activeId}
                      hoverId={hoverId}
                      focusEvent={focusEv}
                      inset={inset}
                      onSwipe={(d) => stepDay(d > 0 ? nextDay : prevDay)}
                      built={introDone}
                      fastBuild={fastBuild}
                      phone={mobile}
                      pinRefs={pinRefs}
                      mapRef={mapRef}
                      tagRef={tagRef}
                      onReady={() => setGl('on')}
                      onFail={() => setGl('off')}
                      onPick={openDay}
                      onHover={setHoverId}
                      onEventHover={setFocusEv}
                      onEventPick={pickEvent}
                    />
                  )}
                  <div className="sch-camera" style={cameraStyle}>
                    <img
                      className="sch-table-img"
                      src={SCHEDULE_ASSETS.table}
                      alt="Carved wooden Painted Table showing the six kingdoms"
                      draggable="false"
                    />
                    <img
                      className={`sch-table-lit ${active ? 'on' : ''}`}
                      src={SCHEDULE_ASSETS.illuminated}
                      alt=""
                      aria-hidden="true"
                      draggable="false"
                      loading="lazy"
                    />
                    <svg className="sch-route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                      <path className="sch-route-cut" d={CONQUEST_ROUTE_D} pathLength="100" />
                      <path className={`sch-route-line ${introDone ? 'drawn' : ''}`} d={CONQUEST_ROUTE_D} pathLength="100" />
                      <path className="sch-route-focus" d={CONQUEST_ROUTE_D} pathLength="100" />
                    </svg>
                    <div className="sch-map-shade" aria-hidden="true" />
                    <div className="sch-focus-light" aria-hidden="true" />
                    {SCHEDULE_DAYS.map(d => {
                      const isActive = activeId === d.id;
                      const isHover = hoverId === d.id;
                      const subdued = (activeId && !isActive) || (hoverId && !isHover);
                      return (
                        <button
                          key={d.id}
                          ref={(el) => { if (el) pinRefs.current[d.id] = el; else delete pinRefs.current[d.id]; }}
                          className={`sch-pin theme-${d.theme} ${isActive ? 'active' : ''} ${subdued ? 'subdued' : ''}`}
                          style={{ left: `${d.pin.x}%`, top: `${d.pin.y}%`, '--tone': d.accent, '--tone-soft': d.accentSoft }}
                          onClick={() => openDay(d.id)}
                          onMouseEnter={() => setHoverId(d.id)}
                          onMouseLeave={() => setHoverId(null)}
                          onFocus={() => setHoverId(d.id)}
                          onBlur={() => setHoverId(null)}
                          aria-pressed={isActive}
                          aria-label={`${d.day}: ${d.kingdom}, ${d.date}`}
                        >
                          <span className="sch-pin-base sch-pin-emblem" aria-hidden="true">
                            <span className="sch-pin-face">
                              <img src={d.sigil} alt="" loading="lazy" />
                              <span className="sch-pin-sheen" />
                            </span>
                          </span>
                          <span className="sch-pin-label">
                            <span className="sch-pin-name">{d.kingdom}</span>
                            <span className="sch-pin-date">{d.day} · {d.date.replace(', 2027', '')}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="sch-map-candle" aria-hidden="true" />
                  <AtmosphereLayer theme={theme} reducedMotion={!!reduce} isMobile={mobile} />
                  {is3d && (
                    <div className="sch-tower-tag" ref={tagRef} data-ev={focusEv ?? undefined} aria-hidden="true">
                      {active && focusEv !== null && active.events[focusEv] && <>
                        <span className="sch-tower-tag-name">{active.events[focusEv].name}</span>
                        <span className="sch-tower-tag-time">{active.events[focusEv].time}</span>
                      </>}
                    </div>
                  )}
                  <AnimatePresence>
                    {active ? (
                      <motion.div
                        key="map-ui"
                        className="sch-map-ui"
                        initial={reduce ? false : { opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.35 }}
                      >
                        <button className="sch-map-back" onClick={closeDay}>
                          <span aria-hidden="true">←</span> All kingdoms
                        </button>
                        <div className="sch-map-pager" role="group" aria-label="Change day">
                          <button
                            className="sch-map-step"
                            onClick={() => stepDay(prevDay)}
                            disabled={!prevDay}
                            aria-label={prevDay ? `Previous day: ${prevDay.day}, ${prevDay.kingdom}` : 'No earlier day'}
                          >
                            <span aria-hidden="true">‹</span>
                          </button>
                          <AnimatePresence mode="wait" initial={false}>
                            <motion.span
                              key={active.id}
                              className="sch-map-pager-label"
                              custom={dir}
                              variants={swipeText}
                              initial={reduce ? false : 'enter'}
                              animate="center"
                              exit={reduce ? { opacity: 0 } : 'exit'}
                              aria-live="polite"
                            >
                              <span className="sch-map-pager-day">{active.day} of {String(SCHEDULE_DAYS.length).padStart(2, '0')}</span>
                              <span className="sch-map-pager-name">{active.kingdom}</span>
                            </motion.span>
                          </AnimatePresence>
                          <button
                            className="sch-map-step"
                            onClick={() => stepDay(nextDay)}
                            disabled={!nextDay}
                            aria-label={nextDay ? `Next day: ${nextDay.day}, ${nextDay.kingdom}` : 'No later day'}
                          >
                            <span aria-hidden="true">›</span>
                          </button>
                        </div>
                      </motion.div>
                    ) : introDone && !touched && (
                      <motion.p
                        key="map-hint"
                        className="sch-map-hint"
                        style={{ x: '-50%' }}
                        initial={reduce ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.5, delay: reduce ? 0 : 1.2 }}
                      >
                        Choose a house to raise its stronghold
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              <div className="sch-selector" role="group" aria-label="Choose a day">
                {SCHEDULE_DAYS.map(d => (
                  <button
                    key={d.id}
                    className={`sch-sel ${activeId === d.id ? 'active' : ''}`}
                    style={{ '--tone': d.accent }}
                    onClick={() => openDay(d.id)}
                    aria-pressed={activeId === d.id}
                  >
                    <img src={d.sigil} alt="" loading="lazy" />
                    <span className="sch-sel-text">
                      <span className="sch-sel-day">{d.day}</span>
                      <span className="sch-sel-name">{d.kingdom}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>

            <div className="sch-decree-slot" ref={decreeRef}>
              <AnimatePresence custom={dir}>
                {active && (
                  <RoyalDecree
                    dir={dir}
                    key={active.id}
                    day={active}
                    onClose={closeDay}
                    reduce={reduce}
                    focusEv={focusEv}
                    onFocusEv={setFocusEv}
                  />
                )}
              </AnimatePresence>
            </div>
          </div>
        )}
      </main>

      <AnimatePresence>
        {!introDone && !reduce && (
          <motion.div className="sch-intro" initial={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-label="Schedule introduction">
            <div className="sch-intro-table" style={{ backgroundImage: `url(${SCHEDULE_ASSETS.table})` }} />
            <div className="sch-intro-scrim" />
            <div className="sch-intro-sweep" aria-hidden="true" />
            <div className="sch-intro-copy">
              <p className="sch-intro-kicker">Aavahan × Innovovate</p>
              <h2 className="sch-intro-title">The Chronicles of the Fest</h2>
              <p className="sch-intro-sub">Six days. Seven kingdoms. One epic convergence.</p>
              <button className="sch-intro-enter" onClick={finishIntro} autoFocus>Explore the Realm</button>
              <button className="sch-intro-skip" onClick={finishIntro}>Skip intro</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// Swipe between days (along the direction of travel); grow in from the overview.
const EASE = [0.22, 1, 0.36, 1];
const swipeText = {
  enter: (d) => ({ opacity: 0, x: d * 28, filter: 'blur(4px)' }),
  center: { opacity: 1, x: 0, filter: 'blur(0px)', transition: { duration: 0.34, ease: EASE } },
  exit: (d) => ({ opacity: 0, x: d * -28, filter: 'blur(4px)', transition: { duration: 0.2, ease: 'easeIn' } }),
};
const decreeMotion = {
  enter: (d) => d ? { opacity: 0, x: d * 64, scale: 0.98 } : { opacity: 0, scale: 0.9, y: 18, clipPath: 'inset(0 0 100% 0 round 2px)' },
  center: { opacity: 1, x: 0, y: 0, scale: 1, clipPath: 'inset(0 0 0% 0 round 2px)', transition: { duration: 0.6, ease: EASE } },
  exit: (d) => d ? { opacity: 0, x: d * -64, scale: 0.98, transition: { duration: 0.22, ease: 'easeIn' } } : { opacity: 0, scale: 0.96, y: 10, transition: { duration: 0.25, ease: 'easeIn' } },
};

function RoyalDecree({ day, dir = 0, onClose, reduce, focusEv, onFocusEv }) {
  return (
    <motion.article
      className={`sch-decree theme-${day.theme}`}
      style={{ '--tone': day.accent, transformOrigin: '50% 0%' }}
      custom={dir}
      variants={decreeMotion}
      initial={reduce ? false : 'enter'}
      animate="center"
      exit={reduce ? { opacity: 0 } : 'exit'}
      aria-label={`${day.day}: ${day.kingdom} decree`}
    >
      <button className="sch-back" onClick={onClose}>
        <span aria-hidden="true">←</span> Return to the Painted Table
      </button>

      <header className="sch-decree-head">
        <img className="sch-decree-sigil" src={day.sigil} alt="" />
        <div>
          <p className="sch-decree-house">{day.house}</p>
          <h2 className="sch-decree-kingdom">{day.kingdom}</h2>
          <p className="sch-decree-date">{day.weekday}, {day.date} · {day.day}</p>
        </div>
      </header>

      {day.motto && <p className="sch-decree-motto">{day.motto}</p>}
      <div className="sch-decree-rule" aria-hidden="true"><span /></div>

      {day.restDay ? (
        <p className="sch-rest">No official events scheduled. The realm gathers its strength for the days ahead.</p>
      ) : (
        <ul className="sch-events">
          {day.events.map((ev, i) => (
            <motion.li
              key={ev.id}
              id={`sch-ev-${ev.id}`}
              className={`sch-event ${focusEv === i ? 'is-linked' : ''}`}
              onMouseEnter={() => onFocusEv(i)}
              onMouseLeave={() => onFocusEv(null)}
              onFocus={() => onFocusEv(i)}
              onBlur={() => onFocusEv(null)}
              initial={reduce ? false : { opacity: 0, y: 12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.45, ease: EASE, delay: reduce ? 0 : 0.06 * i + 0.18 }}
              style={{ transformOrigin: '0% 50%' }}
            >
              <h3 className="sch-event-name">
                {ev.slug ? <Link href={`/event/${ev.slug}`}>{ev.name}</Link> : ev.name}
              </h3>
              <p className="sch-event-meta">
                <span className="sch-event-time">{ev.time}</span>
                <span className="sch-dot" aria-hidden="true">·</span>
                <span>{ev.category}</span>
                {ev.fest && ev.fest !== 'FEST' && <><span className="sch-dot" aria-hidden="true">·</span><span>{ev.fest}</span></>}
                {ev.venue && <><span className="sch-dot" aria-hidden="true">·</span><span>{ev.venue}</span></>}
              </p>
              {ev.description && <p className="sch-event-desc">{ev.description}</p>}
            </motion.li>
          ))}
        </ul>
      )}

      <footer className="sch-decree-foot">
        <span className="sch-wax" aria-hidden="true"><img src={day.sigil} alt="" /></span>
        <p>{day.atmosphereLabel}</p>
      </footer>
    </motion.article>
  );
}

function ListView({ days }) {
  return (
    <div className="sch-list" aria-label="Schedule list view">
      {days.map(d => (
        <section key={d.id} className={`sch-list-day theme-${d.theme}`}>
          <div className="sch-list-head">
            <img className="sch-list-sigil" src={d.sigil} alt="" loading="lazy" />
            <div>
              <p className="sch-list-daynum">{d.day} · {d.date}</p>
              <h2>{d.kingdom}</h2>
              <p className="sch-list-house">{d.house}</p>
            </div>
          </div>
          {d.restDay ? (
            <p className="sch-list-rest">No official events scheduled.</p>
          ) : (
            <ul className="sch-list-events">
              {d.events.map(ev => (
                <li key={ev.id} className="sch-list-event">
                  <span className="sch-list-time">{ev.time}</span>
                  <span className="sch-list-name">{ev.slug ? <Link href={`/event/${ev.slug}`}>{ev.name}</Link> : ev.name}</span>
                  <span className="sch-list-cat">{ev.category}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
