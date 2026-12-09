import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { loginSchema, performLogin } from '$lib/server/auth/loginService';

export const POST: RequestHandler = async ({ request, platform, cookies, getClientAddress, url }) => {
  const d1 = platform?.env?.DB;
  if (!d1) {
    return json({ error: 'Database unavailable' }, { status: 500 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid credentials format' },
      { status: 400 }
    );
  }

  const clientIp = (() => {
    try {
      return getClientAddress();
    } catch {
      return 'local';
    }
  })();

  const result = await performLogin({
    d1,
    username: parsed.data.username,
    password: parsed.data.password,
    clientIp,
    cookies,
    isHttps: url.protocol === 'https:'
  });

  if (!result.ok) {
    return json({ error: result.error }, { status: result.status });
  }

  return json({ ok: true, username: result.username });
};
