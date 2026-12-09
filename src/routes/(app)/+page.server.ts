import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getDashboardSummary } from '$lib/server/services/reports.service';

export const load: PageServerLoad = async ({ platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) throw error(500, 'Database unavailable');

  const summary = await getDashboardSummary(d1);
  return { summary };
};
