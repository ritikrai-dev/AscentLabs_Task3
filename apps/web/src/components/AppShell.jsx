import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';

const studentLinks = [
  { to: '/events', label: 'Discover events', icon: 'grid' },
  { to: '/my-tickets', label: 'My tickets', icon: 'ticket' },
];
const guestLinks = [{ to: '/events', label: 'Discover events', icon: 'grid' }];
const adminLinks = [
  { to: '/admin', label: 'Overview', icon: 'grid', end: true },
  { to: '/admin/events', label: 'Events', icon: 'calendar' },
  { to: '/admin/registrations', label: 'Registrations', icon: 'users' },
  { to: '/admin/scan', label: 'Ticket scanner', icon: 'scan' },
];

const pageTitles = [
  ['/events/', 'Event details'], ['/register/', 'Registration'], ['/payment/', 'Payment status'], ['/tickets/', 'Ticket details'],
  ['/events', 'Find your next thing'], ['/my-tickets', 'My tickets'],
  ['/admin/events/new', 'Create an event'], ['/admin/registrations', 'Registrations'],
  ['/admin/scan', 'Ticket scanner'], ['/admin/events', 'Manage events'], ['/admin', 'Overview'],
];

export default function AppShell({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const [ticketCount, setTicketCount] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const admin = user?.role === 'admin';
  const title = pageTitles.find(([prefix]) => location.pathname === prefix || (prefix !== '/admin' && location.pathname.startsWith(prefix)))?.[1]
    || (location.pathname.startsWith('/events/') ? 'Event details' : 'PassEntry');
  const links = admin ? adminLinks : user?.role === 'student' ? studentLinks : guestLinks;
  useEffect(() => {
    let active = true;
    if (user?.role === 'student') api('/tickets/me').then((result) => { if (active) setTicketCount(result.items.length); }).catch(() => { if (active) setTicketCount(0); });
    else setTicketCount(0);
    return () => { active = false; };
  }, [user?.id, user?.role, location.pathname]);

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError('');
    try {
      await logout();
      setMobileOpen(false);
      navigate('/', { replace: true });
    } catch (error) {
      setLogoutError(error.message || 'Could not sign out. Please try again.');
    } finally { setLoggingOut(false); }
  }

  return (
    <div className="app-frame">
      {mobileOpen && <button className="mobile-scrim" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <Link className="brand" to={user?.role === 'admin' ? '/admin' : user ? '/events' : '/'} onClick={() => setMobileOpen(false)}>
          <span className="brand-mark"><span /></span><span className="brand-word">passentry<span className="brand-period">.</span></span>
        </Link>
        <div className="workspace-switcher">
          <div className="workspace-avatar">P</div>
          <div className="workspace-copy"><strong>PassEntry</strong><span>{admin ? 'Admin workspace' : 'Campus events'}</span></div>
        </div>

        <div className="nav-label">{admin ? 'Workspace' : user ? 'For students' : 'Explore'}</div>
        <nav className="primary-nav" aria-label={admin ? 'Admin navigation' : user ? 'Student navigation' : 'Guest navigation'}>
          {links.map((item) => <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setMobileOpen(false)} className={({ isActive }) => `nav-item ${isActive ? 'nav-active' : ''}`}>
            <Icon name={item.icon} size={18} /><span>{item.label}</span>{item.to === '/my-tickets' && <span className="nav-count">{ticketCount}</span>}
          </NavLink>)}
        </nav>

        <div className="sidebar-bottom">
          {!user && <div className="help-card"><div className="help-icon"><Icon name="sparkle" size={17}/></div><strong>Join your campus</strong><p>Sign in to register and keep your tickets in one place.</p><Link to="/login" onClick={() => setMobileOpen(false)}>Sign in <Icon name="arrow" size={14}/></Link><Link to="/signup" onClick={() => setMobileOpen(false)}>Create account <Icon name="arrow" size={14}/></Link></div>}
          {user && <button className="logout-nav-button" type="button" onClick={handleLogout} disabled={loggingOut}>{loggingOut ? 'Signing out…' : 'Log out'} <Icon name="arrow" size={15}/></button>}
          {logoutError && <p className="logout-error" role="alert">{logoutError}</p>}
          <div className="sidebar-profile"><div className="avatar avatar-lavender">{user?.name?.slice(0, 1).toUpperCase() || 'G'}</div><div className="profile-copy"><strong>{user?.name || 'Guest'}</strong><span>{user?.email || 'Sign in to continue'}</span></div></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu icon-button" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Icon name="menu"/></button>
          <div className="breadcrumb"><span>PassEntry</span><Icon name="chevron" size={15}/><strong>{title}</strong></div>
          <div className="topbar-actions">
            <span className="preview-pill"><span /> {user ? (user.role === 'admin' ? 'Admin' : 'Student') : 'Guest'}</span>
            <div className="avatar avatar-lavender top-avatar">{user?.name?.slice(0, 1).toUpperCase() || 'G'}</div>
          </div>
        </header>
        <div className="page-content">{children}</div>
      </main>
    </div>
  );
}
