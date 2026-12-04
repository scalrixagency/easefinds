import { createClient, type SupabaseClient } from '@supabase/supabase-js';

declare const __PUBLIC_SUPABASE_URL__: string;
declare const __PUBLIC_SUPABASE_ANON_KEY__: string;

function normalizeSupabaseUrl(value: string | undefined): string {
  const cleaned = (value || '').trim().replace(/^['"]|['"]$/g, '');
  if (!cleaned) return '';

  const upper = cleaned.toUpperCase();
  if (
    upper.startsWith('MY_') ||
    upper.startsWith('YOUR_') ||
    upper === 'PLACEHOLDER' ||
    upper.includes('REPLACE_WITH')
  ) {
    return '';
  }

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

function pickRealClientValue(...candidates: Array<string | undefined>): string {
  for (const raw of candidates) {
    const cleaned = (raw || '').trim().replace(/^['"]|['"]$/g, '');
    if (!cleaned) continue;
    const upper = cleaned.toUpperCase();
    if (
      upper.startsWith('MY_') ||
      upper.startsWith('YOUR_') ||
      upper === 'PLACEHOLDER' ||
      upper.includes('REPLACE_WITH')
    ) {
      continue;
    }
    return cleaned;
  }
  return '';
}

const supabaseUrl = normalizeSupabaseUrl(
  pickRealClientValue(
    import.meta.env.VITE_SUPABASE_URL,
    typeof __PUBLIC_SUPABASE_URL__ !== 'undefined' ? __PUBLIC_SUPABASE_URL__ : ''
  )
);

const supabasePublishableKey = pickRealClientValue(
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  typeof __PUBLIC_SUPABASE_ANON_KEY__ !== 'undefined'
    ? __PUBLIC_SUPABASE_ANON_KEY__
    : ''
);

function safeCreateBrowserClient(url: string, key: string): SupabaseClient | null {
  if (!url || !key) return null;
  try {
    return createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  } catch {
    return null;
  }
}

export function getMissingSupabaseClientConfigMessage(): string {
  const missing: string[] = [];
  if (!supabaseUrl) {
    missing.push('VITE_SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL / SUPABASE_URL)');
  }
  if (!supabasePublishableKey) {
    missing.push(
      'VITE_SUPABASE_ANON_KEY / VITE_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY / SUPABASE_ANON_KEY)'
    );
  }
  if (missing.length === 0) return '';
  return `Missing Supabase configuration: ${missing.join(' and ')}.`;
}

export const supabaseClient: SupabaseClient | null = safeCreateBrowserClient(
  supabaseUrl,
  supabasePublishableKey
);

export const isBrowserSupabaseConfigured = Boolean(supabaseClient);
