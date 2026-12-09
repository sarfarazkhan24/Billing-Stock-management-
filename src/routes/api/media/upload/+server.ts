import { json } from '@sveltejs/kit';
import { randomUUID } from 'node:crypto';
import { createDb } from '$lib/server/db';
import { media } from '$lib/server/db/schema';
import type { RequestHandler } from './$types';

const ALLOWED_TYPES = new Set(['image/webp', 'image/jpeg', 'image/png']);
const MAX_FULL_BYTES = 2 * 1024 * 1024;
const MAX_THUMB_BYTES = 512 * 1024;

export const POST: RequestHandler = async ({ request, platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return json({ error: 'Expected multipart form data' }, { status: 400 });
  }

  const fullFile = formData.get('full');
  const thumbFile = formData.get('thumb');

  if (!(fullFile instanceof File) || !(thumbFile instanceof File)) {
    return json({ error: 'Both full and thumb image files are required' }, { status: 400 });
  }

  if (!ALLOWED_TYPES.has(fullFile.type) || !ALLOWED_TYPES.has(thumbFile.type)) {
    return json({ error: 'Unsupported image type' }, { status: 400 });
  }

  if (fullFile.size > MAX_FULL_BYTES || thumbFile.size > MAX_THUMB_BYTES) {
    return json({ error: 'Image exceeds maximum allowed size' }, { status: 400 });
  }

  const id = randomUUID();
  const image_key = `products/${id}-full.webp`;
  const thumb_key = `products/${id}-thumb.webp`;

  const [fullBuf, thumbBuf] = await Promise.all([
    fullFile.arrayBuffer(),
    thumbFile.arrayBuffer()
  ]);

  const db = createDb(d1);
  await db.insert(media).values([
    {
      key: image_key,
      content_type: fullFile.type,
      data_base64: Buffer.from(fullBuf).toString('base64')
    },
    {
      key: thumb_key,
      content_type: thumbFile.type,
      data_base64: Buffer.from(thumbBuf).toString('base64')
    }
  ]);

  return json({ image_key, thumb_key }, { status: 201 });
};
