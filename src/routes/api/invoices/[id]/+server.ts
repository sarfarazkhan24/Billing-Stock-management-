import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createDb } from '$lib/server/db';
import { D1InvoicesRepository } from '$lib/server/repositories/invoices.repository';

export const GET: RequestHandler = async ({ params, platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return json({ error: 'Invalid invoice ID' }, { status: 400 });
  }

  const repo = new D1InvoicesRepository(createDb(d1), d1);
  const detail = await repo.getById(id);
  if (!detail) return json({ error: 'Invoice not found' }, { status: 404 });

  return json(detail);
};
