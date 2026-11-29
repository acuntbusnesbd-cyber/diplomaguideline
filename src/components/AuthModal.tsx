import React, { useState } from 'react';
import { X } from 'lucide-react';
import { motion } from 'motion/react';
import { dataService } from '../services/dataService';
import { UserAccount } from '../types/edtech';

interface AuthModalProps {
  isOpen: boolean;
  siteName?: string;
  onClose: () => void;
  onSuccess: (user: UserAccount) => void;
  initialMode?: 'login' | 'signup';
  contextMessage?: string;
}

export function AuthModal({
  isOpen,
  siteName = 'Pathshala Pro',
  onClose,
  onSuccess,
  initialMode = 'login',
  contextMessage,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'signup' && name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (contact.trim().length < 5) {
      setError('Please enter a valid email address or mobile number.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const user =
        mode === 'signup'
          ? await dataService.registerStudent({ name, contact, password })
          : await dataService.loginStudent({ contact, password });
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoFill = async () => {
    setError('');
    setSubmitting(true);
    try {
      const user = await dataService.loginStudent({
        contact: 'sadia.rahman@student.bd',
        password: 'password123',
      });
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in with demo account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setSubmitting(true);
    try {
      const user = await dataService.signInStudentWithGoogle();
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed or was cancelled.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 relative shadow-sm"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1.5 rounded-md transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mb-5 pr-8">
          <h2 id="auth-modal-title" className="text-xl font-bold text-[#0F172A] tracking-tight">
            {mode === 'login' ? `Sign in to ${siteName}` : 'Create your student account'}
          </h2>
          <p className="text-sm text-[#475569] mt-1">
            {contextMessage ||
              (mode === 'login'
                ? 'Access your enrolled courses, lecture notes, and completion records.'
                : 'Register with your email or Bangladeshi mobile number to enroll.')}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'login'
                ? 'bg-white text-[#0F172A] border border-slate-200'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError('');
            }}
            className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'signup'
                ? 'bg-white text-[#0F172A] border border-slate-200'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Create Account
          </button>
        </div>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={submitting}
          className="w-full mb-4 py-2.5 px-4 text-xs font-semibold text-[#0F172A] bg-white border border-slate-200 hover:border-slate-300 hover:bg-[#F8FAFC] rounded-lg transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          <span>Continue with Google (Firebase Auth)</span>
        </button>

        <div className="relative flex items-center justify-center mb-4">
          <span className="w-full border-t border-slate-200" />
          <span className="bg-white px-2.5 text-[11px] text-[#475569] uppercase tracking-wider shrink-0">
            or email / mobile
          </span>
          <span className="w-full border-t border-slate-200" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Nusrat Jahan"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A8A]"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
              Email or Mobile Number
            </label>
            <input
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="e.g. student@domain.com or 017XXXXXXXX"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A8A]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0F172A] mb-1.5">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A8A]"
              required
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-[#DC2626] bg-red-50 border border-red-200 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors disabled:opacity-60"
          >
            {submitting
              ? 'Processing...'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Student Account'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
          <span className="text-xs text-[#475569]">
            Test student: <span className="font-mono text-[#0F172A]">sadia.rahman@student.bd</span>
          </span>
          <button
            type="button"
            onClick={handleDemoFill}
            disabled={submitting}
            className="text-xs font-semibold text-[#1E3A8A] hover:underline whitespace-nowrap shrink-0"
          >
            Quick Demo Sign In
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
