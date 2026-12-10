import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { createDb } from '$lib/server/db';
import { D1InvoicesRepository } from '$lib/server/repositories/invoices.repository';
import { D1SettingsRepository } from '$lib/server/repositories/settings.repository';
import { getDashboardSummary } from '$lib/server/services/reports.service';

export const load: PageServerLoad = async ({ platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) throw error(500, 'Database unavailable');

  const db = createDb(d1);
  const [summary, recentInvoices, settings] = await Promise.all([
    getDashboardSummary(d1),
    new D1InvoicesRepository(db, d1).list({ limit: 5 }),
    new D1SettingsRepository(db, d1).getAll()
  ]);

  return {
    summary,
    recentInvoices: recentInvoices as Array<{
      id: number;
      number: string;
      customer_name: string;
      grand_total: number;
      payment_status: string;
      created_at: string;
    }>,
    firmName: settings.firm_name || 'SAIF ENTERPRISES'
  };
};
