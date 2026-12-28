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
function RouteReady({ path, iris, focusPath }) {
  useEffect(() => {
    iris.current?.open();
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
  }, [path, iris, focusPath]);
  return null;
}

function Pages() {
  const [path] = useLocation();
  const previous = useRef(path), iris = useRef(null), focusPath = useRef(null);
  useLayoutEffect(() => {
    const from = previous.current;
    if (from === path) return;
    previous.current = path;
    focusPath.current = path === '/' ? null : path;
    if (!location.hash) scrollTo(0, 0);
    const admin = /^\/admin(?:\/|$)/;
    if (admin.test(from) && admin.test(path)) iris.current?.reset();
    else iris.current?.close();
  }, [path]);
  return <>{!calm && <Iris ref={iris} />}<Suspense fallback={<p className="empty" role="status">Loading…</p>}><Switch><Route path="/" component={Home} /><Route path="/event/:slug" component={EventPage} /><Route path="/signin" component={SignIn} /><Route path="/details" component={Details} /><Route path="/dashboard" component={Dashboard} /><Route path="/pass/:token" component={PassPage} /><Route path="/join/:code" component={Join} /><Route path="/pay/:code" component={Pay} /><Route path="/tshirt" component={ShirtPage} /><Route path="/gallery" component={GalleryPage} /><Route path="/schedule" component={Schedule} /><Route path="/about" component={About} /><Route path="/contact" component={Contact} /><Route path="/terms"><Policy kind="terms" /></Route><Route path="/refunds"><Policy kind="refunds" /></Route><Route path="/admin/*?" component={Office} /><Route component={NotFound} /></Switch><RouteReady path={path} iris={iris} focusPath={focusPath} /></Suspense></>;
}
export default function Root() { return <Catch><SiteProvider><MotionConfig reducedMotion="user"><Pages /></MotionConfig></SiteProvider></Catch>; }
