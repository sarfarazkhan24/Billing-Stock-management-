import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { createDb } from '$lib/server/db';
import { D1QuotationsRepository } from '$lib/server/repositories/quotations.repository';

export const load: PageServerLoad = async ({ platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) throw error(500, 'Database unavailable');

  const repo = new D1QuotationsRepository(createDb(d1), d1);
  const quotations = await repo.list({ limit: 100 });

  return { quotations };
};
