import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Mail, GraduationCap } from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { authService } from '@/services/authService';

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authService.forgotPassword(email);
      addToast('success', 'Reset code sent to your email.');
      navigate('/reset-password', { state: { email } });
    } catch (err: any) {
      const message = err.response?.data?.error?.message || 'Failed to send reset link. Please try again.';
      addToast('error', message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setLoading(true);
    try {
      await authService.forgotPassword(email);
      addToast('success', 'Reset link resent to your email.');
    } catch {
      addToast('error', 'Failed to resend. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="w-full max-w-[420px]">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-4">
            <GraduationCap className="w-8 h-8 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold text-primary">AASTU IIC</h1>
        </div>

        <div className="bg-card rounded-xl shadow-card p-6 border border-border">
          {!sent ? (
            <>
              <h2 className="text-xl font-bold text-foreground mb-2">Reset Your Password</h2>
              <p className="text-sm text-muted-foreground mb-6">Enter your email and we'll send you a 6-digit reset code</p>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="forgot-email" className="block text-sm font-medium text-foreground mb-1.5">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      id="forgot-email"
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="you@aastu.edu.et"
                      className="w-full pl-10 pr-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary bg-card text-foreground placeholder:text-muted-foreground/60"
                      required
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 transition-all py-3 flex items-center justify-center disabled:opacity-70"
                >
                  {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Send Reset Code'}
                </button>
              </form>
            </>
          ) : (
            <div className="text-center py-4">
              <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Mail className="w-6 h-6 text-primary" />
              </div>
              <h3 className="text-lg font-bold text-foreground mb-2">Check Your Email</h3>
              <p className="text-sm text-muted-foreground mb-4">We've sent a password reset link to {email}</p>
              <button onClick={handleResend} disabled={loading} className="text-sm text-primary hover:underline disabled:opacity-50">
                {loading ? 'Sending...' : 'Resend link'}
              </button>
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
