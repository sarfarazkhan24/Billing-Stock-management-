import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { createDb } from '$lib/server/db';
import { D1QuotationsRepository } from '$lib/server/repositories/quotations.repository';

const patchSchema = z.object({
  status: z.enum(['draft', 'sent', 'approved'])
});

export const GET: RequestHandler = async ({ params, platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return json({ error: 'Invalid quotation ID' }, { status: 400 });
  }

  const repo = new D1QuotationsRepository(createDb(d1), d1);
  const detail = await repo.getById(id);
  if (!detail) return json({ error: 'Quotation not found' }, { status: 404 });

  return json(detail);
};

export const PATCH: RequestHandler = async ({ params, request, platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return json({ error: 'Invalid quotation ID' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return json({ error: 'Invalid status' }, { status: 400 });
  }

  const repo = new D1QuotationsRepository(createDb(d1), d1);
  try {
    const updated = await repo.updateStatus(id, parsed.data.status);
    return json(updated);
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'Update failed' },
      { status: 400 }
    );
  }
};
