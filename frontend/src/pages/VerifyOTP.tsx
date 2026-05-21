import { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, ShieldCheck, Timer, RefreshCcw, Mail } from 'lucide-react';
import { authService } from '@/services/authService';
import { useToast } from '@/hooks/useToast';
import { isAllowedInstitutionalEmail } from '@/lib/validation';

type VerifyLocationState = {
  email?: string;
  emailSent?: boolean;
};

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
    const state = location.state as VerifyLocationState | null;
    const emailFromState = state?.email?.trim().toLowerCase();

    if (!emailFromState || !state?.emailSent) {
      navigate('/register', { replace: true });
      return;
    }

    if (!isAllowedInstitutionalEmail(emailFromState)) {
      navigate('/register', { replace: true });
      return;
    }

    setEmail(emailFromState);
  }, [location.state, navigate]);

  useEffect(() => {
    if (timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [timeLeft]);

  const fillOtpFromDigits = (startIndex: number, raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 6 - startIndex);
    if (!digits) return;

    setOtp((prev) => {
      const next = [...prev];
      for (let i = 0; i < digits.length; i++) {
        next[startIndex + i] = digits[i];
      }
      return next;
    });

    const focusIndex = Math.min(startIndex + digits.length, 5);
    requestAnimationFrame(() => {
      document.getElementById(`otp-${focusIndex}`)?.focus();
    });
  };

  const handleChange = (index: number, value: string) => {
    const digits = value.replace(/\D/g, '');
    if (!digits) {
      setOtp((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }
    if (digits.length > 1) {
      fillOtpFromDigits(index, digits);
      return;
    }
    setOtp((prev) => {
      const next = [...prev];
      next[index] = digits;
      return next;
    });
    if (index < 5) {
      document.getElementById(`otp-${index + 1}`)?.focus();
    }
  };

  const handlePaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    fillOtpFromDigits(index, e.clipboardData.getData('text'));
  };

  const handleBeforeInput = (index: number, e: React.FormEvent<HTMLInputElement>) => {
    const native = e.nativeEvent as InputEvent;
    const data = native.data ?? '';
    if (
      native.inputType === 'insertFromPaste' ||
      native.inputType === 'insertReplacementText' ||
      data.length > 1
    ) {
      e.preventDefault();
      fillOtpFromDigits(index, data);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      e.preventDefault();
      const newOtp = [...otp];
      newOtp[index - 1] = '';
      setOtp(newOtp);
      document.getElementById(`otp-${index - 1}`)?.focus();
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
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Invalid or expired code';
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
      addToast('success', 'A new code has been sent. Check your inbox and spam folder.');
      setTimeLeft(60);
      setOtp(['', '', '', '', '', '']);
      document.getElementById('otp-0')?.focus();
    } catch {
      addToast('error', 'Failed to resend code. Try again shortly.');
    } finally {
      setResending(false);
    }
  };

  if (!email) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6 border border-primary/20">
            <ShieldCheck className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-3xl font-bold text-foreground mb-2">Verify Your Email</h1>
          <p className="text-muted-foreground">
            We sent a 6-digit code to
            <br />
            <span className="text-foreground font-semibold">{email}</span>
          </p>
        </div>

        <div className="mb-4 flex gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-100">
          <Mail className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
          <p>
            <span className="font-medium">Check your spam or junk folder</span> if you do not see the
            email within a few minutes. The code expires in 15 minutes.
          </p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-8 shadow-xl">
          <div
            className="flex justify-between gap-2 mb-8"
            onPaste={(e) => {
              e.preventDefault();
              const target = e.target as HTMLElement;
              const cell = target.closest('[data-otp-index]');
              const startIndex = cell
                ? parseInt(cell.getAttribute('data-otp-index') || '0', 10)
                : 0;
              fillOtpFromDigits(startIndex, e.clipboardData.getData('text'));
            }}
          >
            {otp.map((digit, i) => (
              <input
                key={i}
                id={`otp-${i}`}
                data-otp-index={i}
                type="text"
                inputMode="numeric"
                autoComplete={i === 0 ? 'one-time-code' : 'off'}
                value={digit}
                onChange={(e) => handleChange(i, e.target.value)}
                onBeforeInput={(e) => handleBeforeInput(i, e)}
                onPaste={(e) => handlePaste(i, e)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                className="w-12 h-14 text-center text-2xl font-bold border border-border rounded-xl bg-background text-foreground focus:ring-2 focus:ring-primary focus:border-primary transition-all outline-none"
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleVerify}
            disabled={loading}
            className="w-full bg-primary text-primary-foreground font-bold py-4 rounded-xl hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                Verify Account <KeyRound size={20} />
              </>
            )}
          </button>

          <div className="mt-8 flex flex-col items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Timer size={16} />
              <span>Resend available in {timeLeft}s</span>
            </div>

            <button
              type="button"
              onClick={handleResend}
              disabled={timeLeft > 0 || resending}
              className="flex items-center gap-2 text-primary font-medium hover:underline disabled:text-muted-foreground disabled:no-underline"
            >
              {resending ? (
                <div className="w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
              ) : (
                <RefreshCcw size={16} />
              )}
              Resend code
            </button>
          </div>
        </div>

        <div className="text-center mt-8">
          <Link
            to="/register"
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors font-medium"
          >
            <ArrowLeft size={18} />
            <span>Back to Registration</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
