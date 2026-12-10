import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createShareToken, getShareSecret } from '$lib/server/auth/shareToken';

export const POST: RequestHandler = async ({ request, platform, url }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  let body: { kind?: string; id?: number };
  try {
    body = (await request.json()) as { kind?: string; id?: number };
  } catch {
    return json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const kind = body.kind;
  const id = Number(body.id);
  if ((kind !== 'invoice' && kind !== 'quotation') || !Number.isInteger(id) || id <= 0) {
    return json({ error: 'Invalid document reference' }, { status: 400 });
  }

  const secret = await getShareSecret(d1);
  const token = createShareToken(secret, kind, id);
  return json({ url: `${url.origin}/doc/${token}` });
};
