import type { NextFunction, Request, Response } from 'express';

export const BLOCKED_DEPLOYMENT_MESSAGE =
  'Ordering is only enabled on the official Vercel store.';

export const BLOCKED_ADMIN_DEPLOYMENT_MESSAGE =
  'Admin backend actions are only enabled on the official Vercel store.';

function extractHostname(rawHostOrUrl: string | undefined): string {
  const raw = String(rawHostOrUrl || '').trim().toLowerCase();
  if (!raw) return '';

  const first = raw.split(',')[0]?.trim() || '';
  if (!first) return '';

  if (first.startsWith('http://') || first.startsWith('https://')) {
    try {
      return new URL(first).hostname.toLowerCase();
    } catch {
      return '';
    }
  }

  // Strip IPv6 brackets or port suffix (e.g., example.vercel.app:443)
  if (first.startsWith('[')) {
    const endBracket = first.indexOf(']');
    if (endBracket !== -1) {
      return first.slice(1, endBracket).toLowerCase();
    }
  }

  return first.split(':')[0]?.trim().toLowerCase() || '';
}

export function isBlockedPreviewOrAiStudioHostname(hostname: string): boolean {
  if (!hostname) return false;

  if (
    hostname === 'ai.studio' ||
    hostname.endsWith('.ai.studio') ||
    hostname.includes('aistudio') ||
    hostname.endsWith('.run.app') ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '0.0.0.0' ||
    hostname === '::1'
  ) {
    return true;
  }

  return false;
}

function getConfiguredCustomDomains(): Set<string> {
  const domains = new Set<string>();
  const rawList = [
    process.env.ALLOWED_STORE_DOMAINS,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
  ]
    .filter(Boolean)
    .join(',');

  for (const item of rawList.split(',')) {
    const host = extractHostname(item);
    if (host && !isBlockedPreviewOrAiStudioHostname(host)) {
      domains.add(host);
    }
  }

  return domains;
}

export function isVercelDeploymentRequest(req: Request): {
  allowed: boolean;
  reason?: string;
} {
  const forwardedHost = extractHostname(
    Array.isArray(req.headers['x-forwarded-host'])
      ? req.headers['x-forwarded-host'][0]
      : req.headers['x-forwarded-host']
  );
  const directHost = extractHostname(req.headers.host);
  const originHost = extractHostname(req.headers.origin);
  const refererHost = extractHostname(req.headers.referer);

  const inspectedHosts = [forwardedHost, directHost, originHost, refererHost].filter(
    Boolean
  );

  for (const host of inspectedHosts) {
    if (isBlockedPreviewOrAiStudioHostname(host)) {
      return {
        allowed: false,
        reason: `Blocked non-Vercel host (${host}).`,
      };
    }
  }

  const runningOnVercelEnv =
    process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
  const customDomains = getConfiguredCustomDomains();

  const activeHost = forwardedHost || directHost;
  const isVercelHost = activeHost.endsWith('.vercel.app');
  const isConfiguredDomain = Boolean(activeHost && customDomains.has(activeHost));

  if (runningOnVercelEnv || isConfiguredDomain) {
    return { allowed: true };
  }

  if (isVercelHost && originHost && !originHost.endsWith('.vercel.app') && !customDomains.has(originHost)) {
    return {
      allowed: false,
      reason: 'Request origin is not an authorized Vercel store domain.',
    };
  }

  return {
    allowed: false,
    reason: 'Server is not running on an authorized Vercel deployment.',
  };
}

export function requireVercelDeployment(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const check = isVercelDeploymentRequest(req);
  if (!check.allowed) {
    const isAdminRoute = req.originalUrl.startsWith('/api/admin');
    res.status(403).json({
      error: isAdminRoute
        ? BLOCKED_ADMIN_DEPLOYMENT_MESSAGE
        : BLOCKED_DEPLOYMENT_MESSAGE,
    });
    return;
  }
  next();
}
