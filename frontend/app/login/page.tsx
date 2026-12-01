'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Sparkles, ArrowRight, ShieldCheck, Mail, Lock, User, Eye, EyeOff } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';

export default function LoginPage() {
  const router = useRouter();
  const { login, register, isLoading, error, clearError } = useAuthStore();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('test@lifesphere.ai');
  const [password, setPassword] = useState('Password123!');
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setValidationError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setValidationError('Please enter a valid email address.');
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setValidationError('Full name must be at least 2 characters.');
        return;
      }
      if (password.length < 6) {
        setValidationError('Password must be at least 6 characters.');
        return;
      }
    } else if (!password) {
      setValidationError('Please enter your password.');
      return;
    }

    let success = false;
    if (mode === 'login') {
      success = await login(cleanEmail, password);
    } else {
      success = await register(fullName.trim(), cleanEmail, password);
    }

    if (success) {
      router.push('/dashboard');
    }
  };

  const handleDemoLogin = async () => {
    setEmail('test@lifesphere.ai');
    setPassword('Password123!');
    const success = await login('test@lifesphere.ai', 'Password123!');
    if (success) {
      router.push('/dashboard');
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 font-sans"
      style={{
        background: 'radial-gradient(circle at 50% 35%, #2c1c10 0%, #18100B 58%, #0C0705 100%)',
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="w-full max-w-md rounded-2xl p-8 space-y-6"
        style={{
          background: '#F5EFE2',
          border: '1px solid rgba(196, 160, 104, 0.42)',
          boxShadow: '0 28px 70px rgba(12, 7, 5, 0.72)',
        }}
      >
        {/* Header */}
        <div className="text-center space-y-2">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3"
            style={{
              background: 'radial-gradient(circle at 35% 30%, #F3DDAE, #C4A068 55%, #6B4A1E)',
              boxShadow: '0 0 24px rgba(196, 160, 104, 0.42)',
            }}
          >
            <Sparkles className="w-6 h-6 text-[#18100B]" />
          </div>
          <div
            className="text-[10px] font-bold uppercase tracking-widest"
            style={{ fontFamily: 'var(--font-mono)', color: '#9C7A47' }}
          >
            LifeSphere • Personal Life Operating System
          </div>
          <h1
            className="text-3xl font-semibold text-[#18100B]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {mode === 'login' ? 'Welcome Back to LifeSphere' : 'Create Your LifeSphere Archive'}
          </h1>
          <p
            className="text-xs text-[#6F5F4A] leading-relaxed"
            style={{ fontFamily: 'var(--font-prose)' }}
          >
            Your life, kept like a library — uniting memories, documents, finances, and household intelligence.
          </p>
        </div>

        {/* Mode Toggle */}
        <div
          className="grid grid-cols-2 p-1 rounded-lg text-xs font-semibold"
          style={{
            background: '#EFE6D4',
            border: '1px solid rgba(110, 82, 52, 0.22)',
          }}
        >
          <button
            type="button"
            onClick={() => { setMode('login'); clearError(); setValidationError(null); }}
            className={`py-2 rounded-md transition-all cursor-pointer ${
              mode === 'login'
                ? 'bg-[#18100B] text-[#FBF7ED] shadow-xs'
                : 'text-[#6F5F4A] hover:text-[#18100B]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); clearError(); setValidationError(null); }}
            className={`py-2 rounded-md transition-all cursor-pointer ${
              mode === 'register'
                ? 'bg-[#18100B] text-[#FBF7ED] shadow-xs'
                : 'text-[#6F5F4A] hover:text-[#18100B]'
            }`}
          >
            Create Account
          </button>
        </div>

        {/* Error message alert */}
        {(validationError || error) && (
          <div role="alert" className="p-3.5 rounded-lg bg-[#FDF2F0] border border-[#963B2D]/40 text-xs text-[#963B2D] font-medium">
            {validationError || error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#6F5F4A]">Full Name</label>
              <div className="flex items-center gap-2 px-3.5 py-2.5 bg-[#FBF7ED] border border-[rgba(110,82,52,0.24)] rounded-lg focus-within:border-[#9C7A47]">
                <User size={15} className="text-[#9C7A47]" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jane Doe"
                  className="w-full text-xs text-[#18100B] bg-transparent focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#6F5F4A]">Email Address</label>
            <div className="flex items-center gap-2 px-3.5 py-2.5 bg-[#FBF7ED] border border-[rgba(110,82,52,0.24)] rounded-lg focus-within:border-[#9C7A47]">
              <Mail size={15} className="text-[#9C7A47]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full text-xs text-[#18100B] bg-transparent focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#6F5F4A]">Password</label>
            <div className="flex items-center gap-2 px-3.5 py-2.5 bg-[#FBF7ED] border border-[rgba(110,82,52,0.24)] rounded-lg focus-within:border-[#9C7A47]">
              <Lock size={15} className="text-[#9C7A47] shrink-0" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => { setPassword(e.target.value); setValidationError(null); }}
                placeholder="••••••••"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="w-full text-xs text-[#18100B] bg-transparent focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
                className="text-[#9C7A47] hover:text-[#18100B] transition-colors cursor-pointer shrink-0 p-0.5"
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 rounded-lg bg-[#18100B] hover:bg-[#241912] text-[#FBF7ED] border border-[#C4A068]/50 text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <span>{isLoading ? 'Authenticating...' : mode === 'login' ? 'Sign In to LifeSphere' : 'Create Account'}</span>
            <ArrowRight size={14} className="text-[#C4A068]" />
          </button>
        </form>

        {/* Demo login option */}
        <div className="pt-3 border-t border-[rgba(110,82,52,0.18)] text-center">
          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={isLoading}
            className="w-full py-2.5 rounded-lg bg-[#FBF7ED] hover:bg-[#EFE6D4] text-[#18100B] text-xs font-semibold border border-[rgba(110,82,52,0.26)] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck size={14} className="text-[#9C7A47]" />
            <span>Use Demo Account (test@lifesphere.ai)</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
