import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createDb } from '$lib/server/db';
import { D1CustomersRepository } from '$lib/server/repositories/customers.repository';

export const GET: RequestHandler = async ({ platform, url }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  const q = url.searchParams.get('q') ?? '';
  const mode = url.searchParams.get('mode');
  const repo = new D1CustomersRepository(createDb(d1), d1);

  if (mode === 'stats') {
    const customers = await repo.listWithStats(q);
    return json({ customers });
  }

  const customers = await repo.search(q, 10);
  return json({ customers });
};
