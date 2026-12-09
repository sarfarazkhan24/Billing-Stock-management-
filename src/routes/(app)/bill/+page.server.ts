import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { createDb } from '$lib/server/db';
import { D1SettingsRepository } from '$lib/server/repositories/settings.repository';

export const load: PageServerLoad = async ({ platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) throw error(500, 'Database unavailable');

  const settingsRepo = new D1SettingsRepository(createDb(d1), d1);
  const allSettings = await settingsRepo.getAll();
  const defaultGstRateBp = Number.parseInt(allSettings.default_gst_rate_bp || '1800', 10) || 1800;

  return {
    defaultGstRateBp,
    firm: {
      firm_name: allSettings.firm_name || 'Ellora Steel Furniture',
      firm_gstin: allSettings.firm_gstin || '',
      firm_address: allSettings.firm_address || '',
      firm_phone: allSettings.firm_phone || '',
      firm_terms: allSettings.firm_terms || '',
      logo_key: allSettings.logo_key || '',
      signature_key: allSettings.signature_key || ''
    }
  };
};
