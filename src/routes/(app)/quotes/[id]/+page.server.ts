import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { createDb } from '$lib/server/db';
import { D1QuotationsRepository } from '$lib/server/repositories/quotations.repository';
import { D1SettingsRepository } from '$lib/server/repositories/settings.repository';

export const load: PageServerLoad = async ({ params, platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) throw error(500, 'Database unavailable');

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) throw error(400, 'Invalid quotation ID');

  const db = createDb(d1);
  const repo = new D1QuotationsRepository(db, d1);
  const settingsRepo = new D1SettingsRepository(db, d1);

  const [detail, settings] = await Promise.all([repo.getById(id), settingsRepo.getAll()]);
  if (!detail) throw error(404, 'Quotation not found');

  return {
    ...detail,
    firm: {
      firm_name: settings.firm_name || 'Ellora Steel Furniture',
      firm_gstin: settings.firm_gstin || '',
      firm_address: settings.firm_address || '',
      firm_phone: settings.firm_phone || '',
      firm_terms: settings.firm_terms || '',
      logo_key: settings.logo_key || '',
      signature_key: settings.signature_key || ''
    }
  };
};
