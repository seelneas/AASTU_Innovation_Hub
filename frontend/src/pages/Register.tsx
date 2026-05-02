import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, ChevronRight, GraduationCap, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import signupImg from '@/assets/signup_v1.png';
import { useAuth } from '@/context/AuthContext';

export function Register() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    fullName: '', college: '', department: '', email: '', phone: '',
    password: '', confirmPassword: '', agreeTerms: false
  });
  const [errors, setErrors] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();
  const { register } = useAuth();
  const navigate = useNavigate();

  const update = (field: string, value: string | boolean) => setForm(f => ({ ...f, [field]: value }));

  // Auto-fill confirm password when a suggested/strong password is used
  useEffect(() => {
    // If password looks like a suggested one (long/complex) and confirm is empty, sync it
    if (form.password.length > 8 && !form.confirmPassword) {
      update('confirmPassword', form.password);
    }
  }, [form.password]);

  const departmentsByCollege: Record<string, string[]> = {
    ELEC: ['Software Engineering', 'Electro Mechanical', 'Electrical Engineering'],
    MECH: ['Mechanical Engineering', 'Chemical Engineering', 'Environmental Engineering'],
    CIVIL: ['Civil Engineering', 'Architecture', 'Mining Engineering'],
    APPL: ['Biotechnology', 'Food Science', 'Geology'],
    Others: ['Others']
  };

  const filteredDepartments = form.college ? departmentsByCollege[form.college] || [] : [];

  const passwordStrength = () => {
    const p = form.password;
    if (p.length < 6) return { level: 0, label: 'Weak', color: 'bg-red-500' };
    if (p.length < 8) return { level: 1, label: 'Fair', color: 'bg-orange-500' };
    if (/[A-Z]/.test(p) && /[0-9]/.test(p) && p.length >= 10) return { level: 3, label: 'Strong', color: 'bg-primary' };
    return { level: 2, label: 'Good', color: 'bg-primary' };
  };

  const strength = passwordStrength();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing: string[] = [];
    if (!form.password) missing.push('password');
    if (!form.confirmPassword) missing.push('confirmPassword');

    if (missing.length > 0) {
      setErrors(missing);
      return;
    }
    if (form.password !== form.confirmPassword) {
      addToast('error', 'Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        full_name: form.fullName,
        college: form.college,
        email: form.email,
        password: form.password,
        department: form.department,
        phone: form.phone
      };

      await register(payload);
      addToast('success', 'Account created successfully! Please check your email for the verification code.');
      navigate('/verify-otp', { state: { email: form.email } });
    } catch (err: any) {
      const message = err.response?.data?.error?.message || 'Registration failed. Please check your information.';
      const details = err.response?.data?.error?.details;

      if (details && Array.isArray(details)) {
        details.forEach((d: any) => addToast('error', d.message));
      } else {
        addToast('error', message);
      }
    } finally {
      setLoading(false);
    }
  };

  // Shared input classes for visibility
  const getInputClass = (field: string) => {
    const base = "w-full px-4 py-2.5 border rounded-lg text-sm focus:ring-2 focus:ring-primary bg-card text-foreground placeholder:text-muted-foreground/60 transition-colors";
    const errorState = errors.includes(field) ? "border-red-500 ring-1 ring-red-500" : "border-border";
    return `${base} ${errorState}`;
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row overflow-hidden bg-background">
      {/* Visual Side (Left) */}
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
              "Formal Project Lifecycle Management",
              "Bilateral Mentor Matching",
              "Automated Progress Tracking"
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
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${step >= 1 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>1</div>
            <div className={`h-1 flex-1 rounded ${step >= 2 ? 'bg-primary' : 'bg-muted'}`} />
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${step >= 2 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>2</div>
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
                  onChange={e => {
                    update('fullName', e.target.value);
                    if (errors.includes('fullName')) setErrors(errors.filter(f => f !== 'fullName'));
                  }}
                  className={getInputClass('fullName')}
                  placeholder="Abebe Tadesse"
                />
              </div>
              <div>
                <label htmlFor="reg-college" className="block text-sm font-medium text-foreground mb-1.5">
                  School / College <span className="text-red-500">*</span>
                </label>
                <select
                  id="reg-college"
                  value={form.college}
                  onChange={e => {
                    const newCollege = e.target.value;
                    setForm(f => ({ ...f, college: newCollege, department: '' })); // Reset department
                    if (errors.includes('college')) setErrors(errors.filter(f => f !== 'college'));
                  }}
                  className={getInputClass('college')}
                  required
                >
                  <option value="">Select College</option>
                  <option value="ELEC">Electrical Engineering & Computing</option>
                  <option value="MECH">Mechanical, Chemical & Materials</option>
                  <option value="CIVIL">Civil Engineering & Architecture</option>
                  <option value="APPL">Applied Sciences</option>
                </select>
              </div>
              <div>
                <label htmlFor="reg-department" className="block text-sm font-medium text-foreground mb-1.5">
                  Department <span className="text-red-500">*</span>
                </label>
                <select
                  id="reg-department"
                  value={form.department}
                  onChange={e => {
                    update('department', e.target.value);
                    if (errors.includes('department')) setErrors(errors.filter(f => f !== 'department'));
                  }}
                  className={getInputClass('department')}
                  required
                  disabled={!form.college}
                >
                  <option value="">{form.college ? 'Select Department' : 'Select College First'}</option>
                  {filteredDepartments.map(dept => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                  {!filteredDepartments.includes('Others') && <option value="Others">Others / Staff</option>}
                </select>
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
                  onChange={e => {
                    update('email', e.target.value);
                    if (errors.includes('email')) setErrors(errors.filter(f => f !== 'email'));
                  }}
                  className={getInputClass('email')}
                  placeholder="you@aastu.edu.et"
                  required
                />
              </div>
              <div>
                <label htmlFor="reg-phone" className="block text-sm font-medium text-foreground mb-1.5">
                  Phone <span className="text-red-500">*</span>
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  value={form.phone}
                  onChange={e => {
                    update('phone', e.target.value);
                    if (errors.includes('phone')) setErrors(errors.filter(f => f !== 'phone'));
                  }}
                  className={getInputClass('phone')}
                  placeholder="+251911234567"
                  required
                />
              </div>
              <button
                onClick={() => {
                  const missing: string[] = [];
                  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                  const phoneRegex = /^(\+251|0)[1-9]\d{8}$/;

                  if (!form.fullName) missing.push('fullName');
                  if (!form.college) missing.push('college');
                  if (!form.department) missing.push('department');
                  if (!form.email || !emailRegex.test(form.email)) missing.push('email');
                  if (!form.phone || !phoneRegex.test(form.phone)) missing.push('phone');

                  if (missing.length === 0) {
                    setStep(2);
                    setErrors([]);
                  } else {
                    setErrors(missing);
                    if (form.email && !emailRegex.test(form.email)) addToast('error', 'Please enter a valid email address');
                    if (form.phone && !phoneRegex.test(form.phone)) addToast('error', 'Please enter a valid phone number (e.g., +2519...)');
                  }
                }}
                className="w-full bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 transition-all py-3 flex items-center justify-center gap-2"
              >
                Continue <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Hidden email field to help password managers suggest/save passwords */}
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
                    onChange={e => {
                      update('password', e.target.value);
                      if (errors.includes('password')) setErrors(errors.filter(f => f !== 'password'));
                    }}
                    className={`${getInputClass('password')} pr-10`}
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
                      <div key={i} className={`flex-1 rounded-full transition-colors ${i < strength.level + 1 ? strength.color : 'bg-muted'}`} />
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">{form.password ? strength.label : 'Enter password'}</p>
                </div>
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
                    onChange={e => {
                      update('confirmPassword', e.target.value);
                      if (errors.includes('confirmPassword')) setErrors(errors.filter(f => f !== 'confirmPassword'));
                    }}
                    className={getInputClass('confirmPassword')}
                    placeholder="Repeat password"
                    required
                  />
                  <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2">
                    {showConfirmPassword ? <EyeOff className="w-4 h-4 text-muted-foreground" /> : <Eye className="w-4 h-4 text-muted-foreground" />}
                  </button>
                </div>
              </div>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.agreeTerms}
                  onChange={e => update('agreeTerms', e.target.checked)}
                  className="w-4 h-4 mt-0.5 rounded border-border text-primary focus:ring-primary"
                  required
                />
                <span className="text-sm text-muted-foreground">
                  I agree to the <span className="text-primary underline">Terms of Service</span> and <span className="text-primary underline">Profit Share Agreement</span>
                </span>
              </label>
              <button
                type="submit"
                disabled={loading || !form.agreeTerms}
                className="w-full bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 transition-all py-3 flex items-center justify-center gap-2 disabled:opacity-70"
              >
                {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <>Create Account <ArrowRight className="w-4 h-4" /></>}
              </button>
              <button type="button" onClick={() => setStep(1)} className="w-full text-sm text-muted-foreground hover:text-foreground py-2">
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
            onClick={() => window.location.href = `${import.meta.env.VITE_API_URL}/auth/google`}
            className="w-full flex items-center justify-center gap-3 px-4 py-2.5 border border-border rounded-lg text-sm font-medium text-foreground hover:bg-muted transition-colors"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Sign Up with Google
          </button>

          <p className="text-center text-sm text-muted-foreground mt-6">
            Already have an account? <Link to="/login" className="text-primary font-medium hover:underline">Sign In</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
