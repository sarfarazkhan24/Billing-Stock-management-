import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { createDb } from '$lib/server/db';
import { D1ProductsRepository } from '$lib/server/repositories/products.repository';
import { D1StockRepository } from '$lib/server/repositories/stock.repository';

export const load: PageServerLoad = async ({ params, platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) throw error(500, 'Database unavailable');

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) throw error(400, 'Invalid product ID');

  const db = createDb(d1);
  const productRepo = new D1ProductsRepository(db);
  const stockRepo = new D1StockRepository(db, d1);

  const [product, categories, movements] = await Promise.all([
    productRepo.getProductById(id),
    productRepo.listCategories(),
    stockRepo.getProductMovements(id, 30)
  ]);

  if (!product) throw error(404, 'Product not found');

  return { product, categories, movements };
};
