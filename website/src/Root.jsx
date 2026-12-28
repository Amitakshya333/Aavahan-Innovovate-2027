import { Component, Suspense, lazy, useEffect, useLayoutEffect, useRef } from 'react';
import { Route, Switch, useLocation } from 'wouter';
import { MotionConfig } from 'motion/react';
import { SiteProvider } from './lib/site.jsx';
import Iris from './components/Iris.jsx';
import { calm } from './lib/motion.js';
import './chamber.css';
const Home = lazy(() => import('./App.jsx')), Office = lazy(() => import('./pages/office.jsx')), GalleryPage = lazy(() => import('./pages/gallery.jsx')), from = (load, name) => lazy(() => load().then(m => ({ default: m[name] }))), account = () => import('./pages/account.jsx'), fest = () => import('./pages/fest.jsx');
const SignIn = from(account, 'SignIn'), Details = from(account, 'Details'), Dashboard = from(account, 'Dashboard'), PassPage = from(account, 'PassPage'), EventPage = from(fest, 'EventPage'), Join = from(fest, 'Join'), Pay = from(fest, 'Pay'), ShirtPage = from(fest, 'ShirtPage'), About = from(fest, 'About'), Contact = from(fest, 'Contact'), Policy = from(fest, 'Policy'), NotFound = from(fest, 'NotFound');
const Schedule = lazy(() => import('./components/schedule/SchedulePage.jsx'));
class Catch extends Component { state = { bad: false }; static getDerivedStateFromError() { return { bad: true }; } render() { return this.state.bad ? <div className="empty crash"><h1>This page could not open</h1><button className="btn" onClick={() => location.reload()}>Reload</button></div> : this.props.children; } }
const ADMIN = /^\/admin(?:\/|$)/, bothAdmin = (a, b) => ADMIN.test(a) && ADMIN.test(b);

function RouteReady({ path, focusPath }) {
  useEffect(() => {
    if (focusPath.current !== path) return;
    function focusContent() {
      const main = document.querySelector('#content, main[tabindex="-1"]');
      if (!main || focusPath.current !== path) return false;
      main.focus({ preventScroll: true });
      focusPath.current = null;
      return true;
    }
    if (focusContent()) return;
    // Account gates can resolve after the route's lazy component has mounted.
    const observer = new MutationObserver(() => {
      if (focusContent()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [path, focusPath]);
  return null;
}

function Pages() {
  const [path, go] = useLocation();
  const previous = useRef(path), iris = useRef(null), focusPath = useRef(null);
  // Internal link clicks: close the iris first, then change the route.
  useEffect(() => {
    if (calm) return;
    const onClick = e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.('a[href]');
      if (!a || a.target && a.target !== '_self' || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname.startsWith('/api')) return;
      if (url.pathname === location.pathname || bothAdmin(location.pathname, url.pathname)) return;
      e.preventDefault(); e.stopPropagation();
      iris.current?.close().then(() => go(url.pathname + url.search + url.hash));
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [go]);
  useLayoutEffect(() => {
    const from = previous.current;
    if (from === path) return;
    previous.current = path;
    focusPath.current = path === '/' ? null : path;
    if (!location.hash) scrollTo(0, 0);
    const i = iris.current; if (!i) return;
    if (bothAdmin(from, path)) return i.reset();
    // Back, forward and code-driven moves arrive without a close: cover at once.
    if (!i.shut) i.cover();
    // The new route is already in the page here (or its loader is): open after a beat.
    requestAnimationFrame(() => i.open());
  }, [path]);
  return <>{!calm && <Iris ref={iris} />}<Suspense fallback={<p className="empty" role="status">Loading…</p>}><Switch><Route path="/" component={Home} /><Route path="/event/:slug" component={EventPage} /><Route path="/signin" component={SignIn} /><Route path="/details" component={Details} /><Route path="/dashboard" component={Dashboard} /><Route path="/pass/:token" component={PassPage} /><Route path="/join/:code" component={Join} /><Route path="/pay/:code" component={Pay} /><Route path="/tshirt" component={ShirtPage} /><Route path="/gallery" component={GalleryPage} /><Route path="/schedule" component={Schedule} /><Route path="/about" component={About} /><Route path="/contact" component={Contact} /><Route path="/terms"><Policy kind="terms" /></Route><Route path="/refunds"><Policy kind="refunds" /></Route><Route path="/admin/*?" component={Office} /><Route component={NotFound} /></Switch><RouteReady path={path} focusPath={focusPath} /></Suspense></>;
}
export default function Root() { return <Catch><SiteProvider><MotionConfig reducedMotion="user"><Pages /></MotionConfig></SiteProvider></Catch>; }
