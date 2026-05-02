import { useState, useEffect } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, Eye, EyeOff, GraduationCap, KeyRound, Timer, RefreshCcw } from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { authService } from '@/services/authService';

export function ResetPassword() {
  const location = useLocation();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const emailParam = params.get('email');

    if (location.state?.email) {
      setEmail(location.state.email);
    } else if (emailParam) {
      setEmail(emailParam);
    } else {
      addToast('error', 'Please request a reset code first');
      navigate('/forgot-password');
    }
  }, [location, navigate, addToast]);


  useEffect(() => {
    if (timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [timeLeft]);

  const strength = () => {
    if (password.length < 6) return { level: 0, label: 'Weak', color: 'bg-red-500' };
    if (password.length < 8) return { level: 1, label: 'Fair', color: 'bg-orange-500' };
    if (/[A-Z]/.test(password) && /[0-9]/.test(password) && password.length >= 10) return { level: 3, label: 'Strong', color: 'bg-primary' };
    return { level: 2, label: 'Good', color: 'bg-primary' };
  };

  const handleChange = (index: number, value: string) => {
    if (isNaN(Number(value))) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    if (value && index < 5) {
      document.getElementById(`reset-otp-${index + 1}`)?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      document.getElementById(`reset-otp-${index - 1}`)?.focus();
    }
  };

  const handleResend = async () => {
    if (timeLeft > 0) return;
    setResending(true);
    try {
      await authService.forgotPassword(email);
      addToast('success', 'New reset code sent!');
      setTimeLeft(60);
      setOtp(['', '', '', '', '', '']);
    } catch {
      addToast('error', 'Failed to resend code');
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const otpValue = otp.join('');
    if (otpValue.length < 6) {
      addToast('error', 'Please enter the 6-digit code');
      return;
    }

    if (password !== confirm) {
      addToast('error', 'Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      await authService.resetPassword({
        email,
        otp: otpValue,
        new_password: password,
        confirm_password: confirm
      });
      setDone(true);
      addToast('success', 'Password reset successfully!');
    } catch (err: any) {
      const message = err.response?.data?.error?.message || 'Failed to reset password. The code may be expired.';
      addToast('error', message);
    } finally {
      setLoading(false);
    }
  };

  const inputClass = "w-full pl-10 pr-10 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary bg-card text-foreground placeholder:text-muted-foreground/60";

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
          {!done ? (
            <>
              <h2 className="text-xl font-bold text-foreground mb-2">Verify & Reset</h2>
              <p className="text-sm text-muted-foreground mb-6">Enter the 6-digit code sent to <b>{email}</b></p>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <div className="flex justify-between gap-2 mb-4">
                    {otp.map((digit, i) => (
                      <input
                        key={i}
                        id={`reset-otp-${i}`}
                        type="text"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleChange(i, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(i, e)}
                        className="w-12 h-14 text-center text-xl font-bold border border-border rounded-lg bg-background text-foreground focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all"
                      />
                    ))}
                  </div>
                  <div className="flex justify-between items-center px-1">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Timer size={12} /> {timeLeft}s
                    </span>
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={timeLeft > 0 || resending}
                      className="text-xs text-primary font-medium hover:underline disabled:text-muted-foreground disabled:no-underline flex items-center gap-1"
                    >
                      {resending ? <RefreshCcw size={12} className="animate-spin" /> : 'Resend Code'}
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                <div>
                  <label htmlFor="reset-password" className="block text-sm font-medium text-foreground mb-1.5">New Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      id="reset-password"
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      className={inputClass}
                      placeholder="Min 8 characters"
                      required
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2">
                      {showPassword ? <EyeOff className="w-4 h-4 text-muted-foreground" /> : <Eye className="w-4 h-4 text-muted-foreground" />}
                    </button>
                  </div>
                  <div className="mt-2">
                    <div className="flex gap-1 h-1.5 mb-1">
                      {[0, 1, 2, 3].map(i => (
                        <div key={i} className={`flex-1 rounded-full ${i < strength().level + 1 ? strength().color : 'bg-muted'}`} />
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">{password ? strength().label : 'Enter password'}</p>
                  </div>
                </div>
                <div>
                  <label htmlFor="reset-confirm" className="block text-sm font-medium text-foreground mb-1.5">Confirm Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      id="reset-confirm"
                      type={showConfirmPassword ? 'text' : 'password'}
                      name="confirmPassword"
                      autoComplete="new-password"
                      value={confirm}
                      onChange={e => setConfirm(e.target.value)}
                      className={inputClass}
                      placeholder="Repeat password"
                      required
                    />
                    <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2">
                      {showConfirmPassword ? <EyeOff className="w-4 h-4 text-muted-foreground" /> : <Eye className="w-4 h-4 text-muted-foreground" />}
                    </button>
                  </div>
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
