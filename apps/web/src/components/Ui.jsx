import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';

export function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div className="heading-action">{action}</div>}</div>;
}

export function EventArtwork({ event, compact = false }) {
  return <div className={`event-art art-${event.palette} ${compact ? 'art-compact' : ''}`} aria-label={`${event.title} artwork`} role="img">
    <div className="art-grain"/><div className="art-orb art-orb-one"/><div className="art-orb art-orb-two"/>
    <div className="art-topline"><span>Northstar University</span><span>26 / 27</span></div>
    <div className="art-copy"><span className="art-kicker">{event.category} · CAMPUS SERIES</span><strong>{event.initials}</strong><span>{event.title}</span></div>
    <div className="art-bottomline"><span>MAKE IT A NIGHT</span><span>{event.date}</span></div>
    <div className="art-shape shape-a"/><div className="art-shape shape-b"/>
  </div>;
}

export function StatusBadge({ children, tone = 'neutral' }) {
  return <span className={`status-badge status-${tone}`}><i/>{children}</span>;
}

export function EmptyState({ icon = 'ticket', title, body, action }) {
  return <div className="empty-state"><div className="empty-icon"><Icon name={icon} size={22}/></div><h3>{title}</h3><p>{body}</p>{action}</div>;
}

export function LoadingState({ label = 'Loading your events' }) {
  return <div className="loading-state" role="status" aria-live="polite"><span className="loading-spinner"/><span>{label}</span></div>;
}

export function ErrorState({ title = 'Something went wrong', body = 'We could not load this information.', action }) {
  return <div className="error-state" role="alert"><div className="error-icon"><Icon name="close" size={19}/></div><div><h3>{title}</h3><p>{body}</p>{action}</div></div>;
}

export function BackendNotice({ children = 'This action needs a connected PassEntry API. No data has been saved.' }) {
  return <div className="backend-notice"><span className="notice-dot"/><span>{children}</span></div>;
}

export function Field({ label, required, hint, children }) {
  return <label className="field"><span className="field-label">{label}{required && <b> *</b>}</span>{children}{hint && <span className="field-hint">{hint}</span>}</label>;
}

export function DisabledAction({ children = 'Backend required', className = '' }) {
  return <button type="button" className={`button button-disabled ${className}`} disabled title="Connect the backend to enable this action">{children}</button>;
}

export function TextLink({ to, children, className = '' }) {
  return <Link className={className} to={to}>{children}</Link>;
}

export function SearchField({ value, onChange, placeholder = 'Search' }) {
  return <label className="search-field"><Icon name="search" size={17}/><input aria-label={placeholder} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder}/></label>;
}
