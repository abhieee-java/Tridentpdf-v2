import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext';
import {
  X,
  Mail,
  Lock,
  User,
  ShieldCheck,
  Chrome,
  AlertCircle,
  Loader2,
  CheckCircle2,
  ArrowRight,
  Sparkles
} from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'signin' | 'signup' | 'forgot';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'signin',
}) => {
  const {
    signInWithGoogle,
    signInWithApple,
    signInWithEmailAndPassword,
    signUpWithEmailAndPassword,
    sendPasswordResetEmail,
    sendEmailVerification,
    user,
    error,
    setError
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot' | 'verification'>(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleClose = () => {
    setError(null);
    setSuccessMessage(null);
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      await signInWithGoogle();
      handleClose();
    } catch (err) {
      // Error is stored globally in useAuth()
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAppleLogin = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      await signInWithApple();
      handleClose();
    } catch (err) {
      // Error is handled inside Context
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setSuccessMessage(null);

    try {
      if (mode === 'signin') {
        await signInWithEmailAndPassword(email, password);
        handleClose();
      } else if (mode === 'signup') {
        const profile = await signUpWithEmailAndPassword(email, password, name);
        if (!profile.emailVerified) {
          setMode('verification');
          setSuccessMessage('Account registered successfully! An email verification has been initiated.');
        } else {
          handleClose();
        }
      } else if (mode === 'forgot') {
        await sendPasswordResetEmail(email);
        setSuccessMessage('Password reset instructions have been dispatched to your email.');
      }
    } catch (err: any) {
      // Errors handled via state in useAuth
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestVerification = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      await sendEmailVerification();
      setSuccessMessage('Verification link has been sent to your registered email.');
    } catch (err: any) {
      // Error is bound in useAuth
    } finally {
      setIsSubmitting(false);
    }
  };

  const modalBody = (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 xs:p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm overflow-y-auto animate-backdrop-in"
      onClick={handleClose}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 9999,
        margin: 0,
      }}
    >
      <div
        className="bg-white dark:bg-[#0c0c14] border border-[#E6E6EA] dark:border-zinc-800 shadow-2xl w-full max-w-md max-h-[min(90vh,680px)] overflow-y-auto rounded-2xl xs:rounded-3xl animate-modal-in p-5 xs:p-6 sm:p-8 space-y-4 xs:space-y-6 relative mx-auto shrink-0 text-[#1F1F24] dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header section */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-600/10 text-blue-600 dark:text-cyan-400 flex items-center justify-center shrink-0 border border-blue-500/10">
              <ShieldCheck className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black tracking-tight text-[#1F1F24] dark:text-white">
                {mode === 'signin' && 'Sign In to TridentPDF'}
                {mode === 'signup' && 'Create Free Account'}
                {mode === 'forgot' && 'Reset Password'}
                {mode === 'verification' && 'Verify Your Email'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800/80 transition-colors cursor-pointer"
            aria-label="Close authentication screen"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Global Error Banner */}
        {error && (
          <div className="p-3.5 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60 rounded-xl flex items-start gap-2.5 animate-in fade-in duration-150">
            <AlertCircle className="w-4.5 h-4.5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-rose-700 dark:text-rose-350 leading-relaxed font-semibold">
              {error}
            </p>
          </div>
        )}

        {/* Success Banner */}
        {successMessage && (
          <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/60 rounded-xl flex items-start gap-2.5 animate-in fade-in duration-150">
            <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-emerald-800 dark:text-emerald-350 leading-relaxed font-semibold">
              {successMessage}
            </p>
          </div>
        )}

        {/* Main interactive form */}
        {mode !== 'verification' ? (
          <div className="space-y-4">
            {/* Social Oauth buttons */}
            {(mode === 'signin' || mode === 'signup') && (
              <div className="space-y-2.5">
                {/* 1. Continue with Google */}
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleGoogleLogin}
                  className="w-full flex items-center justify-center gap-2.5 py-2.5 rounded-xl border border-[#E6E6EA] dark:border-zinc-800 bg-[#FAFAFB] dark:bg-zinc-900/40 hover:bg-slate-100 dark:hover:bg-zinc-800/60 active:scale-[0.995] transition-all cursor-pointer font-bold text-xs"
                >
                  <Chrome className="w-4 h-4 text-red-500 shrink-0" />
                  <span>Continue with Google</span>
                </button>

                {/* 2. Continue with Apple */}
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleAppleLogin}
                  className="w-full flex items-center justify-center gap-2.5 py-2.5 rounded-xl border border-[#E6E6EA] dark:border-zinc-800 bg-[#FAFAFB] dark:bg-zinc-900/40 hover:bg-slate-100 dark:hover:bg-zinc-800/60 active:scale-[0.995] transition-all cursor-pointer font-bold text-xs"
                >
                  {/* Embedded high-fidelity Apple-like SVG representation */}
                  <svg className="w-4 h-4 shrink-0 fill-current text-black dark:text-white" viewBox="0 0 170 170">
                    <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 4.84-8.39 8.05-11.44 9.61-3.05 1.55-6.85 2.35-11.4 2.38-4.52.03-9.04-1.12-13.56-3.44-4.52-2.32-9.04-3.47-13.57-3.44-4.53.03-9.04 1.18-13.56 3.44-4.52 2.26-8.91 3.41-13.17 3.44-4.46.03-8.33-.78-11.62-2.43-3.29-1.65-7.16-4.9-11.62-9.76-4.46-4.86-7.87-10.42-10.23-16.68-2.36-6.26-3.54-12.79-3.54-19.59 0-7.38 1.4-13.91 4.2-19.59 2.81-5.69 6.74-10.15 11.8-13.38 5.06-3.23 10.74-4.87 17.06-4.93 4.2.06 8.52 1.05 12.98 2.97 4.46 1.91 8.39 2.87 11.8 2.87 3.4.06 7.23-.9 11.48-2.87 4.26-1.97 8.39-2.91 12.39-2.81 6.13.13 11.55 1.58 16.26 4.38 4.7 2.81 8.39 6.64 11.08 11.51-5.69 3.48-10.16 7.9-13.41 13.25-3.26 5.35-4.87 11.23-4.84 17.65.03 6.36 1.68 12.01 4.96 16.96 3.29 4.96 7.84 8.71 13.66 11.25zM119.22 19c0 4.19-.94 8.29-2.81 12.29s-4.64 7.42-8.32 10.25c-3.68 2.84-7.81 4.9-12.39 6.2-4.58 1.29-9.13 1.94-13.66 1.94-.06-4.13.84-8.22 2.71-12.26s4.55-7.48 8.03-10.31c3.48-2.84 7.61-4.93 12.39-6.29s9.43-2.03 13.94-2.03c.06 4.19-.84 8.29-2.9 12.29z" />
                  </svg>
                  <span>Continue with Apple</span>
                </button>
              </div>
            )}

            {(mode === 'signin' || mode === 'signup') && (
              <div className="flex items-center gap-3 my-4">
                <div className="flex-1 h-px bg-[#E6E6EA] dark:bg-zinc-800" />
                <span className="text-[10px] uppercase font-bold tracking-widest text-zinc-400 dark:text-zinc-500">
                  Continue with Email
                </span>
                <div className="flex-1 h-px bg-[#E6E6EA] dark:bg-zinc-800" />
              </div>
            )}

            {/* Credential Auth Form */}
            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === 'signup' && (
                <div className="space-y-1 animate-field-in">
                  <label htmlFor="auth-full-name" className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-3 w-4 h-4 text-zinc-400" />
                    <input
                      id="auth-full-name"
                      name="fullName"
                      autoComplete="name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Jane Doe"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E6E6EA] dark:border-zinc-800 bg-[#FAFAFB] dark:bg-zinc-900/60 text-xs text-[#1F1F24] dark:text-white placeholder-[#8A8A95] dark:placeholder-zinc-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all duration-200"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label htmlFor="auth-email-address" className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 w-4 h-4 text-zinc-400" />
                  <input
                    id="auth-email-address"
                    name="email"
                    autoComplete="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="user@domain.com"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E6E6EA] dark:border-zinc-800 bg-[#FAFAFB] dark:bg-zinc-900/60 text-xs text-[#1F1F24] dark:text-white placeholder-[#8A8A95] dark:placeholder-zinc-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all duration-200"
                  />
                </div>
              </div>

              {mode !== 'forgot' && (
                <div className="space-y-1">
                  <label htmlFor="auth-password-input" className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 w-4 h-4 text-zinc-400" />
                    <input
                      id="auth-password-input"
                      name="password"
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E6E6EA] dark:border-zinc-800 bg-[#FAFAFB] dark:bg-zinc-900/60 text-xs text-[#1F1F24] dark:text-white placeholder-[#8A8A95] dark:placeholder-zinc-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all duration-200"
                    />
                  </div>
                </div>
              )}

              {mode === 'signin' && (
                <div className="flex justify-end pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMode('forgot');
                    }}
                    className="text-[11px] font-bold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-md shadow-blue-500/20 active:scale-[0.985]"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                ) : (
                  <>
                    <span>
                      {mode === 'signin' && 'Sign In'}
                      {mode === 'signup' && 'Create Account'}
                      {mode === 'forgot' && 'Send Reset Link'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Alternating tab links */}
            <div className="pt-2 text-center text-xs text-zinc-400">
              {mode === 'signin' && (
                <p>
                  Don't have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMode('signup');
                    }}
                    className="font-bold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    Create Account
                  </button>
                </p>
              )}
              {mode === 'signup' && (
                <p>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMode('signin');
                    }}
                    className="font-bold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    Sign In
                  </button>
                </p>
              )}
              {mode === 'forgot' && (
                <p>
                  Remembered your password?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMode('signin');
                    }}
                    className="font-bold text-blue-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    Sign In
                  </button>
                </p>
              )}
            </div>
          </div>
        ) : (
          /* Email Verification interface */
          <div className="space-y-5 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/20">
              <Mail className="w-6 h-6 animate-pulse" />
            </div>

            <div className="space-y-1.5">
              <h4 className="text-sm font-extrabold text-[#1F1F24] dark:text-white">
                Verify Your Email Address
              </h4>
              <p className="text-xs text-zinc-500 leading-relaxed max-w-sm mx-auto">
                A verification link has been initialized for <span className="font-semibold text-[#1F1F24] dark:text-white">{email}</span>. Please click the link inside that email to activate your account.
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleRequestVerification}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                ) : (
                  <span>Resend Verification Email</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setSuccessMessage(null);
                  setMode('signin');
                }}
                className="w-full py-2 text-zinc-400 hover:text-white text-xs font-semibold cursor-pointer"
              >
                Return to Login
              </button>
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-[#E6E6EA] dark:border-zinc-800/60 text-center flex items-center justify-center gap-1 text-[10px] text-zinc-400 select-none">
          <Sparkles className="w-3.5 h-3.5 text-blue-500" />
          <span>Secure production-grade client-side encryption.</span>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalBody, document.body);
  }
  return modalBody;
};
