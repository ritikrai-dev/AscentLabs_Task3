import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AppShell from './components/AppShell.jsx';
import LandingPage from './pages/LandingPage.jsx';
import { useAuth } from './auth/AuthContext.jsx';
import { AdminDashboard, AdminEvents, AdminEventForm, AdminRegistrations, Scanner, AuthPage, EventDetail, EventDiscovery, MyTickets, PaymentStatus, RegistrationPage, TicketDetail } from './pages/ConnectedPages.jsx';
import { LoadingState } from './components/Ui.jsx';

function ShellRoute({ children }) {
  return <AppShell>{children}</AppShell>;
}

function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingState label="Checking your session"/>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }}/>;
  if (role && user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin' : '/events'} replace/>;
  return children;
}

function ProtectedShellRoute({ role, children }) {
  return <ProtectedRoute role={role}><ShellRoute>{children}</ShellRoute></ProtectedRoute>;
}

export default function App() {
  return <Routes>
    <Route path="/" element={<LandingPage/>}/>
    <Route path="/login" element={<AuthPage mode="login"/>}/>
    <Route path="/signup" element={<AuthPage mode="signup"/>}/>
    <Route path="/events" element={<ShellRoute><EventDiscovery/></ShellRoute>}/>
    <Route path="/events/:eventId" element={<ShellRoute><EventDetail/></ShellRoute>}/>
    <Route path="/register/:eventId" element={<ShellRoute><RegistrationPage/></ShellRoute>}/>
    <Route path="/payment/:registrationId" element={<ProtectedShellRoute role="student"><PaymentStatus/></ProtectedShellRoute>}/>
    <Route path="/my-tickets" element={<ProtectedShellRoute role="student"><MyTickets/></ProtectedShellRoute>}/>
    <Route path="/tickets/:ticketId" element={<ProtectedShellRoute role="student"><TicketDetail/></ProtectedShellRoute>}/>
    <Route path="/admin" element={<ProtectedShellRoute role="admin"><AdminDashboard/></ProtectedShellRoute>}/>
    <Route path="/admin/events" element={<ProtectedShellRoute role="admin"><AdminEvents/></ProtectedShellRoute>}/>
    <Route path="/admin/events/new" element={<ProtectedShellRoute role="admin"><AdminEventForm/></ProtectedShellRoute>}/>
    <Route path="/admin/events/:eventId/edit" element={<ProtectedShellRoute role="admin"><AdminEventForm edit/></ProtectedShellRoute>}/>
    <Route path="/admin/registrations" element={<ProtectedShellRoute role="admin"><AdminRegistrations/></ProtectedShellRoute>}/>
    <Route path="/admin/scan" element={<ProtectedShellRoute role="admin"><Scanner/></ProtectedShellRoute>}/>
    <Route path="*" element={<Navigate to="/events" replace/>}/>
  </Routes>;
}
