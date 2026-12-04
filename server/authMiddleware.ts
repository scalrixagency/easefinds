import type { SupabaseClient } from '@supabase/supabase-js';
import type { NextFunction, Request, Response } from 'express';
import {
  createAuthenticatedUserClient,
  createUserScopedClient,
  getAuthorizedAdminEmail,
  getMissingServerSupabaseConfigMessage,
  getServerSupabaseClients,
} from './supabase.ts';

export interface AuthenticatedAdminRequest extends Request {
  adminEmail?: string;
  adminSupabase?: SupabaseClient;
  adminUserSupabase?: SupabaseClient;
}

export async function requireAuthorizedAdmin(
  req: AuthenticatedAdminRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authorizedEmail = getAuthorizedAdminEmail();
  const { admin, pub } = getServerSupabaseClients();
  const authVerifier = admin || pub;

  if (!authVerifier || !authorizedEmail) {
    res.status(503).json({
      error:
        getMissingServerSupabaseConfigMessage() ||
        'Missing ADMIN_AUTHORIZED_EMAIL configuration.',
    });
    return;
  }

  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }

  try {
    const { data, error } = await authVerifier.auth.getUser(token);
    if (error || !data.user || !data.user.email) {
      res.status(401).json({ error: 'Invalid or expired admin session.' });
      return;
    }

    const userEmail = data.user.email.trim().toLowerCase();
    if (userEmail !== authorizedEmail) {
      res.status(403).json({
        error: 'Access denied. This account is not authorized to access EaseFinds Admin.',
      });
      return;
    }

    const scopedClient = createUserScopedClient(token);
    if (!scopedClient) {
      res.status(503).json({ error: 'Database client could not be initialized.' });
      return;
    }

    req.adminEmail = userEmail;
    req.adminSupabase = scopedClient;
    req.adminUserSupabase = createAuthenticatedUserClient(token) || undefined;
    next();
  } catch {
    res.status(500).json({ error: 'Failed to verify admin authentication.' });
  }
}
