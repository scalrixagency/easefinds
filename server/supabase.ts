import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

export const AUTHORIZED_ADMIN_EMAIL = 'abdunofficial360@gmail.com';

export function isRealEnvValue(value: string | undefined): boolean {
  const trimmed = (value || '').trim();
  if (!trimmed) return false;
  const upper = trimmed.toUpperCase();
  if (
    upper.startsWith('MY_') ||
    upper.startsWith('YOUR_') ||
    upper === 'PLACEHOLDER' ||
    upper.includes('REPLACE_WITH')
  ) {
    return false;
  }
  return true;
}

export function normalizeSupabaseUrl(value: string | undefined): string {
  const cleaned = (value || '').trim().replace(/^['"]|['"]$/g, '');
  if (!isRealEnvValue(cleaned)) return '';

  let candidate = cleaned;
  if (/^[a-z0-9]{15,30}$/i.test(candidate)) {
    candidate = `https://${candidate}.supabase.co`;
  } else if (/^[a-z0-9-]+\.supabase\.co(\/.*)?$/i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
}

function safeCreateClient(
  url: string,
  key: string,
  bearerToken?: string
): SupabaseClient | null {
  if (!url || !isRealEnvValue(key)) return null;
  try {
    return createClient(url, key, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
      ...(bearerToken
        ? {
            global: {
              headers: {
                Authorization: `Bearer ${bearerToken}`,
              },
            },
          }
        : {}),
    });
  } catch {
    return null;
  }
}

export function getAuthorizedAdminEmail(): string {
  const envEmail = (process.env.ADMIN_AUTHORIZED_EMAIL || '').trim().toLowerCase();
  if (isRealEnvValue(envEmail)) {
    return envEmail;
  }
  return AUTHORIZED_ADMIN_EMAIL;
}

const supabaseUrl = normalizeSupabaseUrl(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
);
const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const publishableKey = (
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  ''
).trim();

export const supabaseAdmin: SupabaseClient | null = safeCreateClient(
  supabaseUrl,
  serviceRoleKey
);

export const supabasePublic: SupabaseClient | null = safeCreateClient(
  supabaseUrl,
  publishableKey
);

export function createUserScopedClient(accessToken: string): SupabaseClient | null {
  if (supabaseAdmin) return supabaseAdmin;
  return safeCreateClient(supabaseUrl, publishableKey, accessToken);
}

export interface ServerConfigStatus {
  supabaseUrlConfigured: boolean;
  supabaseConfigured: boolean;
  supabaseBrowserConfigured: boolean;
  adminEmailConfigured: boolean;
}

export function getServerConfigStatus(): ServerConfigStatus {
  const browserUrl = normalizeSupabaseUrl(process.env.VITE_SUPABASE_URL);
  const browserKey = (
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  return {
    supabaseUrlConfigured: Boolean(supabaseUrl),
    supabaseConfigured: Boolean(supabaseAdmin || supabasePublic),
    supabaseBrowserConfigured: Boolean(browserUrl && isRealEnvValue(browserKey)),
    adminEmailConfigured: isRealEnvValue(getAuthorizedAdminEmail()),
  };
}
