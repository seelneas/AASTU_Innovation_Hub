import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, ArrowRight, ShieldCheck, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { authService } from '@/services/authService';
import { useToast } from '@/hooks/useToast';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export function ForceChangePassword() {

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const { user, logout } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  // If user is not logged in or doesn't need to change password, redirect
  useEffect(() => {
    if (!user) {
      navigate('/login');
    } else if (!user.mustChangePassword) {
      navigate('/dashboard');
    }
  }, [user, navigate]);

  const passwordStrength = () => {
    const p = newPassword;
    if (p.length < 6) return { level: 0, label: 'Weak', color: 'bg-red-500' };
    if (p.length < 8) return { level: 1, label: 'Fair', color: 'bg-orange-500' };
    if (/[A-Z]/.test(p) && /[0-9]/.test(p) && p.length >= 10) return { level: 3, label: 'Strong', color: 'bg-primary' };
    return { level: 2, label: 'Good', color: 'bg-primary' };
  };

  const strength = passwordStrength();

  const generatePassword = () => {
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
    let password = "";
    // Ensure at least one of each required type
    password += "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[Math.floor(Math.random() * 26)];
    password += "0123456789"[Math.floor(Math.random() * 10)];
    password += "!@#$%^&*"[Math.floor(Math.random() * 8)];
    
    for (let i = 0; i < 9; i++) {
      password += charset[Math.floor(Math.random() * charset.length)];
    }
    
    // Shuffle
    password = password.split('').sort(() => 0.5 - Math.random()).join('');
    
    setNewPassword(password);
    setConfirmPassword(password);
    addToast('info', 'Strong password generated and applied!');
  };

  const handleSubmit = async (e: React.FormEvent) => {

    e.preventDefault();
    if (newPassword !== confirmPassword) {
      addToast('error', 'New passwords do not match');
      return;
    }
    if (newPassword === currentPassword) {
      addToast('error', 'New password must be different from the temporary one');
      return;
    }

    setLoading(true);
    try {
      await authService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword
      });
      addToast('success', 'Password updated successfully! Please login with your new password.');
      await logout();
      navigate('/login');
    } catch (err: any) {
      const message = err.response?.data?.error?.message || 'Failed to update password';
      addToast('error', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-card border border-border rounded-2xl shadow-xl overflow-hidden"
      >
        <div className="p-8 border-b border-border bg-secondary/30 text-center">
          <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Change Password</h1>
          <p className="text-sm text-muted-foreground mt-2">
            You are using a temporary password. For security, please set a new one.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase mb-2 ml-1">Current Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                required
                type={showCurrent ? 'text' : 'password'}
                value={currentPassword}
                onChange={e => setCurrentPassword(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 bg-background border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary outline-none transition-all"
                placeholder="Enter temporary password"
              />
              <button
                type="button"
                onClick={() => setShowCurrent(!showCurrent)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-border/50">
            <div className="flex items-center justify-between mb-2 ml-1">
              <label className="block text-xs font-semibold text-muted-foreground uppercase">New Password</label>
              <button 
                type="button" 
                onClick={generatePassword}
                className="text-[10px] font-bold text-primary hover:underline flex items-center gap-1"
              >
                <ShieldCheck size={10} /> Generate Strong Password
              </button>
            </div>
            <div className="relative">

              <ShieldCheck className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                required
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 bg-background border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary outline-none transition-all"
                placeholder="Minimum 8 characters"
              />
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <div className="mt-2">
              <div className="flex gap-1 h-1.5 mb-1">
                {[0, 1, 2, 3].map(i => (
                  <div key={i} className={`flex-1 rounded-full transition-colors ${i < strength.level + 1 ? strength.color : 'bg-muted'}`} />
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground flex justify-between items-center px-1">
                <span>Strength: <span className="font-bold">{strength.label}</span></span>
                {strength.level < 3 && <span className="flex items-center gap-0.5 font-medium text-amber-600"><AlertTriangle size={10} /> Needs more entropy</span>}
              </p>
            </div>
            
            {/* Password Suggestions */}
            <div className="mt-3 p-3 bg-secondary/50 rounded-lg border border-border/50">
              <p className="text-[10px] font-bold text-muted-foreground uppercase mb-2">Requirements:</p>
              <ul className="space-y-1.5">
                {[
                  { label: 'Minimum 8 characters', met: newPassword.length >= 8 },
                  { label: 'Include at least one number', met: /[0-9]/.test(newPassword) },
                  { label: 'Include one uppercase letter', met: /[A-Z]/.test(newPassword) },
                  { label: 'Passwords must match', met: confirmPassword !== '' && newPassword === confirmPassword }
                ].map((req, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <div className={cn(
                      "w-3 h-3 rounded-full flex items-center justify-center transition-colors",
                      req.met ? "bg-primary text-white" : "bg-muted text-muted-foreground"
                    )}>
                      {req.met && <CheckCircle2 size={8} />}
                    </div>
                    <span className={cn("text-[10px] transition-colors", req.met ? "text-foreground font-medium" : "text-muted-foreground")}>
                      {req.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>


          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase mb-2 ml-1">Confirm New Password</label>
            <div className="relative">
              <input
                required
                type="password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary outline-none transition-all"
                placeholder="Repeat new password"
              />
              {confirmPassword && newPassword === confirmPassword && (
                <CheckCircle2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-primary" />
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || strength.level < 1}
            className="w-full bg-primary text-white font-bold rounded-lg hover:bg-primary/90 transition-all py-3.5 flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-primary/20 mt-2"
          >
            {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <>Update Password <ArrowRight className="w-4 h-4" /></>}
          </button>

          <button
            type="button"
            onClick={() => logout()}
            className="w-full text-xs text-muted-foreground hover:text-red-500 transition-colors py-2"
          >
            Cancel and Logout
          </button>
        </form>
      </motion.div>
    </div>
  );
}
