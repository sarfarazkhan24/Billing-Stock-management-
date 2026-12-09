import { eq } from 'drizzle-orm';
import { createDb } from '$lib/server/db';
import { media } from '$lib/server/db/schema';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) {
    return new Response('Database unavailable', { status: 500 });
  }

  const key = params.key;
  if (!key || key.includes('..')) {
    return new Response('Bad key', { status: 400 });
  }

  const db = createDb(d1);
  const [row] = await db.select().from(media).where(eq(media.key, key)).limit(1);
  if (!row) {
    return new Response('Not found', { status: 404 });
  }

  const bytes = Buffer.from(row.data_base64, 'base64');

  return new Response(bytes, {
    headers: {
      'Content-Type': row.content_type || 'image/webp',
      'Cache-Control': 'private, max-age=2592000'
    }
  });
};
