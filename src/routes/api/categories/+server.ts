import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createDb } from '$lib/server/db';
import { D1ProductsRepository } from '$lib/server/repositories/products.repository';

export const GET: RequestHandler = async ({ platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  const repo = new D1ProductsRepository(createDb(d1));
  const categories = await repo.listCategories();
  return json({ categories });
};
