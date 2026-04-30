import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Landing } from '@/pages/Landing';
import { Login } from '@/pages/Login';
import { Register } from '@/pages/Register';
import { ForgotPassword } from '@/pages/ForgotPassword';
import { ResetPassword } from '@/pages/ResetPassword';
import { ProjectsPage } from '@/pages/ProjectsPage';
import { StudentDashboard } from '@/pages/StudentDashboard';
import { MentorDashboard } from '@/pages/MentorDashboard';
import { CoordinatorDashboard } from '@/pages/CoordinatorDashboard';
import { AdvisorDashboard } from '@/pages/AdvisorDashboard';
import { UILDashboard } from '@/pages/UILDashboard';
import { VPDashboard } from '@/pages/VPDashboard';
import { PresidentDashboard } from '@/pages/PresidentDashboard';
import { Profile } from '@/pages/Profile';
import { Settings } from '@/pages/Settings';
import { Notifications } from '@/pages/Notifications';
import { Unauthorized } from '@/pages/Unauthorized';
import { useToast } from '@/hooks/useToast';
import { ToastContainer } from '@/components/Toast';
import type { UserRole } from '@/types';

function ProtectedRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles?: UserRole[] }) {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (allowedRoles && user && !allowedRoles.includes(user.role)) return <Navigate to="/unauthorized" replace />;
  return <>{children}</>;
}

function AppRoutes() {
  const { toasts, removeToast } = useToast();

  return (
    <>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:id" element={<ProjectsPage />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/unauthorized" element={<Unauthorized />} />

        {/* Dashboard Routes */}
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard/student" element={<ProtectedRoute><StudentDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/mentor" element={<ProtectedRoute><MentorDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/coordinator" element={<ProtectedRoute><CoordinatorDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/advisor" element={<ProtectedRoute><AdvisorDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/uil" element={<ProtectedRoute><UILDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/vp" element={<ProtectedRoute><VPDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/president" element={<ProtectedRoute><PresidentDashboard /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
          <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastContainer toasts={toasts} removeToast={removeToast} />
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
