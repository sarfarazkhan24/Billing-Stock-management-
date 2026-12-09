import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createDb } from '$lib/server/db';
import { D1AuthRepository, SESSION_COOKIE_NAME } from '$lib/server/repositories/auth.repository';

export const POST: RequestHandler = async ({ locals, platform, cookies }) => {
  const d1 = platform?.env?.DB;
  if (d1 && locals.sessionId !== null) {
    const repo = new D1AuthRepository(createDb(d1));
    await repo.deleteSessionById(locals.sessionId);
  }

  cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
  return json({ ok: true });
};
