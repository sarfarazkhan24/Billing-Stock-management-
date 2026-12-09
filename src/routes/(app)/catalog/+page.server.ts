import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { createDb } from '$lib/server/db';
import { D1ProductsRepository } from '$lib/server/repositories/products.repository';

export const load: PageServerLoad = async ({ platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) throw error(500, 'Database unavailable');

  const repo = new D1ProductsRepository(createDb(d1));
  const [categories, products] = await Promise.all([
    repo.listCategories(),
    repo.listProducts({ includeArchived: false })
  ]);

  return { categories, products };
};
