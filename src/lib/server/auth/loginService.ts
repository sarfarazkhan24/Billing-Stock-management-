import { json, type Cookies } from '@sveltejs/kit';
import { z } from 'zod';
import { createDb } from '$lib/server/db';
import { generateSessionToken, hashToken, verifyPassword } from './crypto';
import { checkLoginRateLimit, clearFailedLogins, recordFailedLogin } from './rateLimit';
import {
  D1AuthRepository,
  SESSION_COOKIE_NAME,
  SESSION_DURATION_DAYS,
  computeExpiryIso
} from '$lib/server/repositories/auth.repository';

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required').max(64),
  password: z.string().min(1, 'Password is required').max(256)
});

export interface LoginResult {
  ok: boolean;
  status: number;
  error?: string;
  username?: string;
}

export async function performLogin(params: {
  d1: D1Database;
  username: string;
  password: string;
  clientIp: string;
  cookies: Cookies;
  isHttps: boolean;
}): Promise<LoginResult> {
  const { d1, username, password, clientIp, cookies, isHttps } = params;
  const rateKey = `${clientIp}:${username.toLowerCase()}`;
  const limit = checkLoginRateLimit(rateKey);
  if (!limit.allowed) {
    return {
      ok: false,
      status: 429,
      error: `Too many login attempts. Try again in ${limit.retryAfterSec}s.`
    };
  }

  const repo = new D1AuthRepository(createDb(d1));
  const adminRow = await repo.findAdminByUsername(username);

  if (!adminRow || !(await verifyPassword(password, adminRow.password_hash))) {
    recordFailedLogin(rateKey);
    return { ok: false, status: 401, error: 'Invalid username or password' };
  }

  clearFailedLogins(rateKey);
  await repo.deleteExpiredSessions(new Date().toISOString());

  const token = generateSessionToken();
  const tokenHash = hashToken(token);
  const expiresAt = computeExpiryIso();

  await repo.createSession(adminRow.id, tokenHash, expiresAt);

  cookies.set(SESSION_COOKIE_NAME, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    maxAge: SESSION_DURATION_DAYS * 24 * 60 * 60
  });

  return { ok: true, status: 200, username: adminRow.username };
}
