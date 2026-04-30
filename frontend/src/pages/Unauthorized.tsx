import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Lock, ArrowLeft } from 'lucide-react';

export function Unauthorized() {
  const { user } = useAuth();
  const dashboardPath = user ? `/dashboard/${user.role}` : '/login';

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="text-center max-w-md">
        <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <Lock className="w-10 h-10 text-primary" />
        </div>
        <h1 className="text-3xl font-bold text-foreground mb-3">Access Denied</h1>
        <p className="text-muted-foreground mb-8">
          You don't have permission to view this page. Please contact your administrator if you believe this is an error.
        </p>
        <Link
          to={dashboardPath}
          className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
