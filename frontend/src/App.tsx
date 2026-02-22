import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Spinner from './components/Spinner';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import AcceptInvitePage from './pages/AcceptInvitePage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import TrainerDashboard from './pages/TrainerDashboard';
import SessionPage from './pages/SessionPage';
import ClientProgressPage from './pages/ClientProgressPage';
import ClientDashboard from './pages/ClientDashboard';
import ProfilePage from './pages/ProfilePage';

function PrivateRoute({ children, role }: { children: React.ReactNode; role?: 'trainer' | 'client' }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) {
    return <Navigate to={user.role === 'trainer' ? '/dashboard' : '/client-dashboard'} replace />;
  }
  return <>{children}</>;
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><Spinner size="lg" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'trainer' ? '/dashboard' : '/client-dashboard'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/invite/:token" element={<AcceptInvitePage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/" element={<RootRedirect />} />

          {/* Trainer routes */}
          <Route path="/dashboard" element={
            <PrivateRoute role="trainer"><TrainerDashboard /></PrivateRoute>
          } />
          <Route path="/session/:id" element={
            <PrivateRoute role="trainer"><SessionPage /></PrivateRoute>
          } />
          <Route path="/client/:clientId" element={
            <PrivateRoute role="trainer"><ClientProgressPage /></PrivateRoute>
          } />

          {/* Client routes */}
          <Route path="/client-dashboard" element={
            <PrivateRoute role="client"><ClientDashboard /></PrivateRoute>
          } />

          {/* Shared routes (any authenticated user) */}
          <Route path="/profile" element={
            <PrivateRoute><ProfilePage /></PrivateRoute>
          } />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
