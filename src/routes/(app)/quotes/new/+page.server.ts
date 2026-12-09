import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { createDb } from '$lib/server/db';
import { D1ProductsRepository } from '$lib/server/repositories/products.repository';
import { D1SettingsRepository } from '$lib/server/repositories/settings.repository';

export const load: PageServerLoad = async ({ platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) throw error(500, 'Database unavailable');

  const db = createDb(d1);
  const prodRepo = new D1ProductsRepository(db);
  const settingsRepo = new D1SettingsRepository(db, d1);

  const [products, settings] = await Promise.all([
    prodRepo.listProducts({ includeArchived: false }),
    settingsRepo.getAll()
  ]);

  const defaultGstRateBp = Number.parseInt(settings.default_gst_rate_bp || '1800', 10) || 1800;

  return { products, defaultGstRateBp };
};
