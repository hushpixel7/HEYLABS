import React, { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Lock, X } from 'lucide-react';
import {
  createAccountWithEmailPassword,
  signInWithEmailPassword,
  signInWithGoogle,
} from '../lib/firebase';

interface SignInWindowProps {
  isModal?: boolean;
  onClose?: () => void;
  onSignedIn?: () => void;
}

const ADAM_PORTRAIT_PATH = '/src/assets/images/adam_voice_portrait_1795943902831.jpg';

export const SignInWindow: React.FC<SignInWindowProps> = ({
  isModal = false,
  onClose,
  onSignedIn,
}) => {
  const [authTab, setAuthTab] = useState<'signin' | 'create'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mapAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('popup-closed-by-user')) {
      return 'Sign-in window was closed before completing Google authentication.';
    }
    if (msg.includes('popup-blocked')) {
      return 'Please allow pop-ups in your browser to open the Google sign-in window.';
    }
    if (msg.includes('auth/operation-not-allowed')) {
      return 'Email/Password sign-in must be enabled under Firebase Console > Authentication > Sign-in method.';
    }
    if (msg.includes('auth/email-already-in-use')) {
      return 'An account with this email already exists. Switch to Sign In instead.';
    }
    if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
      return 'Incorrect email or password. Please check your credentials and try again.';
    }
    if (msg.includes('auth/weak-password')) {
      return 'Password must be at least 6 characters long.';
    }
    if (msg.includes('auth/invalid-email')) {
      return 'Please enter a valid email address.';
    }
    return msg || 'Authentication failed. Please try again.';
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoadingGoogle(true);
    try {
      await signInWithGoogle();
      onSignedIn?.();
      onClose?.();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }
    if (authTab === 'create' && password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    setError(null);
    setLoadingEmail(true);
    try {
      if (authTab === 'create') {
        await createAccountWithEmailPassword(email, password, displayName);
      } else {
        await signInWithEmailPassword(email, password);
      }
      onSignedIn?.();
      onClose?.();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoadingEmail(false);
    }
  };

  const busy = loadingGoogle || loadingEmail;

  const windowCard = (
    <div
      role={isModal ? 'dialog' : undefined}
      aria-modal={isModal ? 'true' : undefined}
      aria-labelledby="signin-window-title"
      className="w-full max-w-[420px] bg-white border border-zinc-200 rounded-xl shadow-[0_8px_30px_rgba(0,0,0,0.06)] overflow-hidden"
    >
      {/* Window Chrome Header */}
      <div className="px-5 py-3 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/80">
        <div className="flex items-center gap-2 text-xs font-medium text-zinc-700">
          <Lock className="w-3.5 h-3.5 text-zinc-500" />
          <span>HEY LABS Account</span>
        </div>
        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in window"
            className="w-7 h-7 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-zinc-800 hover:bg-zinc-200/60 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-6">
        {/* Clean Brand Header */}
        <div className="flex items-center gap-3.5">
          <img
            src={ADAM_PORTRAIT_PATH}
            alt="HEY LABS studio portrait"
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-lg object-cover border border-zinc-200 shrink-0"
          />
          <div>
            <h2
              id="signin-window-title"
              className="font-display text-xl font-bold tracking-tight text-zinc-950"
            >
              {authTab === 'signin' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              {authTab === 'signin'
                ? 'Sign in to access HEY LABS'
                : 'Create an account with email and password'}
            </p>
          </div>
        </div>

        {/* Google Sign-In */}
        <button
          type="button"
          disabled={busy}
          onClick={handleGoogleSignIn}
          className="mt-5 w-full py-2.5 px-4 bg-white hover:bg-zinc-50 border border-zinc-300 hover:border-zinc-400 disabled:opacity-50 text-zinc-900 text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          {loadingGoogle ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-zinc-600" />
              <span>Connecting Google...</span>
            </>
          ) : (
            <>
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
              <span>Continue with Google</span>
            </>
          )}
        </button>

        {/* Divider */}
        <div className="my-5 flex items-center gap-3">
          <div className="flex-1 h-px bg-zinc-200" />
          <span className="text-[11px] font-medium text-zinc-400">
            or continue with email
          </span>
          <div className="flex-1 h-px bg-zinc-200" />
        </div>

        {/* Mode Switch */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-zinc-100 rounded-lg mb-4">
          <button
            type="button"
            onClick={() => {
              setAuthTab('signin');
              setError(null);
            }}
            className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
              authTab === 'signin'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthTab('create');
              setError(null);
            }}
            className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
              authTab === 'create'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            Create Account
          </button>
        </div>

        {/* Email / Password Form */}
        <form onSubmit={handleEmailSubmit} className="space-y-3">
          {authTab === 'create' && (
            <div>
              <label
                htmlFor="auth-display-name"
                className="block text-xs font-medium text-zinc-700 mb-1"
              >
                Full Name
              </label>
              <input
                id="auth-display-name"
                type="text"
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Alex Morgan"
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950 transition-colors"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-medium text-zinc-700 mb-1"
            >
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950 transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-medium text-zinc-700 mb-1"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={
                  authTab === 'create' ? 'new-password' : 'current-password'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  authTab === 'create' ? 'At least 6 characters' : 'Enter password'
                }
                className="w-full pl-3 pr-9 py-2 text-sm bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="px-3 py-2.5 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2 text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 bg-zinc-950 hover:bg-zinc-800 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {loadingEmail ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  {authTab === 'create' ? 'Creating Account...' : 'Signing In...'}
                </span>
              </>
            ) : (
              <span>
                {authTab === 'create' ? 'Create Account with Password' : 'Sign In'}
              </span>
            )}
          </button>
        </form>
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 bg-zinc-950/50 backdrop-blur-[2px] flex items-center justify-center p-4">
        {windowCard}
      </div>
    );
  }

  return windowCard;
};
