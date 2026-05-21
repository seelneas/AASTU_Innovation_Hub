import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from 'next-themes';
import { AuthProvider, useAuth, getDashboardPath } from '@/context/AuthContext';
import { DashboardLayout } from '@/components/DashboardLayout';
import { Landing } from '@/pages/Landing';
import { Login } from '@/pages/Login';
import { Register } from '@/pages/Register';
import { ForgotPassword } from '@/pages/ForgotPassword';
import { ResetPassword } from '@/pages/ResetPassword';
import { ProjectsPage } from '@/pages/ProjectsPage';
import { InnovatorDashboard } from '@/pages/InnovatorDashboard';
import { InnovationApplication } from '@/pages/InnovationApplication';
import { MentorDashboard } from '@/pages/MentorDashboard';
import { CoordinatorDashboard } from '@/pages/CoordinatorDashboard';
import { AdvisorDashboard } from '@/pages/AdvisorDashboard';
import { UILDashboard } from '@/pages/UILDashboard';
import { VPDashboard } from '@/pages/VPDashboard';
import { PresidentDashboard } from '@/pages/PresidentDashboard';
import { ApplyAsInvestor } from '@/pages/ApplyAsInvestor';
import { InvestorsPage } from '@/pages/InvestorsPage';
import { InvestorDashboard } from '@/pages/InvestorDashboard';
import { Profile } from '@/pages/Profile';
import { Settings } from '@/pages/Settings';
import { Notifications } from '@/pages/Notifications';
import { Unauthorized } from '@/pages/Unauthorized';
import { VerifyOTP } from '@/pages/VerifyOTP';
import { ForceChangePassword } from '@/pages/ForceChangePassword';
import { InnovatorWelcome } from '@/pages/InnovatorWelcome';
import { RegisterAdvisor } from '@/pages/RegisterAdvisor';
import { TermsOfService } from '@/pages/legal/TermsOfService';
import { ProfitShareAgreement } from '@/pages/legal/ProfitShareAgreement';
import { InnovatorGuide } from '@/pages/guide/InnovatorGuide';
import { BrowseAdvisors } from '@/pages/BrowseAdvisors';
import { AdvisorProfile } from '@/pages/AdvisorProfile';
import { ToastProvider } from '@/context/ToastContext';
import { NotificationProvider } from '@/context/NotificationContext';

import { ToastContainer } from '@/components/Toast';
import type { UserRole } from '@/types';
import { useToast } from './hooks/useToast';

function ProtectedRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles?: UserRole[] }) {
  const { isAuthenticated, user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  console.log('[ProtectedRoute] Check:', { isAuthenticated, role: user?.role, allowedRoles });

  if (!isAuthenticated) {
    console.log('[ProtectedRoute] Not authenticated, redirecting to /login');
    return <Navigate to="/login" replace />;
  }

  if (user?.mustChangePassword && window.location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }


  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    console.log(`[ProtectedRoute] Role mismatch: ${user.role} not in ${allowedRoles}, redirecting to /unauthorized`);
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children}</>;
}

/** Redirect authenticated users to their correct dashboard */
function AuthRedirect() {
  const { isAuthenticated, user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isAuthenticated && user) {
    if (user.mustChangePassword) {
      return <Navigate to="/change-password" replace />;
    }
    return <Navigate to={getDashboardPath(user.role)} replace />;
  }


  return <Navigate to="/login" replace />;
}

/** Google OAuth callback handler — tokens are picked up by AuthContext's useEffect */
function AuthCallback() {
  const { isLoading } = useAuth();

  // AuthContext's initAuth will handle the tokens from URL params and redirect
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Completing sign in...</p>
        </div>
      </div>
    );
  }

  return <Navigate to="/login" replace />;
}

function AppRoutes() {
  return (
    <>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-otp" element={<VerifyOTP />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:id" element={<ProjectsPage />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/register-advisor" element={<RegisterAdvisor />} />
        <Route path="/investors" element={<InvestorsPage />} />
        <Route path="/apply-as-investor" element={<ApplyAsInvestor />} />
        <Route path="/legal/terms-of-service" element={<TermsOfService />} />
        <Route path="/legal/profit-share-agreement" element={<ProfitShareAgreement />} />
        <Route path="/guide/innovator" element={<InnovatorGuide />} />

        <Route path="/unauthorized" element={<Unauthorized />} />
        <Route path="/change-password" element={<ProtectedRoute><ForceChangePassword /></ProtectedRoute>} />
        <Route path="/dashboard/innovator/welcome" element={<ProtectedRoute allowedRoles={['innovator']}><InnovatorWelcome /></ProtectedRoute>} />
        <Route path="/dashboard/innovator/apply" element={<ProtectedRoute allowedRoles={['innovator']}><InnovationApplication /></ProtectedRoute>} />

        {/* OAuth callback route */}
        <Route path="/auth/callback" element={<AuthCallback />} />

        {/* Dashboard redirect — sends user to their role-specific dashboard */}
        <Route path="/dashboard" element={<AuthRedirect />} />

        {/* Role-specific Dashboard Routes */}
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard/innovator" element={<ProtectedRoute allowedRoles={['innovator']}><InnovatorDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/innovator/advisors" element={<ProtectedRoute allowedRoles={['innovator']}><BrowseAdvisors /></ProtectedRoute>} />
          <Route path="/dashboard/mentor" element={<ProtectedRoute allowedRoles={['mentor']}><MentorDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/coordinator" element={<ProtectedRoute allowedRoles={['coordinator']}><CoordinatorDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/advisor" element={<ProtectedRoute allowedRoles={['advisor']}><AdvisorDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/advisor/profile" element={<ProtectedRoute allowedRoles={['advisor']}><AdvisorProfile /></ProtectedRoute>} />
          <Route path="/dashboard/uil" element={<ProtectedRoute allowedRoles={['uil']}><UILDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/vp" element={<ProtectedRoute allowedRoles={['vp']}><VPDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/president" element={<ProtectedRoute allowedRoles={['president']}><PresidentDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/investor" element={<ProtectedRoute allowedRoles={['investor']}><InvestorDashboard /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
          <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

function GlobalToasts() {
  const { toasts, removeToast } = useToast();
  return <ToastContainer toasts={toasts} removeToast={removeToast} />;
}

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <NotificationProvider>
              <AppRoutes />
              <GlobalToasts />
            </NotificationProvider>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
