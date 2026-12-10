import { json, redirect, type Handle } from '@sveltejs/kit';
import { createDb } from '$lib/server/db';
import { hashToken } from '$lib/server/auth/crypto';
import {
  D1AuthRepository,
  SESSION_COOKIE_NAME,
  SESSION_DURATION_DAYS,
  computeExpiryIso
} from '$lib/server/repositories/auth.repository';

const PUBLIC_PATHS = new Set(['/login', '/api/auth/login']);

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.has(pathname)) return true;
  if (
    pathname.startsWith('/doc/') ||
    pathname.startsWith('/icons/') ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/sw.js' ||
    pathname.startsWith('/workbox-')
  ) {
    return true;
  }
  return false;
}

export const handle: Handle = async ({ event, resolve }) => {
  event.locals.admin = null;
  event.locals.sessionId = null;

  const d1 = event.platform?.env?.DB;
  const pathname = event.url.pathname;

  if (d1) {
    const token = event.cookies.get(SESSION_COOKIE_NAME);
    if (token) {
      const repo = new D1AuthRepository(createDb(d1));
      const tokenHash = hashToken(token);
      const session = await repo.findSessionByTokenHash(tokenHash);

      if (session) {
        const now = Date.now();
        const expiresMs = Date.parse(session.expiresAt);
        if (Number.isFinite(expiresMs) && expiresMs > now) {
          event.locals.admin = { id: session.adminId, username: session.username };
          event.locals.sessionId = session.sessionId;

          // Sliding renewal: refresh if more than 1 day has elapsed since last extension
          const thresholdMs = (SESSION_DURATION_DAYS - 1) * 24 * 60 * 60 * 1000;
          if (expiresMs - now < thresholdMs) {
            const nextExpiry = computeExpiryIso();
            await repo.extendSession(session.sessionId, nextExpiry);
            event.cookies.set(SESSION_COOKIE_NAME, token, {
              path: '/',
              httpOnly: true,
              sameSite: 'lax',
              secure: event.url.protocol === 'https:',
              maxAge: SESSION_DURATION_DAYS * 24 * 60 * 60
            });
          }
        } else {
          await repo.deleteSessionById(session.sessionId);
          event.cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
        }
      } else {
        event.cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
      }
    }
  }

  if (pathname === '/login' && event.locals.admin) {
    throw redirect(303, '/');
  }

  if (!isPublicPath(pathname) && !event.locals.admin) {
    if (pathname.startsWith('/api/')) {
      return json({ error: 'Unauthorized' }, { status: 401 });
    }
    throw redirect(303, '/login');
  }

  return resolve(event);
};
