'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Sparkles, ArrowRight, ShieldCheck, Mail, Lock, User } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';

export default function LoginPage() {
  const router = useRouter();
  const { login, register, isLoading, error, clearError } = useAuthStore();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('test@lifesphere.ai');
  const [password, setPassword] = useState('Password123!');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    let success = false;
    if (mode === 'login') {
      success = await login(email, password);
    } else {
      success = await register(fullName, email, password);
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
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#F7F6F2] font-sans">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md bg-white border border-[#E5E3DC] rounded-3xl p-8 shadow-xl space-y-6"
      >
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#E8E7FF] flex items-center justify-center mx-auto mb-3">
            <Sparkles className="w-6 h-6 text-[#5B5CE2]" />
          </div>
          <h1 className="text-2xl font-serif font-bold text-[#17181C]">
            {mode === 'login' ? 'Welcome Back to LifeSphere' : 'Create LifeSphere Account'}
          </h1>
          <p className="text-xs text-[#6B6D73]">
            {mode === 'login'
              ? 'Sign in to access your personal memory network & Orbit AI'
              : 'Connect your life memories, documents & subscriptions'}
          </p>
        </div>

        {/* Mode Toggle */}
        <div className="grid grid-cols-2 p-1 bg-[#F7F6F2] border border-[#E5E3DC] rounded-xl text-xs font-semibold">
          <button
            type="button"
            onClick={() => { setMode('login'); clearError(); }}
            className={`py-2 rounded-lg transition-all ${
              mode === 'login'
                ? 'bg-white text-[#17181C] shadow-xs'
                : 'text-[#6B6D73] hover:text-[#17181C]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); clearError(); }}
            className={`py-2 rounded-lg transition-all ${
              mode === 'register'
                ? 'bg-white text-[#17181C] shadow-xs'
                : 'text-[#6B6D73] hover:text-[#17181C]'
            }`}
          >
            Create Account
          </button>
        </div>

        {/* Error message alert */}
        {error && (
          <div className="p-3.5 rounded-xl bg-[#FFF0F0] border border-[#FCA5A5] text-xs text-[#DC2626] font-medium">
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#6B6D73]">Full Name</label>
              <div className="flex items-center gap-2 px-3.5 py-2.5 bg-white border border-[#E5E3DC] rounded-xl focus-within:border-[#5B5CE2]">
                <User size={15} className="text-[#9A9C9F]" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jane Doe"
                  className="w-full text-xs text-[#17181C] bg-transparent focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#6B6D73]">Email Address</label>
            <div className="flex items-center gap-2 px-3.5 py-2.5 bg-white border border-[#E5E3DC] rounded-xl focus-within:border-[#5B5CE2]">
              <Mail size={15} className="text-[#9A9C9F]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full text-xs text-[#17181C] bg-transparent focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#6B6D73]">Password</label>
            <div className="flex items-center gap-2 px-3.5 py-2.5 bg-white border border-[#E5E3DC] rounded-xl focus-within:border-[#5B5CE2]">
              <Lock size={15} className="text-[#9A9C9F]" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full text-xs text-[#17181C] bg-transparent focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 rounded-xl bg-[#5B5CE2] hover:bg-[#4A4BC9] text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span>{isLoading ? 'Authenticating...' : mode === 'login' ? 'Sign In to LifeSphere' : 'Create Account'}</span>
            <ArrowRight size={14} />
          </button>
        </form>

        {/* Demo login option */}
        <div className="pt-2 border-t border-[#E5E3DC] text-center">
          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={isLoading}
            className="w-full py-2.5 rounded-xl bg-[#F7F6F2] hover:bg-[#E8E7FF] text-[#5B5CE2] text-xs font-semibold border border-[#E5E3DC] transition-all flex items-center justify-center gap-1.5"
          >
            <ShieldCheck size={14} />
            <span>Use Demo Account (test@lifesphere.ai)</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
