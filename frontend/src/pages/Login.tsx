import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { GoogleLogin } from '@react-oauth/google';
import { Eye, EyeOff, Mail, Lock, ArrowRight, GraduationCap, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import loginImg from '@/assets/login_v1.png';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const { login, loginWithGoogle, switchRole } = useAuth();
  const { addToast } = useToast();

  const handleGoogleSuccess = async (credentialResponse: any) => {
    if (credentialResponse.credential) {
      setLoading(true);
      const success = await loginWithGoogle(credentialResponse.credential);
      setLoading(false);
      if (success) {
        addToast('success', 'Logged in with Google!');
        window.location.href = '/dashboard/student';
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const success = await login(email, password);
    setLoading(false);
    if (success) {
      addToast('success', 'Welcome back to AASTU IIC!');
      window.location.href = '/dashboard/student';
    }
  };

  const demoLogin = (role: string) => {
    switchRole(role as any);
    addToast('success', `Logged in as ${role}`);
    window.location.href = `/dashboard/${role}`;
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row overflow-hidden bg-background">
      {/* Visual Side (Left) */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-card items-center justify-center p-12 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img
            src={loginImg}
            alt="Innovation"
            className="w-full h-full object-cover opacity-60 mix-blend-luminosity"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-background/90 via-background/50 to-primary/10" />
        </div>

        <div className="relative z-10 max-w-lg">
          <Link to="/" className="inline-flex items-center gap-2 text-primary mb-12 hover:gap-3 transition-all font-medium">
            <ArrowLeft size={20} />
            <span>Back to Home</span>
          </Link>

          <h1 className="font-display text-5xl font-bold text-foreground mb-6 leading-tight">
            Empowering the Next Generation of <span className="text-primary">Ethiopian Founders</span>.
          </h1>
          <p className="text-muted-foreground text-lg leading-relaxed mb-8">
            Join the AASTU Innovation Hub and transform your breakthrough ideas into scalable ventures with world-class mentorship.
          </p>

          <div className="space-y-4">
            {[
              "AI-Powered Project Tracking",
              "Direct Access to Global Mentors",
              "Seed Funding & Equity Support"
            ].map((feature, i) => (
              <div key={i} className="flex items-center gap-3">
                <CheckCircle2 className="text-primary" size={20} />
                <span className="text-foreground font-medium">{feature}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex-1 flex items-center justify-center p-6 bg-background">
        <div className="w-full max-w-[420px]">
          <div className="lg:hidden text-center mb-8">
            <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-4">
              <GraduationCap className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-xl font-bold text-primary">AASTU Innovation Incubation</h1>
          </div>

          <h2 className="text-2xl font-bold text-foreground mb-2">Welcome Back</h2>
          <p className="text-muted-foreground mb-6">Sign in to access your dashboard</p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@aastu.edu.et"
                  className="w-full pl-10 pr-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary focus:border-transparent"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-10 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary focus:border-transparent"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                >
                  {showPassword ? <EyeOff className="w-4 h-4 text-muted-foreground" /> : <Eye className="w-4 h-4 text-muted-foreground" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={e => setRemember(e.target.checked)}
                  className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
                />
                <span className="text-sm text-muted-foreground">Remember me</span>
              </label>
              <Link to="/forgot-password" className="text-sm text-primary hover:underline">Forgot password?</Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 transition-all py-3 flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  Sign In <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-4">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => addToast('error', 'Google Login Failed')}
              useOneTap
              theme="outline"
              width="100%"
            />
          </div>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-3 bg-background text-muted-foreground uppercase">or test dashboards</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {['student', 'mentor', 'coordinator', 'advisor', 'uil', 'vp', 'president'].map(role => (
              <button
                key={role}
                onClick={() => demoLogin(role)}
                className="px-2 py-1.5 text-xs border border-primary text-primary rounded-md hover:bg-primary/10 transition-colors capitalize"
              >
                {role}
              </button>
            ))}
          </div>

          <p className="text-center text-sm text-muted-foreground mt-6">
            Don't have an account?{' '}
            <Link to="/register" className="text-primary font-medium hover:underline">Register</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
