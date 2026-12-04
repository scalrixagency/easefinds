import { createClient, type SupabaseClient } from '@supabase/supabase-js';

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

const supabaseUrl = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL);
const supabasePublishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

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

export const supabaseClient: SupabaseClient | null = safeCreateBrowserClient(
  supabaseUrl,
  supabasePublishableKey
);

export const isBrowserSupabaseConfigured = Boolean(supabaseClient);
