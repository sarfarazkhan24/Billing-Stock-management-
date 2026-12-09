import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getSalesReport } from '$lib/server/services/reports.service';

export const GET: RequestHandler = async ({ platform, url }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  const report = await getSalesReport(d1, {
    from: url.searchParams.get('from') ?? undefined,
    to: url.searchParams.get('to') ?? undefined,
    paymentFilter: (url.searchParams.get('payment') as 'all' | 'cash' | 'online') ?? 'all',
    gstFilter: (url.searchParams.get('gst') as 'all' | 'gst' | 'non_gst') ?? 'all'
  });

  return json(report);
};
