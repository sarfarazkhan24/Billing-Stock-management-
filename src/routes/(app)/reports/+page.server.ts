import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { createDb } from '$lib/server/db';
import { D1SettingsRepository } from '$lib/server/repositories/settings.repository';
import { getSalesReport } from '$lib/server/services/reports.service';

export const load: PageServerLoad = async ({ platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) throw error(500, 'Database unavailable');

  const now = new Date();
  const from = `${now.toISOString().slice(0, 7)}-01`;
  const to = now.toISOString().slice(0, 10);

  const [report, settings] = await Promise.all([
    getSalesReport(d1, {
      from,
      to,
      paymentFilter: 'all',
      gstFilter: 'all'
    }),
    new D1SettingsRepository(createDb(d1), d1).getAll()
  ]);

  return {
    report,
    from,
    to,
    firmName: settings.firm_name || 'SAIF ENTERPRISES'
  };
};
