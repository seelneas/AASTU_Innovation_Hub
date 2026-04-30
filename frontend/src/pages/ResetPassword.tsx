import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Lock, GraduationCap } from 'lucide-react';
import { useToast } from '@/hooks/useToast';

export function ResetPassword() {
  const { token } = useParams();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const { addToast } = useToast();

  const strength = () => {
    if (password.length < 6) return { level: 0, label: 'Weak', color: 'bg-red-500' };
    if (password.length < 8) return { level: 1, label: 'Fair', color: 'bg-orange-500' };
    if (/[A-Z]/.test(password) && /[0-9]/.test(password) && password.length >= 10) return { level: 3, label: 'Strong', color: 'bg-primary' };
    return { level: 2, label: 'Good', color: 'bg-primary' };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      addToast('error', 'Passwords do not match');
      return;
    }
    setLoading(true);
    await new Promise(r => setTimeout(r, 1000));
    setLoading(false);
    setDone(true);
    addToast('success', 'Password reset successfully');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="w-full max-w-[420px]">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-4">
            <GraduationCap className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-primary">AASTU IIC</h1>
        </div>

        <div className="bg-card rounded-xl shadow-card p-6 border border-border">
          {!done ? (
            <>
              <h2 className="text-xl font-bold text-foreground mb-2">Set New Password</h2>
              <p className="text-sm text-muted-foreground mb-6">Token: {token?.slice(0, 8)}...</p>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">New Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      type="password"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary"
                      required
                    />
                  </div>
                  <div className="mt-2">
                    <div className="flex gap-1 h-1.5 mb-1">
                      {[0,1,2,3].map(i => (
                        <div key={i} className={`flex-1 rounded-full ${i < strength().level + 1 ? strength().color : 'bg-gray-200'}`} />
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">{password ? strength().label : 'Enter password'}</p>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Confirm Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      type="password"
                      value={confirm}
                      onChange={e => setConfirm(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary"
                      required
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 transition-all py-3 flex items-center justify-center disabled:opacity-70"
                >
                  {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Reset Password'}
                </button>
              </form>
            </>
          ) : (
            <div className="text-center py-4">
              <h3 className="text-lg font-bold text-foreground mb-2">Password Updated</h3>
              <p className="text-sm text-muted-foreground mb-4">Your password has been reset successfully.</p>
              <Link to="/login" className="text-primary hover:underline font-medium">Go to Sign In</Link>
            </div>
          )}
        </div>

        <Link to="/login" className="flex items-center justify-center gap-2 mt-6 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-4 h-4" /> Back to Sign In
        </Link>
      </div>
    </div>
  );
}
