import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { loginSchema, performLogin } from '$lib/server/auth/loginService';

export const actions: Actions = {
  default: async ({ request, platform, cookies, getClientAddress, url }) => {
    const d1 = platform?.env?.DB;
    if (!d1) {
      return fail(500, { error: 'Database unavailable' });
    }

    const formData = await request.formData();
    const parsed = loginSchema.safeParse({
      username: formData.get('username'),
      password: formData.get('password')
    });

    if (!parsed.success) {
      return fail(400, {
        error: parsed.error.issues[0]?.message ?? 'Invalid credentials format'
      });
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
      return fail(result.status, { error: result.error });
    }

    throw redirect(303, '/');
  }
};
