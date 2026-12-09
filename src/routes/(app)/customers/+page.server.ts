import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { createDb } from '$lib/server/db';
import { D1CustomersRepository } from '$lib/server/repositories/customers.repository';

export const load: PageServerLoad = async ({ platform, url }) => {
  const d1 = platform?.env?.DB;
  if (!d1) throw error(500, 'Database unavailable');

  const q = url.searchParams.get('q') ?? '';
  const repo = new D1CustomersRepository(createDb(d1), d1);
  const customers = await repo.listWithStats(q);

  return { customers, query: q };
};
