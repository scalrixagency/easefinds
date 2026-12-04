import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BRAND_LOGO_SRC } from '../data/product';
import { isBrowserSupabaseConfigured, supabaseClient } from '../lib/supabaseClient';
import { AUTHORIZED_ADMIN_EMAIL, useAdminAuth } from './AdminAuthContext';

const MAX_PASSCODE_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

export function AdminLoginPage() {
  const navigate = useNavigate();
  const {
    isLoading,
    isAuthorized,
    hasPrimarySession,
    authStage,
    adminEmail,
    authError,
    configStatus,
    refreshAuth,
    submitAdminPasscode,
    signOut,
  } = useAdminAuth();

  // Step 1: Primary sign-in state
  const [email, setEmail] = useState(AUTHORIZED_ADMIN_EMAIL);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Step 2: Admin Passcode verification state
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [verifyingPasscode, setVerifyingPasscode] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  useEffect(() => {
    if (!isLoading && isAuthorized) {
      navigate('/admin', { replace: true });
    }
  }, [isLoading, isAuthorized, navigate]);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((prev) => {
        if (prev <= 1) {
          setFailedAttempts(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  const isBackendReady = Boolean(isBrowserSupabaseConfigured && supabaseClient);

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    if (!supabaseClient || !isBackendReady) {
      setErrorMessage('Supabase browser authentication is not configured yet.');
      return;
    }

    setGoogleLoading(true);
    try {
      const { error } = await supabaseClient.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/admin/login`,
          queryParams: {
            login_hint: AUTHORIZED_ADMIN_EMAIL,
            prompt: 'select_account',
          },
        },
      });
      if (error) {
        setErrorMessage(error.message);
        setGoogleLoading(false);
      }
    } catch {
      setErrorMessage('Unable to start Google Sign-In right now.');
      setGoogleLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!supabaseClient || !isBackendReady) {
      setErrorMessage('Supabase browser authentication is not configured yet.');
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setErrorMessage('Please enter your authorized admin email and password.');
      return;
    }

    if (normalizedEmail !== AUTHORIZED_ADMIN_EMAIL) {
      setErrorMessage(
        `Access denied. Only ${AUTHORIZED_ADMIN_EMAIL} is authorized to sign in.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      const signedInEmail = (data.user?.email || '').trim().toLowerCase();
      if (signedInEmail !== AUTHORIZED_ADMIN_EMAIL) {
        await supabaseClient.auth.signOut().catch(() => {});
        setErrorMessage(
          `Access denied. Only ${AUTHORIZED_ADMIN_EMAIL} is authorized.`
        );
        return;
      }

      setPassword('');
      await refreshAuth();
    } catch {
      setErrorMessage('Unable to sign in right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (lockoutSeconds > 0) {
      setErrorMessage(
        `Too many incorrect attempts. Please wait ${lockoutSeconds}s before trying again.`
      );
      return;
    }

    const cleanCode = passcode.trim();
    if (!cleanCode) {
      setErrorMessage('Please enter the Admin Passcode.');
      return;
    }

    setVerifyingPasscode(true);
    try {
      const result = await submitAdminPasscode(cleanCode);
      if (!result.ok) {
        const nextAttempts = failedAttempts + 1;
        setFailedAttempts(nextAttempts);
        if (nextAttempts >= MAX_PASSCODE_ATTEMPTS) {
          setLockoutSeconds(LOCKOUT_SECONDS);
          setErrorMessage(
            `Incorrect Admin Passcode. Too many attempts—please wait ${LOCKOUT_SECONDS}s.`
          );
        } else {
          setErrorMessage(
            result.error || 'Incorrect Admin Passcode. Please try again.'
          );
        }
        return;
      }

      setFailedAttempts(0);
      setLockoutSeconds(0);
      setPasscode('');
      navigate('/admin', { replace: true });
    } catch {
      setErrorMessage('Failed to verify Admin Passcode. Please try again.');
    } finally {
      setVerifyingPasscode(false);
    }
  };

  const handleCancelAndSignOut = async () => {
    setErrorMessage(null);
    setPasscode('');
    setShowPasscode(false);
    setFailedAttempts(0);
    setLockoutSeconds(0);
    await signOut();
  };

  const isPasscodeStep = hasPrimarySession && authStage === 'passcode';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center px-4 py-12">
      <div className="w-full max-w-md mx-auto">
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-6 sm:p-8 shadow-2xs">
          <div className="flex flex-col items-start">
            <img
              src={BRAND_LOGO_SRC}
              alt="EaseFinds.pk"
              referrerPolicy="no-referrer"
              className="h-12 w-auto object-contain"
            />
            <div className="mt-5 flex items-center gap-2 text-[#07234B]">
              {isPasscodeStep ? (
                <ShieldCheck className="w-4 h-4 text-[#008B8B]" aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4 text-[#008B8B]" aria-hidden="true" />
              )}
              <h1 className="text-xl font-semibold tracking-tight">
                {isPasscodeStep ? 'Admin Passcode' : 'Admin Sign In'}
              </h1>
            </div>
            <p className="mt-1 text-sm text-[#64748B]">
              {isPasscodeStep
                ? `Gmail verified for ${adminEmail || AUTHORIZED_ADMIN_EMAIL}. Enter your Admin Passcode to unlock the Admin Panel.`
                : `Restricted to ${AUTHORIZED_ADMIN_EMAIL} with Admin Passcode verification.`}
            </p>

            {/* Clear 2-Step Progress Indicator */}
            <div className="mt-4 w-full grid grid-cols-2 gap-2 text-[11px] font-medium">
              <div
                className={`px-2.5 py-1.5 rounded border flex items-center gap-1.5 ${
                  hasPrimarySession
                    ? 'border-[#008B8B]/40 bg-[#F0FDFA] text-[#007474]'
                    : 'border-[#07234B]/30 bg-[#F8FAFC] text-[#07234B]'
                }`}
              >
                {hasPrimarySession ? (
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <span className="w-4 h-4 rounded-full bg-[#07234B] text-white inline-flex items-center justify-center text-[10px]">
                    1
                  </span>
                )}
                <span>Gmail Sign-In</span>
              </div>

              <div
                className={`px-2.5 py-1.5 rounded border flex items-center gap-1.5 ${
                  isPasscodeStep
                    ? 'border-[#07234B]/30 bg-[#F8FAFC] text-[#07234B]'
                    : 'border-[#E5E7EB] bg-white text-[#94A3B8]'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[10px] ${
                    isPasscodeStep
                      ? 'bg-[#07234B] text-white'
                      : 'bg-[#E2E8F0] text-[#64748B]'
                  }`}
                >
                  2
                </span>
                <span>Admin Passcode</span>
              </div>
            </div>
          </div>

          {!isBackendReady && (
            <div className="mt-5 p-3.5 rounded-md border border-[#F47D15]/40 bg-[#FFF7ED] text-xs text-[#7C2D12] space-y-1.5">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-[#F47D15] shrink-0" />
                <span>Setup Required</span>
              </div>
              <p>
                Configure <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code> to
                enable admin sign-in.
              </p>
              {configStatus && !configStatus.adminEmailConfigured && (
                <p className="font-mono text-[11px]">ADMIN_AUTHORIZED_EMAIL</p>
              )}
            </div>
          )}

          {(errorMessage || authError) && (
            <div
              role="alert"
              className="mt-5 p-3 rounded-md border border-red-200 bg-red-50 text-xs text-[#B91C1C]"
            >
              {errorMessage || authError}
            </div>
          )}

          {isPasscodeStep ? (
            /* STEP 2: ADMIN PASSCODE VERIFICATION */
            <div className="mt-6 space-y-4">
              <form onSubmit={handleVerifyPasscode} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="admin-passcode"
                    className="block text-xs font-medium text-[#07234B] mb-1.5"
                  >
                    Enter Admin Passcode
                  </label>
                  <div className="relative">
                    <KeyRound
                      className="w-4 h-4 text-[#94A3B8] absolute left-3 top-3.5"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-passcode"
                      type={showPasscode ? 'text' : 'password'}
                      inputMode="numeric"
                      autoComplete="off"
                      autoFocus
                      maxLength={6}
                      required
                      disabled={lockoutSeconds > 0 || verifyingPasscode}
                      value={passcode}
                      onChange={(e) =>
                        setPasscode(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="••••••"
                      className="w-full h-11 pl-9 pr-10 rounded-md border border-[#D1D5DB] text-base font-mono tracking-[0.25em] text-[#07234B] tabular-nums focus:outline-none focus:border-[#07234B] focus:ring-1 focus:ring-[#07234B] disabled:bg-[#F8FAFC]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscode((prev) => !prev)}
                      aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                      className="absolute right-2.5 top-2.5 p-1 text-[#64748B] hover:text-[#07234B] cursor-pointer"
                    >
                      {showPasscode ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={
                    verifyingPasscode ||
                    lockoutSeconds > 0 ||
                    passcode.trim().length < 1
                  }
                  className="w-full h-11 rounded-md bg-[#07234B] hover:bg-[#051A38] disabled:opacity-60 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {verifyingPasscode ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Verifying Passcode...</span>
                    </>
                  ) : lockoutSeconds > 0 ? (
                    <span>Try again in {lockoutSeconds}s</span>
                  ) : (
                    <span>Verify Passcode &amp; Unlock Admin</span>
                  )}
                </button>
              </form>

              <button
                type="button"
                onClick={handleCancelAndSignOut}
                className="w-full h-10 px-3 rounded-md border border-[#E5E7EB] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#475569] hover:text-[#07234B] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign out &amp; switch account</span>
              </button>
            </div>
          ) : (
            /* STEP 1: PRIMARY GMAIL SIGN IN (GOOGLE OR EMAIL/PASSWORD) */
            <div className="mt-6 space-y-5">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || submitting || isLoading}
                className="w-full h-11 px-4 rounded-md border border-[#D1D5DB] bg-white hover:bg-[#F8FAFC] disabled:opacity-60 text-sm font-semibold text-[#07234B] transition-colors inline-flex items-center justify-center gap-2.5 cursor-pointer"
              >
                {googleLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Connecting to Google...</span>
                  </>
                ) : (
                  <>
                    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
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

              <div className="relative flex items-center">
                <div className="flex-grow border-t border-[#E5E7EB]" />
                <span className="shrink mx-3 text-[11px] uppercase tracking-wider text-[#94A3B8]">
                  or password sign in
                </span>
                <div className="flex-grow border-t border-[#E5E7EB]" />
              </div>

              <form onSubmit={handlePasswordSubmit} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="admin-email"
                    className="block text-xs font-medium text-[#07234B] mb-1.5"
                  >
                    Authorized Gmail
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={AUTHORIZED_ADMIN_EMAIL}
                    className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] focus:outline-none focus:border-[#07234B] focus:ring-1 focus:ring-[#07234B]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-medium text-[#07234B] mb-1.5"
                  >
                    Password
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full h-10 px-3 rounded-md border border-[#D1D5DB] text-sm text-[#07234B] focus:outline-none focus:border-[#07234B] focus:ring-1 focus:ring-[#07234B]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || googleLoading || isLoading}
                  className="w-full h-11 rounded-md bg-[#07234B] hover:bg-[#051A38] disabled:opacity-60 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <span>Continue to Admin Passcode</span>
                  )}
                </button>
              </form>
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-[#E5E7EB] flex items-center justify-between text-xs text-[#64748B]">
            <Link to="/" className="hover:text-[#07234B] transition-colors">
              ← Back to Storefront
            </Link>
            <span>Passcode Protected · Admin Only</span>
          </div>
        </div>
      </div>
    </div>
  );
}
