import { useState } from 'react';
import { Link } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { Eye, EyeOff, ArrowRight, ChevronRight, GraduationCap, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import signupImg from '@/assets/signup_v1.png';
import { useAuth } from '@/context/AuthContext';

export function Register() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    fullName: '', studentId: '', department: '', year: '', email: '', phone: '',
    password: '', confirmPassword: '', agreeTerms: false
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();
  const { loginWithGoogle } = useAuth();

  const handleGoogleSuccess = async (credentialResponse: any) => {
    if (credentialResponse.credential) {
      setLoading(true);
      const success = await loginWithGoogle(credentialResponse.credential);
      setLoading(false);
      if (success) {
        addToast('success', 'Account created and logged in with Google!');
        window.location.href = '/dashboard/student';
      }
    }
  };

  const update = (field: string, value: string | boolean) => setForm(f => ({ ...f, [field]: value }));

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
    if (form.password !== form.confirmPassword) {
      addToast('error', 'Passwords do not match');
      return;
    }
    setLoading(true);
    await new Promise(r => setTimeout(r, 1000));
    setLoading(false);
    addToast('success', 'Account created successfully! Please sign in.');
    window.location.href = '/login';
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
              <GraduationCap className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-xl font-bold text-primary">AASTU IIC</h1>
          </div>

          <div className="flex items-center gap-2 mb-6">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${step >= 1 ? 'bg-primary text-white' : 'bg-gray-200'}`}>1</div>
            <div className={`h-1 flex-1 rounded ${step >= 2 ? 'bg-primary' : 'bg-gray-200'}`} />
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${step >= 2 ? 'bg-primary text-white' : 'bg-gray-200'}`}>2</div>
          </div>

          <h2 className="text-2xl font-bold text-foreground mb-2">
            {step === 1 ? 'Personal Information' : 'Create Password'}
          </h2>
          <p className="text-muted-foreground mb-6">Step {step} of 2</p>

          {step === 1 ? (
            <div className="space-y-4">
              <div className="mb-6">
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() => addToast('error', 'Google Sign Up Failed')}
                  theme="outline"
                  width="100%"
                  text="signup_with"
                />
                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-border" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="px-3 bg-background text-muted-foreground uppercase">or register manually</span>
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Full Name</label>
                <input value={form.fullName} onChange={e => update('fullName', e.target.value)} className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary" placeholder="Abebe Tadesse" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Student ID</label>
                  <input value={form.studentId} onChange={e => update('studentId', e.target.value)} className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary" placeholder="SE/1234/15" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Year</label>
                  <select value={form.year} onChange={e => update('year', e.target.value)} className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary">
                    <option value="">Select</option>
                    {['1st', '2nd', '3rd', '4th', '5th', 'Graduate'].map(y => <option key={y} value={y}>{y} Year</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Department</label>
                <select value={form.department} onChange={e => update('department', e.target.value)} className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary">
                  <option value="">Select Department</option>
                  {['Software Engineering', 'Mechanical Engineering', 'Electrical Engineering', 'Civil Engineering', 'Architecture', 'Biotechnology', 'Others'].map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Email</label>
                <input type="email" value={form.email} onChange={e => update('email', e.target.value)} className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary" placeholder="you@aastu.edu.et" />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Phone</label>
                <input type="tel" value={form.phone} onChange={e => update('phone', e.target.value)} className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary" placeholder="+251911234567" />
              </div>
              <button onClick={() => setStep(2)} className="w-full bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 transition-all py-3 flex items-center justify-center gap-2">
                Continue <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    onChange={e => update('password', e.target.value)}
                    className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary pr-10"
                    placeholder="Min 8 characters"
                    required
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2">
                    {showPassword ? <EyeOff className="w-4 h-4 text-muted-foreground" /> : <Eye className="w-4 h-4 text-muted-foreground" />}
                  </button>
                </div>
                <div className="mt-2">
                  <div className="flex gap-1 h-1.5 mb-1">
                    {[0,1,2,3].map(i => (
                      <div key={i} className={`flex-1 rounded-full transition-colors ${i < strength.level + 1 ? strength.color : 'bg-gray-200'}`} />
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">{form.password ? strength.label : 'Enter password'}</p>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Confirm Password</label>
                <input
                  type="password"
                  value={form.confirmPassword}
                  onChange={e => update('confirmPassword', e.target.value)}
                  className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary"
                  placeholder="Repeat password"
                  required
                />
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

          <p className="text-center text-sm text-muted-foreground mt-6">
            Already have an account? <Link to="/login" className="text-primary font-medium hover:underline">Sign In</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
