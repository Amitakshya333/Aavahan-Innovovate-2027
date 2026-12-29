import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { GALLERY_LOGOS } from '../../content/gallery.js';

/**
 * Accessible fullscreen lightbox with keyboard navigation (ArrowLeft/ArrowRight/Escape),
 * backdrop click close, touch swipe support, body scroll lock, and focus restoration.
 * Rendered into <body>: the gallery section uses `contain: layout`, which would
 * otherwise become the containing block for this fixed overlay and push it off-screen.
 */
export default function GalleryLightbox({ photos, index, onClose, onNavigate }) {
  const closeBtnRef = useRef(null);
  const triggerRef = useRef(null);
  const touchStartRef = useRef(null);
  const touchStartYRef = useRef(null);
  const isOpen = index !== null && index >= 0 && index < photos.length;
  const photo = isOpen ? photos[index] : null;

  useEffect(() => {
    if (!isOpen) return;
    triggerRef.current = document.activeElement;
    document.documentElement.classList.add('fa-lb-open');
    closeBtnRef.current?.focus({ preventScroll: true });

    const getFocusable = () => {
      const el = document.querySelector('.fa-lightbox');
      if (!el) return [];
      return Array.from(el.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
        .filter(el => !el.hasAttribute('disabled') && el.offsetParent !== null);
    };

    const onKey = (e) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'ArrowRight') {
        onNavigate((index + 1) % photos.length);
        return;
      }
      if (e.key === 'ArrowLeft') {
        onNavigate((index - 1 + photos.length) % photos.length);
        return;
      }
      if (e.key === 'Tab') {
        const focusable = getFocusable();
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('fa-lb-open');
      if (triggerRef.current && typeof triggerRef.current.focus === 'function') {
        triggerRef.current.focus({ preventScroll: true });
      }
    };
  }, [isOpen, index, photos.length, onClose, onNavigate]);

  if (!isOpen || !photo) return null;
  const isInno = photo.fest === 'INNOVOVATE';
  const logo = isInno ? GALLERY_LOGOS.INNOVOVATE : GALLERY_LOGOS.AAVAHAN;

  const onTouchStart = (e) => {
    touchStartRef.current = e.touches[0]?.clientX ?? null;
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };
  const onTouchEnd = (e) => {
    if (touchStartRef.current === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartRef.current;
    const dy = (e.changedTouches[0]?.clientY ?? 0) - touchStartYRef.current;
    touchStartRef.current = null;
    touchStartYRef.current = null;
    const absDy = Math.abs(dy);
    if (absDy > Math.abs(dx)) return; // Ignore vertical scrolls with touchguard
    if (Math.abs(dx) > 48) {
      onNavigate(dx < 0 ? (index + 1) % photos.length : (index - 1 + photos.length) % photos.length);
    }
  };

  return createPortal(
    <div
      className="fa-lightbox"
      data-lenis-prevent
      role="dialog"
      aria-modal="true"
      aria-label={`${photo.title} — ${photo.fest}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <button
        ref={closeBtnRef}
        type="button"
        className="fa-lb-btn fa-lb-close"
        onClick={onClose}
        aria-label="Close gallery view"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" aria-hidden="true">
          <path d="M5 5l14 14M19 5L5 19" />
        </svg>
      </button>

      <button
        type="button"
        className="fa-lb-btn fa-lb-prev"
        onClick={() => onNavigate((index - 1 + photos.length) % photos.length)}
        aria-label="Previous photograph"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>

      <figure className={`fa-lb-stage ${isInno ? 'is-inno' : 'is-aavahan'}`}>
        <div className="fa-lb-frame">
          <img
            src={photo.fullSrc || photo.src}
            alt={photo.alt}
          />
          <span className="fa-corner tl" aria-hidden="true" />
          <span className="fa-corner tr" aria-hidden="true" />
          <span className="fa-corner bl" aria-hidden="true" />
          <span className="fa-corner br" aria-hidden="true" />
        </div>
        <figcaption className="fa-lb-meta">
          <span className={`fa-badge ${isInno ? 'is-inno' : 'is-aavahan'}`}>
            <img src={logo} alt={photo.fest} />
          </span>
          <div className="fa-lb-titles">
            <strong>{photo.title}</strong>
            <span>{index + 1} / {photos.length}</span>
          </div>
        </figcaption>
      </figure>

      <button
        type="button"
        className="fa-lb-btn fa-lb-next"
        onClick={() => onNavigate((index + 1) % photos.length)}
        aria-label="Next photograph"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" aria-hidden="true">
          <path d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </div>,
    document.body
  );
}
