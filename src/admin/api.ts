import type { Session } from '@supabase/supabase-js';
import {
  BLOCKED_ADMIN_DEPLOYMENT_MESSAGE,
  isOrderDeploymentAllowed,
} from '../lib/deploymentGuard';
import { supabaseClient } from '../lib/supabaseClient';

export const AUTHORIZED_ADMIN_EMAIL = 'abdunofficial360@gmail.com';

const ADMIN_PASSCODE_SHA256 =
  'db35f162385db7fa41d012905e1a1146e133335b896db9c6b83df0c681507e48';
const PASSCODE_SESSION_KEY = 'easefinds_admin_passcode_verified_v1';

function sha256Hex(ascii: string): string {
  function rightRotate(value: number, amount: number): number {
    return (value >>> amount) | (value << (32 - amount));
  }
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';
  const words: number[] = [];
  const asciiBitLength = ascii.length * 8;
  const hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;
  const isComposite: Record<number, number> = {};

  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) {
        isComposite[i] = candidate;
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  let paddedAscii = ascii + '\x80';
  while ((paddedAscii.length % 64) - 56) {
    paddedAscii += '\x00';
  }
  for (let i = 0; i < paddedAscii.length; i++) {
    const j = paddedAscii.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash[7] = hash[6];
      hash[6] = hash[5];
      hash[5] = hash[4];
      hash[4] = (hash[3] + temp1) | 0;
      hash[3] = hash[2];
      hash[2] = hash[1];
      hash[1] = hash[0];
      hash[0] = (temp1 + temp2) | 0;
    }
    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function buildSessionSignature(session: Session): string {
  const email = (session.user?.email || '').trim().toLowerCase();
  const userId = session.user?.id || '';
  const signInStamp = session.user?.last_sign_in_at || '';
  return sha256Hex(`${userId}:${email}:${signInStamp}:${ADMIN_PASSCODE_SHA256}`);
}

export function verifyAdminPasscode(input: string): boolean {
  const cleaned = input.trim();
  if (!cleaned) return false;
  const digest = sha256Hex(cleaned);
  return constantTimeEqual(digest, ADMIN_PASSCODE_SHA256);
}

export function isAdminPasscodeVerified(session: Session | null): boolean {
  if (!session || typeof window === 'undefined') return false;
  const email = (session.user?.email || '').trim().toLowerCase();
  if (email !== AUTHORIZED_ADMIN_EMAIL) return false;

  try {
    const stored = window.sessionStorage.getItem(PASSCODE_SESSION_KEY);
    if (!stored) return false;
    return constantTimeEqual(stored, buildSessionSignature(session));
  } catch {
    return false;
  }
}

export function markAdminPasscodeVerified(session: Session): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      PASSCODE_SESSION_KEY,
      buildSessionSignature(session)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAdminPasscodeVerification(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(PASSCODE_SESSION_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export class AdminApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function adminFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  if (!isOrderDeploymentAllowed()) {
    throw new AdminApiError(BLOCKED_ADMIN_DEPLOYMENT_MESSAGE, 403);
  }

  if (!supabaseClient) {
    throw new AdminApiError('Supabase browser client is not configured.', 503);
  }

  const { data } = await supabaseClient.auth.getSession();
  const session = data.session;
  const token = session?.access_token;

  if (!token || !session) {
    throw new AdminApiError('Admin authentication required.', 401);
  }

  const sessionEmail = (session.user?.email || '').trim().toLowerCase();
  if (sessionEmail !== AUTHORIZED_ADMIN_EMAIL) {
    throw new AdminApiError('Access denied. Unauthorized admin email.', 403);
  }

  if (!isAdminPasscodeVerified(session)) {
    throw new AdminApiError('Admin Passcode verification required.', 401);
  }

  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new AdminApiError(
      `Unexpected server response (${response.status}).`,
      response.status
    );
  }

  const payload = (await response.json().catch(() => ({}))) as T & {
    error?: string;
  };

  if (!response.ok) {
    throw new AdminApiError(
      payload.error || `Request failed (${response.status})`,
      response.status
    );
  }

  return payload;
}
