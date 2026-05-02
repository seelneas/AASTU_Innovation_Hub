import { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, ShieldCheck, Timer, RefreshCcw } from 'lucide-react';
import { authService } from '@/services/authService';
import { useToast } from '@/hooks/useToast';

export function VerifyOTP() {
  const location = useLocation();
  const navigate = useNavigate();
  const { addToast } = useToast();
  
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);

  useEffect(() => {
    // Try to get email from navigation state or fallback to redirect
    if (location.state?.email) {
      setEmail(location.state.email);
    } else {
      // If no email in state, check if we can get it from somewhere else or redirect
      addToast('error', 'Please register first');
      navigate('/register');
    }
  }, [location, navigate, addToast]);

  useEffect(() => {
    if (timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [timeLeft]);

  const handleChange = (index: number, value: string) => {
    if (isNaN(Number(value))) return;
    
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);

    // Auto-focus next input
    if (value && index < 5) {
      const nextInput = document.getElementById(`otp-${index + 1}`);
      nextInput?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      const prevInput = document.getElementById(`otp-${index - 1}`);
      prevInput?.focus();
    }
  };

  const handleVerify = async () => {
    const otpValue = otp.join('');
    if (otpValue.length < 6) {
      addToast('error', 'Please enter the full 6-digit code');
      return;
    }

    setLoading(true);
    try {
      await authService.verifyOTP(email, otpValue);
      addToast('success', 'Email verified successfully! You can now log in.');
      navigate('/login', { replace: true });
    } catch (err: any) {
      const message = err.response?.data?.error?.message || 'Invalid or expired code';
      addToast('error', message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (timeLeft > 0) return;

    setResending(true);
    try {
      await authService.resendOTP(email);
      addToast('success', 'A new code has been sent to your email');
      setTimeLeft(60);
      setOtp(['', '', '', '', '', '']);
      document.getElementById('otp-0')?.focus();
    } catch (err: any) {
      addToast('error', 'Failed to resend code');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full">
        {/* Header Section */}
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6 border border-primary/20">
            <ShieldCheck className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-3xl font-bold text-foreground mb-2">Verify Your Email</h1>
          <p className="text-muted-foreground">
            We've sent a 6-digit verification code to <br />
            <span className="text-foreground font-semibold">{email}</span>
          </p>
        </div>

        {/* OTP Input Section */}
        <div className="bg-card border border-border rounded-2xl p-8 shadow-xl">
          <div className="flex justify-between gap-2 mb-8">
            {otp.map((digit, i) => (
              <input
                key={i}
                id={`otp-${i}`}
                type="text"
                maxLength={1}
                value={digit}
                onChange={(e) => handleChange(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                className="w-12 h-14 text-center text-2xl font-bold border border-border rounded-xl bg-background text-foreground focus:ring-2 focus:ring-primary focus:border-primary transition-all outline-none"
              />
            ))}
          </div>

          <button
            onClick={handleVerify}
            disabled={loading}
            className="w-full bg-primary text-primary-foreground font-bold py-4 rounded-xl hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>Verify Account <KeyRound size={20} /></>
            )}
          </button>

          <div className="mt-8 flex flex-col items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Timer size={16} />
              <span>Expires in {timeLeft}s</span>
            </div>

            <button
              onClick={handleResend}
              disabled={timeLeft > 0 || resending}
              className="flex items-center gap-2 text-primary font-medium hover:underline disabled:text-muted-foreground disabled:no-underline"
            >
              {resending ? (
                <div className="w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
              ) : (
                <RefreshCcw size={16} />
              )}
              Resend New Code
            </button>
          </div>
        </div>

        <div className="text-center mt-8">
          <Link to="/register" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors font-medium">
            <ArrowLeft size={18} />
            <span>Back to Registration</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
