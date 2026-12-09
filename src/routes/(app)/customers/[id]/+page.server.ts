import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { createDb } from '$lib/server/db';
import { D1CustomersRepository } from '$lib/server/repositories/customers.repository';

export const load: PageServerLoad = async ({ params, platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) throw error(500, 'Database unavailable');

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) throw error(400, 'Invalid customer ID');

  const repo = new D1CustomersRepository(createDb(d1), d1);
  const detail = await repo.getDetail(id);
  if (!detail) throw error(404, 'Customer not found');

  return detail;
};
