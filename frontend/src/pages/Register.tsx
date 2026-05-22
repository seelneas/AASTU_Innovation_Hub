import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, ChevronRight, GraduationCap, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import signupImg from '@/assets/signup_v1.png';
import { useAuth } from '@/context/AuthContext';
import { PasswordRequirementRow } from '@/components/PasswordRequirementRow';
import {
  buildRegisterPayload,
  passwordMeetsRequirements,
  validateRegisterStep1,
  validateRegisterStep2,
  type RegisterFieldErrors,
} from '@/lib/validation';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-red-500 mt-1.5">{message}</p>;
}

export function Register() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    agreeTerms: false,
  });
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();
  const { register } = useAuth();
  const navigate = useNavigate();

  const update = (field: string, value: string | boolean) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (typeof value === 'string' && fieldErrors[field as keyof RegisterFieldErrors]) {
      setFieldErrors((e) => {
        const next = { ...e };
        delete next[field as keyof RegisterFieldErrors];
        return next;
      });
    }
  };

  const passwordReady = passwordMeetsRequirements(form.password);
  const passwordsMatch =
    form.password.length > 0 &&
    form.confirmPassword.length > 0 &&
    form.password === form.confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const step1 = validateRegisterStep1(form);
    if (Object.keys(step1).length > 0) {
      setFieldErrors(step1);
      setStep(1);
      return;
    }

    const errors = validateRegisterStep2(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    if (!form.agreeTerms) {
      addToast('error', 'Please agree to the terms to continue.');
      return;
    }

    setLoading(true);
    setFieldErrors({});
    try {
      await register(buildRegisterPayload(form));
      addToast('success', 'Verification code sent! Check your inbox and spam folder.');
      navigate('/verify-otp', {
        state: { email: form.email.trim().toLowerCase(), emailSent: true },
      });
    } catch (err: unknown) {
      const res = err as {
        response?: {
          status?: number;
          data?: { error?: { code?: string; message?: string; details?: { message: string }[] } };
        };
      };
      const errData = res.response?.data?.error;
      const code = errData?.code;
      const message =
        errData?.details?.[0]?.message ||
        errData?.message ||
        'Registration failed. Please check your information.';

      if (code === 'EMAIL_SEND_FAILED') {
        setFieldErrors({
          email:
            'We could not send a verification email. Fix your email or try again in a moment.',
        });
        setStep(1);
        addToast('error', message);
        return;
      }

      if (res.response?.status === 422 && errData?.details?.length) {
        const mapped: RegisterFieldErrors = {};
        for (const d of errData.details) {
          const field = (d as { field?: string }).field;
          if (field === 'email') mapped.email = d.message;
          else if (field === 'full_name') mapped.fullName = d.message;
          else if (field === 'phone') mapped.phone = d.message;
          else if (field === 'password') mapped.password = d.message;
        }
        if (mapped.email || mapped.fullName || mapped.phone) setStep(1);
        setFieldErrors(mapped);
      } else {
        addToast('error', message);
      }
    } finally {
      setLoading(false);
    }
  };

  const getInputClass = (field: keyof RegisterFieldErrors) => {
    const base =
      'w-full px-4 py-2.5 border rounded-lg text-sm focus:ring-2 focus:ring-primary bg-card text-foreground placeholder:text-muted-foreground/60 transition-colors';
    const errorState = fieldErrors[field] ? 'border-red-500 ring-1 ring-red-500' : 'border-border';
    return `${base} ${errorState}`;
  };

  const goToStep2 = () => {
    const errors = validateRegisterStep1(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setStep(2);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row overflow-hidden bg-background">
      <div className="hidden lg:flex lg:w-1/2 relative bg-card items-center justify-center p-12 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img
            src={signupImg}
            alt="Growth"
            className="w-full h-full object-cover opacity-60 mix-blend-luminosity"
          />
          <div className="absolute inset-0 bg-gradient-to-tl from-background/90 via-background/50 to-primary/10" />
        </div>

        <div className="relative z-10 max-w-lg">
          <Link to="/" className="inline-flex items-center gap-2 text-primary mb-12 hover:gap-3 transition-all font-medium">
            <ArrowLeft size={20} />
            <span>Back to Home</span>
          </Link>

          <h1 className="font-display text-5xl font-bold text-foreground mb-6 leading-tight">
            Join the <span className="text-primary">Innovation Ecosystem</span>.
          </h1>
          <p className="text-muted-foreground text-lg leading-relaxed mb-8">
            Create your account to access the startup pipeline, connect with global mentors, and scale your research into impact.
          </p>

          <div className="space-y-4">
            {[
              'Formal Project Lifecycle Management',
              'Bilateral Mentor Matching',
              'Automated Progress Tracking',
            ].map((feature, i) => (
              <div key={i} className="flex items-center gap-3">
                <CheckCircle2 className="text-primary" size={20} />
                <span className="text-foreground font-medium">{feature}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 bg-background">
        <div className="w-full max-w-[480px]">
          <div className="lg:hidden text-center mb-8">
            <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-4">
              <GraduationCap className="w-8 h-8 text-primary-foreground" />
            </div>
            <h1 className="text-xl font-bold text-primary">AASTU IIC</h1>
          </div>

          <div className="flex items-center gap-2 mb-6">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${step >= 1 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
            >
              1
            </div>
            <div className={`h-1 flex-1 rounded ${step >= 2 ? 'bg-primary' : 'bg-muted'}`} />
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${step >= 2 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
            >
              2
            </div>
          </div>

          <h2 className="text-2xl font-bold text-foreground mb-2">
            {step === 1 ? 'Personal Information' : 'Create Password'}
          </h2>
          <p className="text-muted-foreground mb-6">Step {step} of 2</p>

          {step === 1 ? (
            <div className="space-y-4">
              <div>
                <label htmlFor="reg-fullname" className="block text-sm font-medium text-foreground mb-1.5">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="reg-fullname"
                  value={form.fullName}
                  onChange={(e) => update('fullName', e.target.value)}
                  onBlur={() => {
                    const e = validateRegisterStep1(form);
                    if (e.fullName) setFieldErrors((prev) => ({ ...prev, fullName: e.fullName }));
                  }}
                  className={getInputClass('fullName')}
                  placeholder="Abebe Tadesse"
                  autoComplete="name"
                />
                <FieldError message={fieldErrors.fullName} />
              </div>
              <div>
                <label htmlFor="reg-email" className="block text-sm font-medium text-foreground mb-1.5">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  id="reg-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(e) => update('email', e.target.value)}
                  onBlur={() => {
                    const e = validateRegisterStep1(form);
                    if (e.email) setFieldErrors((prev) => ({ ...prev, email: e.email }));
                  }}
                  className={getInputClass('email')}
                  placeholder="you@aastu.edu.et"
                />
                {!fieldErrors.email && (
                  <p className="text-xs text-muted-foreground mt-1.5">
                    @aastu.edu.et or @aastustudent.edu.et only
                  </p>
                )}
                <FieldError message={fieldErrors.email} />
              </div>
              <div>
                <label htmlFor="reg-phone" className="block text-sm font-medium text-foreground mb-1.5">
                  Phone <span className="text-red-500">*</span>
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  onBlur={() => {
                    const e = validateRegisterStep1(form);
                    if (e.phone) setFieldErrors((prev) => ({ ...prev, phone: e.phone }));
                  }}
                  className={getInputClass('phone')}
                  placeholder="+251911234567"
                  autoComplete="tel"
                />
                <FieldError message={fieldErrors.phone} />
              </div>
              <button
                type="button"
                onClick={goToStep2}
                className="w-full bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 transition-all py-3 flex items-center justify-center gap-2"
              >
                Continue <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <input type="email" name="email" value={form.email} readOnly className="hidden" autoComplete="email" />

              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-foreground mb-1.5">
                  Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(e) => update('password', e.target.value)}
                    className={`${getInputClass('password')} pr-10`}
                    placeholder="Create a strong password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4 text-muted-foreground" />
                    ) : (
                      <Eye className="w-4 h-4 text-muted-foreground" />
                    )}
                  </button>
                </div>
                <PasswordRequirementRow password={form.password} />
                <FieldError message={fieldErrors.password} />
              </div>
              <div>
                <label htmlFor="reg-confirm-password" className="block text-sm font-medium text-foreground mb-1.5">
                  Confirm Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    id="reg-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    autoComplete="new-password"
                    value={form.confirmPassword}
                    onChange={(e) => update('confirmPassword', e.target.value)}
                    className={getInputClass('confirmPassword')}
                    placeholder="Repeat password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4 text-muted-foreground" />
                    ) : (
                      <Eye className="w-4 h-4 text-muted-foreground" />
                    )}
                  </button>
                </div>
                {form.confirmPassword.length > 0 && !passwordsMatch && (
                  <FieldError message="Passwords do not match" />
                )}
                <FieldError message={fieldErrors.confirmPassword} />
              </div>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.agreeTerms}
                  onChange={(e) => update('agreeTerms', e.target.checked)}
                  className="w-4 h-4 mt-0.5 rounded border-border text-primary focus:ring-primary"
                />
                <span className="text-sm text-muted-foreground">
                  I agree to the{' '}
                  <Link
                    to="/legal/terms-of-service"
                    className="text-primary underline hover:opacity-90"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Terms of Service
                  </Link>{' '}
                  and{' '}
                  <Link
                    to="/legal/profit-share-agreement"
                    className="text-primary underline hover:opacity-90"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Profit Share Agreement
                  </Link>
                </span>
              </label>
              <button
                type="submit"
                disabled={loading || !form.agreeTerms || !passwordReady || !passwordsMatch}
                className="w-full bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 transition-all py-3 flex items-center justify-center gap-2 disabled:opacity-70"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    Create Account <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-full text-sm text-muted-foreground hover:text-foreground py-2"
              >
                ← Back to Step 1
              </button>
            </form>
          )}

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="px-2 bg-background text-muted-foreground">Or continue with</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              window.location.href = `${import.meta.env.VITE_API_URL}/auth/google`;
            }}
            className="w-full flex items-center justify-center gap-3 px-4 py-2.5 border border-border rounded-lg text-sm font-medium text-foreground hover:bg-muted transition-colors"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
            Sign Up with Google
          </button>
          <p className="text-center text-xs text-muted-foreground mt-1.5">
            Google sign-in: @aastu.edu.et or @aastustudent.edu.et only
          </p>

          <p className="text-center text-sm text-muted-foreground mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-primary font-medium hover:underline">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
