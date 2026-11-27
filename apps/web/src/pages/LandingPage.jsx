import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatDate, formatMoney } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import Icon from '../components/Icon.jsx';

function LandingNavigation() {
  const { user, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const home = user?.role === 'admin' ? '/admin' : user ? '/events' : '/';

  async function signOut() {
    setBusy(true);
    setError('');
    try { await logout(); }
    catch (failure) { setError(failure.message || 'Could not sign out. Please try again.'); }
    finally { setBusy(false); }
  }

  return <>
    <header className="landing-nav">
      <Link to={home} className="brand"><span className="brand-mark"><span/></span><span className="brand-word">passentry<span className="brand-period">.</span></span></Link>
      <nav aria-label="Main navigation" className="landing-nav-links">
        <Link to="/events">Events</Link>
        <a href="#how-it-works">How it works</a>
        {user?.role === 'student' && <Link to="/my-tickets">My tickets</Link>}
        {user?.role === 'admin' && <><Link to="/admin">Admin workspace</Link><Link to="/admin/events">Manage events</Link></>}
      </nav>
      <div className="landing-nav-actions">
        {user ? <>
          <span className="landing-role"><i/>{user.role === 'admin' ? 'Admin' : 'Student'}</span>
          <button className="button button-outline" type="button" onClick={signOut} disabled={busy}>{busy ? 'Signing out…' : 'Log out'}</button>
        </> : <>
          <Link className="landing-signin" to="/login">Sign in</Link>
          <Link className="button button-dark" to="/signup">Create account <Icon name="arrow" size={15}/></Link>
        </>}
      </div>
    </header>
    {error && <p className="landing-auth-error" role="alert">{error}</p>}
  </>;
}

export default function LandingPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [state, setState] = useState('loading');

  useEffect(() => {
    let active = true;
    api('/events?limit=3').then(({ items }) => {
      if (active) { setEvents(items); setState('ready'); }
    }).catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, []);

  const exploreTo = user?.role === 'admin' ? '/admin/events' : '/events';
  return <div className="landing-page">
    <LandingNavigation/>
    <main>
      <section className="landing-hero">
        <div className="landing-hero-copy">
          <span className="landing-eyebrow"><i/> CAMPUS LIFE, ALL IN ONE PLACE</span>
          <h1>Make plans.<br/><em>Make memories.</em></h1>
          <p>Find the events that bring your campus together. Save your place and keep every ticket ready when it’s time to show up.</p>
          <div className="landing-hero-actions">
            <Link className="button button-light" to={exploreTo}>Explore events <Icon name="arrow" size={16}/></Link>
            {!user && <Link className="landing-secondary-link" to="/signup">Join your campus</Link>}
          </div>
          <div className="landing-social-proof"><span className="landing-avatar-stack"><i>P</i><i>+</i><i>✓</i></span><span>Good things happen when we show up.</span></div>
        </div>
        <div className="landing-hero-art" aria-hidden="true">
          <div className="landing-art-orbit landing-orbit-a"/><div className="landing-art-orbit landing-orbit-b"/>
          <div className="landing-art-glow"/><div className="landing-ticket-art"><span>PASSENTRY · ADMIT ONE</span><div className="landing-ticket-spark">✳</div><strong>Your next<br/>campus story<br/><em>starts here.</em></strong><div className="landing-ticket-barcode"><i/><i/><i/><i/><i/><i/><i/><i/><span>PE · 2026</span></div></div>
          <span className="landing-art-note">DISCOVER · CONNECT · SHOW UP</span>
        </div>
        <div className="landing-hero-foot"><span>BUILT FOR THE MOMENTS BETWEEN CLASSES</span><span>01 — 03</span></div>
      </section>

      <section className="landing-events" id="events">
        <div className="landing-section-heading"><div><span className="eyebrow">WHAT’S HAPPENING</span><h2>Find your next thing.</h2><p>Discover published events from your campus.</p></div><Link className="text-link" to={exploreTo}>See all events <Icon name="arrow" size={15}/></Link></div>
        {state === 'loading' && <div className="landing-event-state">Finding the latest campus events…</div>}
        {state === 'error' && <div className="landing-event-state" role="status">Events are temporarily unavailable. You can still browse the event page.</div>}
        {state === 'ready' && events.length === 0 && <div className="landing-event-state">No events are published yet. Check back soon.</div>}
        {state === 'ready' && events.length > 0 && <div className="landing-event-grid">{events.map((event) => <article className="landing-event-card" key={event.id}>
          <Link className="landing-event-image" to={`/events/${event.slug}`}>{event.image?.publicUrl ? <img src={event.image.publicUrl} alt="" loading="lazy"/> : <div className="landing-event-placeholder"><span>{event.category}</span><strong>{event.title.slice(0, 1)}</strong></div>}<span className="landing-event-category">{event.category}</span></Link>
          <div className="landing-event-copy"><div className="landing-event-date">{formatDate(event.startsAt, event.timezone)}</div><Link to={`/events/${event.slug}`}><h3>{event.title}</h3></Link><div className="landing-event-bottom"><span>{event.venue}</span><strong>{formatMoney(event.priceMinor, event.currency)}</strong></div></div>
        </article>)}</div>}
      </section>

      <section className="landing-how" id="how-it-works"><span className="eyebrow">SIMPLE FROM START TO DOOR</span><h2>Your campus plans,<br/>without the hassle.</h2><div className="landing-steps"><article><span>01</span><h3>Discover</h3><p>Find what’s happening around campus, all in one place.</p></article><article><span>02</span><h3>Save your spot</h3><p>Register in a few steps and get your ticket in your account.</p></article><article><span>03</span><h3>Show up</h3><p>Bring your QR ticket or entry code and enjoy the moment.</p></article></div></section>
      <footer className="landing-footer"><Link to="/" className="brand"><span className="brand-mark"><span/></span><span className="brand-word">passentry<span className="brand-period">.</span></span></Link><span>Good plans start here.</span><Link to="/events">Browse events <Icon name="arrow" size={14}/></Link></footer>
    </main>
  </div>;
}
