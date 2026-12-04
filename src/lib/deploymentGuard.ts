declare const __IS_VERCEL_BUILD__: boolean;
declare const __ALLOWED_STORE_DOMAINS__: string;

export const BLOCKED_DEPLOYMENT_MESSAGE =
  'Ordering is only enabled on the official Vercel store.';

export const BLOCKED_ADMIN_DEPLOYMENT_MESSAGE =
  'Admin backend actions are only enabled on the official Vercel store.';

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host) return true;

  return (
    host === 'ai.studio' ||
    host.endsWith('.ai.studio') ||
    host.includes('aistudio') ||
    host.endsWith('.run.app') ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '[::1]'
  );
}

function getAllowedCustomDomains(): Set<string> {
  const rawList = [
    String(import.meta.env.VITE_ALLOWED_STORE_DOMAINS || ''),
    typeof __ALLOWED_STORE_DOMAINS__ !== 'undefined' ? __ALLOWED_STORE_DOMAINS__ : '',
  ]
    .filter(Boolean)
    .join(',');

  const set = new Set<string>();
  for (const item of rawList.split(',')) {
    const cleaned = item
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .split('/')[0]
      ?.split(':')[0];
    if (cleaned && !isBlockedHostname(cleaned)) {
      set.add(cleaned);
    }
  }
  return set;
}

export function isOrderDeploymentAllowed(): boolean {
  if (typeof window === 'undefined') return false;

  const hostname = (window.location.hostname || '').trim().toLowerCase();
  if (isBlockedHostname(hostname)) {
    return false;
  }

  if (hostname.endsWith('.vercel.app')) {
    return true;
  }

  const allowedCustomDomains = getAllowedCustomDomains();
  if (allowedCustomDomains.has(hostname)) {
    return true;
  }

  const isVercelBuild =
    typeof __IS_VERCEL_BUILD__ !== 'undefined' && Boolean(__IS_VERCEL_BUILD__);
  if (isVercelBuild) {
    return true;
  }

  return false;
}
