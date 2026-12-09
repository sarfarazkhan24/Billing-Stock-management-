import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getSalesReport } from '$lib/server/services/reports.service';

export const load: PageServerLoad = async ({ platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) throw error(500, 'Database unavailable');

  const now = new Date();
  const from = `${now.toISOString().slice(0, 7)}-01`;
  const to = now.toISOString().slice(0, 10);

  const report = await getSalesReport(d1, {
    from,
    to,
    paymentFilter: 'all',
    gstFilter: 'all'
  });

  return { report, from, to };
};
