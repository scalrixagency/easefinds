import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { isBrowserSupabaseConfigured, supabaseClient } from '../lib/supabaseClient';
import type { ServerConfigStatus } from '../types/store';
import {
  AdminApiError,
  adminFetch,
  AUTHORIZED_ADMIN_EMAIL,
  clearAdminPasscodeVerification,
  isAdminPasscodeVerified,
  markAdminPasscodeVerified,
  verifyAdminPasscode,
} from './api';

export { AUTHORIZED_ADMIN_EMAIL };

export type AdminAuthStage = 'signin' | 'passcode' | 'verified';

interface PasscodeVerifyResult {
  ok: boolean;
  error?: string;
}

interface AdminAuthContextValue {
  isLoading: boolean;
  isAuthorized: boolean;
  hasPrimarySession: boolean;
  authStage: AdminAuthStage;
  adminEmail: string | null;
  authError: string | null;
  configStatus: ServerConfigStatus | null;
  refreshAuth: () => Promise<void>;
  submitAdminPasscode: (passcode: string) => Promise<PasscodeVerifyResult>;
  signOut: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

async function consumeAuthCallbackIfPresent(): Promise<string | null> {
  if (typeof window === 'undefined' || !supabaseClient) return null;

  const url = new URL(window.location.href);
  const queryError =
    url.searchParams.get('error_description') || url.searchParams.get('error');
  const code = url.searchParams.get('code');

  if (queryError) {
    window.history.replaceState({}, '', url.pathname);
    return queryError;
  }

  if (code) {
    const { error } = await supabaseClient.auth.exchangeCodeForSession(code);
    window.history.replaceState({}, '', url.pathname);
    if (error) return error.message;
    return null;
  }

  if (window.location.hash && window.location.hash.length > 1) {
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    const hashError =
      hashParams.get('error_description') || hashParams.get('error');
    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');

    if (hashError) {
      window.history.replaceState({}, '', url.pathname);
      return hashError;
    }

    if (accessToken && refreshToken) {
      const { error } = await supabaseClient.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      window.history.replaceState({}, '', url.pathname);
      if (error) return error.message;
    }
  }

  return null;
}

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [hasPrimarySession, setHasPrimarySession] = useState(false);
  const [authStage, setAuthStage] = useState<AdminAuthStage>('signin');
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [configStatus, setConfigStatus] = useState<ServerConfigStatus | null>(null);

  const resetAuthState = useCallback((errorMsg: string | null = null) => {
    setIsAuthorized(false);
    setHasPrimarySession(false);
    setAuthStage('signin');
    setAdminEmail(null);
    setAuthError(errorMsg);
  }, []);

  const refreshAuth = useCallback(async () => {
    setIsLoading(true);
    setAuthError(null);

    try {
      try {
        const cfgRes = await fetch('/api/admin/config-status');
        const ct = cfgRes.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const cfgJson = (await cfgRes.json()) as { config?: ServerConfigStatus };
          if (cfgJson.config) setConfigStatus(cfgJson.config);
        }
      } catch {
        // Ignore config-status network error on static preview
      }

      if (!isBrowserSupabaseConfigured || !supabaseClient) {
        clearAdminPasscodeVerification();
        resetAuthState();
        return;
      }

      const callbackError = await consumeAuthCallbackIfPresent();
      if (callbackError) {
        clearAdminPasscodeVerification();
        resetAuthState(callbackError);
        return;
      }

      const { data } = await supabaseClient.auth.getSession();
      const session = data.session;
      if (!session) {
        clearAdminPasscodeVerification();
        resetAuthState();
        return;
      }

      // 1. Primary factor check: strictly abdunofficial360@gmail.com (case-insensitive)
      const sessionEmail = (session.user?.email || '').trim().toLowerCase();
      if (sessionEmail !== AUTHORIZED_ADMIN_EMAIL) {
        clearAdminPasscodeVerification();
        await supabaseClient.auth.signOut().catch(() => {});
        resetAuthState(
          `Access denied. Only ${AUTHORIZED_ADMIN_EMAIL} is authorized.`
        );
        return;
      }

      setHasPrimarySession(true);
      setAdminEmail(sessionEmail);

      // 2. Second factor check: Admin Passcode verified for this session
      if (!isAdminPasscodeVerified(session)) {
        setIsAuthorized(false);
        setAuthStage('passcode');
        return;
      }

      // 3. Server-side admin verification (when API server is active)
      try {
        const me = await adminFetch<{ email: string; config: ServerConfigStatus }>(
          '/api/admin/me'
        );
        setIsAuthorized(true);
        setAuthStage('verified');
        setAdminEmail(me.email);
        if (me.config) setConfigStatus(me.config);
      } catch (err) {
        if (
          err instanceof AdminApiError &&
          (err.status === 401 || err.status === 403)
        ) {
          clearAdminPasscodeVerification();
          await supabaseClient.auth.signOut().catch(() => {});
          resetAuthState(err.message);
          return;
        }
        // Static preview fallback when Express API isn't mounted
        setIsAuthorized(true);
        setAuthStage('verified');
        setAdminEmail(sessionEmail);
      }
    } catch (err) {
      resetAuthState(
        err instanceof Error && err.message !== 'Admin authentication required.'
          ? err.message
          : null
      );
    } finally {
      setIsLoading(false);
    }
  }, [resetAuthState]);

  const submitAdminPasscode = useCallback(
    async (passcode: string): Promise<PasscodeVerifyResult> => {
      if (!supabaseClient || !isBrowserSupabaseConfigured) {
        return {
          ok: false,
          error: 'Supabase browser authentication is not configured yet.',
        };
      }

      const { data } = await supabaseClient.auth.getSession();
      const session = data.session;
      if (!session) {
        clearAdminPasscodeVerification();
        resetAuthState('Your session expired. Please sign in again.');
        return { ok: false, error: 'Your session expired. Please sign in again.' };
      }

      const sessionEmail = (session.user?.email || '').trim().toLowerCase();
      if (sessionEmail !== AUTHORIZED_ADMIN_EMAIL) {
        clearAdminPasscodeVerification();
        await supabaseClient.auth.signOut().catch(() => {});
        const msg = `Access denied. Only ${AUTHORIZED_ADMIN_EMAIL} is authorized.`;
        resetAuthState(msg);
        return { ok: false, error: msg };
      }

      if (!verifyAdminPasscode(passcode)) {
        return {
          ok: false,
          error: 'Incorrect Admin Passcode. Please try again.',
        };
      }

      markAdminPasscodeVerified(session);
      await refreshAuth();
      return { ok: true };
    },
    [refreshAuth, resetAuthState]
  );

  useEffect(() => {
    refreshAuth();

    if (!supabaseClient) return;
    const {
      data: { subscription },
    } = supabaseClient.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        clearAdminPasscodeVerification();
        resetAuthState();
        return;
      }
      if (
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED' ||
        event === 'USER_UPDATED'
      ) {
        refreshAuth();
      }
    });

    return () => subscription.unsubscribe();
  }, [refreshAuth, resetAuthState]);

  const signOut = useCallback(async () => {
    clearAdminPasscodeVerification();
    if (supabaseClient) {
      await supabaseClient.auth.signOut();
    }
    resetAuthState();
  }, [resetAuthState]);

  return (
    <AdminAuthContext.Provider
      value={{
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
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  }
  return ctx;
}
