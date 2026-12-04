import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

export const AUTHORIZED_ADMIN_EMAIL = 'abdunofficial360@gmail.com';

export function isRealEnvValue(value: string | undefined): boolean {
  const trimmed = (value || '').trim().replace(/^['"]|['"]$/g, '');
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

export function cleanEnvValue(value: string | undefined): string {
  const cleaned = (value || '').trim().replace(/^['"]|['"]$/g, '');
  return isRealEnvValue(cleaned) ? cleaned : '';
}

export function firstRealEnvValue(...candidates: Array<string | undefined>): string {
  for (const candidate of candidates) {
    const cleaned = cleanEnvValue(candidate);
    if (cleaned) return cleaned;
  }
  return '';
}

export function normalizeSupabaseUrl(value: string | undefined): string {
  const cleaned = cleanEnvValue(value);
  if (!cleaned) return '';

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

export function firstValidSupabaseUrl(
  ...candidates: Array<string | undefined>
): string {
  for (const candidate of candidates) {
    const normalized = normalizeSupabaseUrl(candidate);
    if (normalized) return normalized;
  }
  return '';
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
  const envEmail = cleanEnvValue(process.env.ADMIN_AUTHORIZED_EMAIL).toLowerCase();
  if (envEmail) {
    return envEmail;
  }
  return AUTHORIZED_ADMIN_EMAIL;
}

function isServiceRoleKeyCandidate(value: string): boolean {
  if (!value) return false;
  if (value.startsWith('sb_publishable_')) return false;
  if (value.startsWith('sb_secret_')) return true;

  const parts = value.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(
        Buffer.from(parts[1], 'base64url').toString('utf8')
      ) as { role?: string };
      if (payload.role === 'anon' || payload.role === 'authenticated') {
        return false;
      }
      if (payload.role === 'service_role') {
        return true;
      }
    } catch {
      // Non-standard JWT; treat cautiously
    }
  }

  return true;
}

function resolveSupabaseCredentials(): {
  url: string;
  serviceRoleKey: string;
  publicKey: string;
} {
  const url = firstValidSupabaseUrl(
    process.env.SUPABASE_URL,
    process.env.VITE_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_URL
  );
  const rawServiceCandidate = firstRealEnvValue(
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    process.env.SUPABASE_SERVICE_KEY
  );
  const serviceRoleKey = isServiceRoleKeyCandidate(rawServiceCandidate)
    ? rawServiceCandidate
    : '';
  const publicKey = firstRealEnvValue(
    process.env.SUPABASE_ANON_KEY,
    process.env.VITE_SUPABASE_ANON_KEY,
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    process.env.SUPABASE_PUBLISHABLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    !serviceRoleKey ? rawServiceCandidate : ''
  );
  return { url, serviceRoleKey, publicKey };
}

export function getMissingServerSupabaseConfigMessage(): string {
  const { url, serviceRoleKey, publicKey } = resolveSupabaseCredentials();
  const missing: string[] = [];

  if (!url) {
    missing.push('SUPABASE_URL (or VITE_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_URL)');
  }
  if (!serviceRoleKey && !publicKey) {
    missing.push(
      'SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY (or VITE_SUPABASE_ANON_KEY / VITE_SUPABASE_PUBLISHABLE_KEY / NEXT_PUBLIC_SUPABASE_ANON_KEY)'
    );
  }

  if (missing.length === 0) return '';
  return `Missing Supabase environment variable: ${missing.join(' and ')}.`;
}

const initialCreds = resolveSupabaseCredentials();

export const supabaseAdmin: SupabaseClient | null = safeCreateClient(
  initialCreds.url,
  initialCreds.serviceRoleKey
);

export const supabasePublic: SupabaseClient | null = safeCreateClient(
  initialCreds.url,
  initialCreds.publicKey
);

let cachedDynamicAdminKey = initialCreds.serviceRoleKey;
let cachedDynamicAdminUrl = initialCreds.url;
let dynamicAdminClient: SupabaseClient | null = supabaseAdmin;

let cachedDynamicPublicKey = initialCreds.publicKey;
let cachedDynamicPublicUrl = initialCreds.url;
let dynamicPublicClient: SupabaseClient | null = supabasePublic;

export function getServerSupabaseClients(): {
  admin: SupabaseClient | null;
  pub: SupabaseClient | null;
} {
  const { url, serviceRoleKey, publicKey } = resolveSupabaseCredentials();

  if (
    url !== cachedDynamicAdminUrl ||
    serviceRoleKey !== cachedDynamicAdminKey
  ) {
    cachedDynamicAdminUrl = url;
    cachedDynamicAdminKey = serviceRoleKey;
    dynamicAdminClient = safeCreateClient(url, serviceRoleKey);
  }

  if (url !== cachedDynamicPublicUrl || publicKey !== cachedDynamicPublicKey) {
    cachedDynamicPublicUrl = url;
    cachedDynamicPublicKey = publicKey;
    dynamicPublicClient = safeCreateClient(url, publicKey);
  }

  return {
    admin: dynamicAdminClient,
    pub: dynamicPublicClient,
  };
}

export function createUserScopedClient(accessToken: string): SupabaseClient | null {
  const { admin } = getServerSupabaseClients();
  if (admin) return admin;
  const { url, publicKey } = resolveSupabaseCredentials();
  return safeCreateClient(url, publicKey, accessToken);
}

export function createAuthenticatedUserClient(accessToken: string): SupabaseClient | null {
  const { url, publicKey } = resolveSupabaseCredentials();
  return safeCreateClient(url, publicKey, accessToken);
}

export interface ServerConfigStatus {
  supabaseUrlConfigured: boolean;
  supabaseConfigured: boolean;
  supabaseBrowserConfigured: boolean;
  adminEmailConfigured: boolean;
}

export function getServerConfigStatus(): ServerConfigStatus {
  const { url } = resolveSupabaseCredentials();
  const { admin, pub } = getServerSupabaseClients();

  const browserUrl = firstValidSupabaseUrl(
    process.env.VITE_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_URL
  );
  const browserKey = firstRealEnvValue(
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    process.env.VITE_SUPABASE_ANON_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    process.env.SUPABASE_PUBLISHABLE_KEY,
    process.env.SUPABASE_ANON_KEY
  );

  return {
    supabaseUrlConfigured: Boolean(url),
    supabaseConfigured: Boolean(admin || pub),
    supabaseBrowserConfigured: Boolean(browserUrl && browserKey),
    adminEmailConfigured: isRealEnvValue(getAuthorizedAdminEmail()),
  };
}
