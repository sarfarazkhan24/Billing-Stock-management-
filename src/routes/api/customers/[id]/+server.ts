import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createDb } from '$lib/server/db';
import { D1CustomersRepository } from '$lib/server/repositories/customers.repository';

export const GET: RequestHandler = async ({ params, platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return json({ error: 'Invalid customer ID' }, { status: 400 });
  }

  const repo = new D1CustomersRepository(createDb(d1), d1);
  const detail = await repo.getDetail(id);
  if (!detail) return json({ error: 'Customer not found' }, { status: 404 });

  return json(detail);
};
