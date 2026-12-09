import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { createDb } from '$lib/server/db';
import { D1InvoicesRepository } from '$lib/server/repositories/invoices.repository';
import { D1SettingsRepository } from '$lib/server/repositories/settings.repository';
import type { PdfFirmSettings } from '$lib/pdf/types';

export interface HistoryDocRow {
  kind: 'invoice' | 'quotation';
  id: number;
  number: string;
  customer_name: string;
  customer_phone: string;
  grand_total: number;
  status: string;
  created_at: string;
}

export const load: PageServerLoad = async ({ platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) throw error(500, 'Database unavailable');

  const db = createDb(d1);
  const invRepo = new D1InvoicesRepository(db, d1);
  const settingsRepo = new D1SettingsRepository(db, d1);

  const [invoicesRes, quotesRes, settings] = await Promise.all([
    invRepo.list({ limit: 100 }),
    d1
      .prepare(
        `SELECT q.id, q.number, q.grand_total, q.status, q.created_at,
                c.name AS customer_name, c.phone AS customer_phone
         FROM quotations q
         INNER JOIN customers c ON c.id = q.customer_id
         ORDER BY q.created_at DESC, q.id DESC
         LIMIT 100`
      )
      .all<{
        id: number;
        number: string;
        grand_total: number;
        status: string;
        created_at: string;
        customer_name: string;
        customer_phone: string;
      }>(),
    settingsRepo.getAll()
  ]);

  const invDocs: HistoryDocRow[] = (invoicesRes as Array<Record<string, unknown>>).map((r) => ({
    kind: 'invoice',
    id: Number(r.id),
    number: String(r.number),
    customer_name: String(r.customer_name),
    customer_phone: String(r.customer_phone),
    grand_total: Number(r.grand_total),
    status: String(r.payment_status),
    created_at: String(r.created_at)
  }));

  const qtDocs: HistoryDocRow[] = (quotesRes.results ?? []).map((r) => ({
    kind: 'quotation',
    id: r.id,
    number: r.number,
    customer_name: r.customer_name,
    customer_phone: r.customer_phone,
    grand_total: r.grand_total,
    status: r.status,
    created_at: r.created_at
  }));

  const documents = [...invDocs, ...qtDocs].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );

  const firm: PdfFirmSettings = {
    firm_name: settings.firm_name || 'Ellora Steel Furniture',
    firm_gstin: settings.firm_gstin || '',
    firm_address: settings.firm_address || '',
    firm_phone: settings.firm_phone || '',
    firm_terms: settings.firm_terms || '',
    logo_key: settings.logo_key || '',
    signature_key: settings.signature_key || ''
  };

  return { documents, firm };
};
