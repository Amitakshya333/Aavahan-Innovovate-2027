import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Header from '../components/Header.jsx';
import { Footer } from '../components/Page.jsx';
import { teamData } from '../content/team.js';
import './Team.css';

const TEAM_ASSETS = {
  frame: '/teamassets/royal-frame.png',
  nameplate: '/teamassets/nameplate.png',
  placeholder: '/team/members/placeholder.svg',
};

function routeWithRealm(realmId) {
  const url = new URL(window.location.href);
  if (realmId) url.searchParams.set('realm', realmId);
  else url.searchParams.delete('realm');
  window.history.pushState({ ...window.history.state, teamRealm: realmId }, '', `${url.pathname}${url.search}${url.hash}`);
}

function scatterFor(id) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const angle = (hash % 628) / 100;
  return {
    x: Math.round(Math.cos(angle) * 24),
    y: Math.round(Math.sin(angle) * 18),
    rotate: Math.round(Math.sin(angle * 1.7) * 7),
  };
}

function EmberField() {
  return (
    <div className="team-embers" aria-hidden="true">
      {Array.from({ length: 9 }, (_, index) => (
        <i
          key={index}
          style={{
            '--ember-left': `${8 + ((index * 37) % 85)}%`,
            '--ember-delay': `${(index * 1.7) % 8}s`,
            '--ember-duration': `${8 + ((index * 13) % 7)}s`,
            '--ember-drift': `${((index % 2 ? 1 : -1) * (12 + (index * 11) % 22))}px`,
          }}
        />
      ))}
    </div>
  );
}

function BookButton({ realm, phase, selected, reducedMotion, onOpen, selectedRef }) {
  const [bookMissing, setBookMissing] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);
  const opening = phase === 'opening' && selected;
  const revealPages = bookOpen || opening;

  return (
    <motion.button
      ref={selected ? selectedRef : undefined}
      type="button"
      className={`team-book team-book--${realm.id}${selected ? ' is-selected' : ''}`}
      aria-label={`Open the ${realm.name} chronicle`}
      disabled={phase === 'opening'}
      layout
      initial={false}
      animate={phase === 'opening' && !selected
        ? { opacity: 0, scale: 0.78, y: 18 }
        : { opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.76, y: 18, transition: { duration: reducedMotion ? 0.08 : 0.28 } }}
      transition={{
        layout: { duration: reducedMotion ? 0.12 : 0.9, ease: [0.22, 1, 0.36, 1] },
        default: { duration: reducedMotion ? 0.12 : 0.72, ease: [0.22, 1, 0.36, 1] },
      }}
      whileHover={phase === 'selection' && !reducedMotion ? { y: -8, rotateX: -2, rotateY: realm.id === 'aavahan' ? 3 : -3 } : undefined}
      whileTap={phase === 'selection' ? { scale: 0.98 } : undefined}
      onHoverStart={() => phase === 'selection' && setBookOpen(true)}
      onHoverEnd={() => !opening && setBookOpen(false)}
      onFocus={() => phase === 'selection' && setBookOpen(true)}
      onBlur={() => !opening && setBookOpen(false)}
      onPointerDown={event => event.pointerType === 'touch' && setBookOpen(true)}
      onClick={event => onOpen(realm, event)}
      style={{ '--realm-primary': realm.theme.primary, '--realm-accent': realm.theme.accent }}
    >
      <span className="team-book-visual">
        <span className="team-book-aura" aria-hidden="true" />
        <motion.span
          className="team-book-interior"
          aria-hidden="true"
          animate={revealPages
            ? { opacity: 1, scale: 1, x: '8%' }
            : { opacity: 0, scale: 0.86, x: 0 }}
          transition={{ duration: reducedMotion ? 0.12 : 0.42, ease: [0.22, 1, 0.36, 1] }}
        >
          <span>THE COUNCIL</span>
          <span>SOCIETY HEADS</span>
          <span>GUARDIANS</span>
        </motion.span>
        {!bookMissing ? (
          <motion.img
            className="team-book-art"
            src={realm.bookImage}
            alt=""
            width="1024"
            height="1536"
            draggable="false"
            onError={() => setBookMissing(true)}
            animate={revealPages ? { rotateY: -42, x: '-5%', scale: 0.97 } : { rotateY: 0, x: 0, scale: 1 }}
            transition={{ duration: reducedMotion ? 0.12 : opening ? 0.78 : 0.52, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: '13% 50%' }}
          />
        ) : (
          <span className="team-book-fallback" aria-hidden="true">{realm.name}<small>Chronicle</small></span>
        )}
      </span>
      <span className="team-book-label">{realm.name}</span>
      <span className="team-book-action">{opening ? 'The chronicle opens…' : 'Open Chronicle'} <span aria-hidden="true">→</span></span>
    </motion.button>
  );
}

function Portrait({ member, group, groupIndex, memberIndex, refs, offsets, ready, reducedMotion }) {
  const [imageSrc, setImageSrc] = useState(member.image || TEAM_ASSETS.placeholder);
  const scatter = scatterFor(member.id);
  const origin = offsets[member.id] ?? { x: 0, y: -32 };
  const core = group.kind === 'core';
  const animate = ready
    ? {
        opacity: [0, 1, 1],
        x: [origin.x, origin.x + scatter.x, 0],
        y: [origin.y, origin.y + scatter.y, 0],
        rotate: [scatter.rotate, scatter.rotate * 1.4, 0],
        scale: [0.32, 1.04, 1],
      }
    : { opacity: 0, x: origin.x, y: origin.y, rotate: scatter.rotate, scale: 0.32 };

  useEffect(() => {
    setImageSrc(member.image || TEAM_ASSETS.placeholder);
  }, [member.image]);

  return (
    <motion.figure
      ref={node => {
        if (node) refs.current.set(member.id, node);
        else refs.current.delete(member.id);
      }}
      className={`team-portrait${core ? ' team-portrait--core' : ''}`}
      initial={false}
      animate={animate}
      transition={{
        duration: reducedMotion ? 0.12 : 1.08,
        delay: reducedMotion ? 0 : groupIndex * 0.035 + memberIndex * 0.045,
        times: [0, 0.32, 1],
        ease: [0.22, 1, 0.36, 1],
      }}
      style={{ '--portrait-position': member.objectPosition || '50% 36%' }}
    >
      <div className="team-frame">
        <div className="team-portrait-window">
          {imageSrc ? (
            <img
              className="team-member-photo"
              src={imageSrc}
              alt={`Portrait of ${member.name}`}
              loading="lazy"
              onError={() => setImageSrc(current => current === TEAM_ASSETS.placeholder ? '' : TEAM_ASSETS.placeholder)}
            />
          ) : (
            <div className="team-photo-fallback" aria-label={`Portrait unavailable for ${member.name}`} />
          )}
        </div>
        <img
          className="team-frame-art"
          src={TEAM_ASSETS.frame}
          alt=""
          aria-hidden="true"
          width="864"
          height="1152"
          onError={event => { event.currentTarget.hidden = true; }}
        />
      </div>
      <figcaption className="team-caption">
        <span className="team-nameplate">
          <img
            src={TEAM_ASSETS.nameplate}
            alt=""
            aria-hidden="true"
            width="1440"
            height="720"
            onError={event => { event.currentTarget.hidden = true; }}
          />
          <strong>{member.name}</strong>
        </span>
        <span className="team-designation">{member.designation}</span>
        {member.department && <span className="team-department">{member.department}</span>}
      </figcaption>
    </motion.figure>
  );
}

function TeamGallery({ realm, reducedMotion, frameRefs, offsets, ready, onReturn }) {
  return (
    <motion.section
      key={`gallery-${realm.id}`}
      className={`team-gallery team-gallery--${realm.id}`}
      aria-labelledby="team-realm-title"
      initial={reducedMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: reducedMotion ? 0.12 : 0.45, ease: 'easeOut' }}
      style={{ '--realm-primary': realm.theme.primary, '--realm-accent': realm.theme.accent }}
    >
      <div className="team-gallery-top">
        <button type="button" className="team-return" onClick={onReturn}>
          <span aria-hidden="true">←</span> Return to Archives
        </button>
        <p className="team-gallery-overline">THE ROYAL ARCHIVES · {realm.year}</p>
        <h1 id="team-realm-title" className="team-realm-title">
          {realm.name} <span>— {realm.subtitle}</span>
        </h1>
        <p className="team-gallery-lead">The people who shape this realm’s legacy.</p>
      </div>

      {realm.groups.map((group, groupIndex) => (
        <section className={`team-group team-group--${group.kind}`} key={group.id} aria-labelledby={`team-group-${group.id}`}>
          <div className="team-group-heading">
            <span className="team-group-rule" aria-hidden="true" />
            <h2 id={`team-group-${group.id}`}>{group.title}</h2>
            <span className="team-group-rule" aria-hidden="true" />
          </div>
          <div className="team-portrait-grid">
            {group.members.map((member, memberIndex) => (
              <Portrait
                key={member.id}
                member={member}
                group={group}
                groupIndex={groupIndex}
                memberIndex={memberIndex}
                refs={frameRefs}
                offsets={offsets}
                ready={ready}
                reducedMotion={reducedMotion}
              />
            ))}
          </div>
        </section>
      ))}
    </motion.section>
  );
}

export default function TeamPage() {
  const reducedMotion = useReducedMotion();
  const initialRealm = teamData.find(realm => realm.id === new URLSearchParams(window.location.search).get('realm'));
  const [activeRealmId, setActiveRealmId] = useState(initialRealm?.id ?? null);
  const [phase, setPhase] = useState(initialRealm ? 'gallery' : 'selection');
  const [frameOffsets, setFrameOffsets] = useState({});
  const [galleryReady, setGalleryReady] = useState(false);
  const transitionTimer = useRef(null);
  const transitionLocked = useRef(false);
  const bookRef = useRef(null);
  const originRef = useRef(null);
  const frameRefs = useRef(new Map());
  const activeRealm = teamData.find(realm => realm.id === activeRealmId);

  useEffect(() => {
    document.title = 'The Royal Archives | AAVAHAN × INNOVOVATE 2027';
  }, []);

  useEffect(() => {
    const syncHistory = () => {
      window.clearTimeout(transitionTimer.current);
      transitionLocked.current = false;
      const realm = teamData.find(item => item.id === new URLSearchParams(window.location.search).get('realm'));
      setActiveRealmId(realm?.id ?? null);
      setPhase(realm ? 'gallery' : 'selection');
      setGalleryReady(false);
      setFrameOffsets({});
      originRef.current = realm ? { x: window.innerWidth / 2, y: window.innerHeight * 0.42 } : null;
      if (!realm) window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    };
    window.addEventListener('popstate', syncHistory);
    return () => {
      window.removeEventListener('popstate', syncHistory);
      window.clearTimeout(transitionTimer.current);
    };
  }, [reducedMotion]);

  useLayoutEffect(() => {
    if (phase !== 'gallery' || !activeRealm) return undefined;
    setGalleryReady(false);
    const origin = originRef.current ?? { x: window.innerWidth / 2, y: window.innerHeight * 0.42 };
    const nextOffsets = {};
    for (const group of activeRealm.groups) {
      for (const member of group.members) {
        const element = frameRefs.current.get(member.id);
        if (!element) continue;
        const rect = element.getBoundingClientRect();
        nextOffsets[member.id] = {
          x: origin.x - (rect.left + rect.width / 2),
          y: origin.y - (rect.top + rect.height / 2),
        };
      }
    }
    setFrameOffsets(nextOffsets);
    const animationFrame = window.requestAnimationFrame(() => setGalleryReady(true));
    return () => window.cancelAnimationFrame(animationFrame);
  }, [phase, activeRealm]);

  const openChronicle = (realm, event) => {
    if (transitionLocked.current || phase !== 'selection') return;
    transitionLocked.current = true;
    const rect = event.currentTarget.getBoundingClientRect();
    originRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    setFrameOffsets({});
    setGalleryReady(false);
    setActiveRealmId(realm.id);
    setPhase('opening');
    routeWithRealm(realm.id);

    transitionTimer.current = window.setTimeout(() => {
      const bookRect = bookRef.current?.getBoundingClientRect();
      if (bookRect) originRef.current = { x: bookRect.left + bookRect.width / 2, y: bookRect.top + bookRect.height / 2 };
      setPhase('gallery');
      transitionLocked.current = false;
    }, reducedMotion ? 180 : 1450);
  };

  const returnToArchives = () => {
    window.clearTimeout(transitionTimer.current);
    transitionLocked.current = false;
    routeWithRealm(null);
    setActiveRealmId(null);
    setPhase('selection');
    setGalleryReady(false);
    setFrameOffsets({});
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const selectionVisible = phase !== 'gallery' || !activeRealm;
  const books = phase === 'opening' && activeRealm
    ? teamData.filter(realm => realm.id === activeRealm.id)
    : teamData;

  return (
    <div className="team-page">
      <a className="skip" href="#content">Skip to content</a>
      <Header full={false} />
      <EmberField />
      <main id="content" tabIndex={-1} className="team-main">
        <AnimatePresence mode="wait" initial={false}>
          {selectionVisible ? (
            <motion.section
              key="selection"
              className="team-selection"
              aria-labelledby="team-archive-title"
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: reducedMotion ? 0.12 : 0.4 }}
            >
              <header className="team-selection-heading">
                <p className="team-overline">AAVAHAN × INNOVOVATE · {teamData[0].year}</p>
                <h1 id="team-archive-title">THE ROYAL ARCHIVES</h1>
                <p className="team-subtitle">Two realms. One legacy.</p>
                <p className="team-intro-copy">Discover the minds behind the realm.</p>
              </header>

              <div className={`team-books${phase === 'opening' ? ' team-books--opening' : ''}`} aria-busy={phase === 'opening'}>
                <AnimatePresence mode="popLayout">
                  {books.map(realm => (
                    <BookButton
                      key={realm.id}
                      realm={realm}
                      phase={phase}
                      selected={realm.id === activeRealmId}
                      reducedMotion={reducedMotion}
                      onOpen={openChronicle}
                      selectedRef={node => {
                        if (realm.id === activeRealmId) bookRef.current = node;
                      }}
                    />
                  ))}
                </AnimatePresence>
                {phase === 'opening' && (
                  <motion.span
                    className="team-opening-light"
                    aria-hidden="true"
                    initial={{ opacity: 0, scale: 0.35 }}
                    animate={{ opacity: [0, 0.9, 0], scale: [0.35, 1, 1.5] }}
                    transition={{ duration: reducedMotion ? 0.16 : 1.15, ease: 'easeOut' }}
                  />
                )}
              </div>
            </motion.section>
          ) : activeRealm ? (
            <TeamGallery
              key={`gallery-${activeRealm.id}`}
              realm={activeRealm}
              reducedMotion={reducedMotion}
              frameRefs={frameRefs}
              offsets={frameOffsets}
              ready={galleryReady}
              onReturn={returnToArchives}
            />
          ) : null}
        </AnimatePresence>
      </main>
      <Footer />
    </div>
  );
}
