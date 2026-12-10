import { error } from '@sveltejs/kit';
import { inArray } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { createDb } from '$lib/server/db';
import { media } from '$lib/server/db/schema';
import { getShareSecret, verifyShareToken } from '$lib/server/auth/shareToken';
import { D1InvoicesRepository } from '$lib/server/repositories/invoices.repository';
import { D1QuotationsRepository } from '$lib/server/repositories/quotations.repository';
import { D1SettingsRepository } from '$lib/server/repositories/settings.repository';
import type { PdfDocumentInput, PdfFirmSettings } from '$lib/pdf/types';

export const load: PageServerLoad = async ({ params, platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) throw error(500, 'Database unavailable');

  const secret = await getShareSecret(d1);
  const verified = verifyShareToken(secret, params.token);
  if (!verified) throw error(404, 'Document link is invalid');

  const db = createDb(d1);
  const settings = await new D1SettingsRepository(db, d1).getAll();

  const mediaKeys = [settings.logo_key, settings.signature_key].filter((k): k is string =>
    Boolean(k)
  );
  const mediaMap = new Map<string, string>();
  if (mediaKeys.length > 0) {
    const rows = await db.select().from(media).where(inArray(media.key, mediaKeys));
    for (const row of rows) {
      mediaMap.set(row.key, `data:${row.content_type || 'image/webp'};base64,${row.data_base64}`);
    }
  }

  const firm: PdfFirmSettings = {
    firm_name: settings.firm_name || 'SAIF ENTERPRISES',
    firm_gstin: settings.firm_gstin || '',
    firm_address: settings.firm_address || '',
    firm_phone: settings.firm_phone || '',
    firm_terms: settings.firm_terms || '',
    logo_key: mediaMap.get(settings.logo_key ?? '') ?? '',
    signature_key: mediaMap.get(settings.signature_key ?? '') ?? ''
  };

  let doc: PdfDocumentInput;

  if (verified.kind === 'invoice') {
    const data = await new D1InvoicesRepository(db, d1).getById(verified.id);
    if (!data || !data.customer) throw error(404, 'Invoice not found');

    doc = {
      kind: 'invoice',
      number: data.invoice.number,
      dateIso: data.invoice.created_at,
      customer: data.customer,
      items: data.items,
      gst_enabled: Boolean(data.invoice.gst_enabled),
      gst_rate_bp: data.invoice.gst_rate_bp,
      subtotal: data.invoice.subtotal,
      discount_total: data.invoice.discount_total,
      cgst: data.invoice.cgst,
      sgst: data.invoice.sgst,
      tax_total: data.invoice.cgst + data.invoice.sgst,
      grand_total: data.invoice.grand_total,
      amount_paid: data.invoice.amount_paid,
      payment_status: data.invoice.payment_status,
      payment_mode: data.payments[0]?.mode ?? 'cash'
    };
  } else {
    const data = await new D1QuotationsRepository(db, d1).getById(verified.id);
    if (!data || !data.customer) throw error(404, 'Quotation not found');

    const cgst = Math.floor(data.quotation.tax_total / 2);
    const sgst = data.quotation.tax_total - cgst;

    doc = {
      kind: 'quotation',
      number: data.quotation.number,
      dateIso: data.quotation.created_at,
      validUntil: data.quotation.valid_until,
      status: data.quotation.status,
      customer: data.customer,
      items: data.items,
      gst_enabled: Boolean(data.quotation.gst_enabled),
      gst_rate_bp: data.quotation.gst_rate_bp,
      subtotal: data.quotation.subtotal,
      discount_total: data.quotation.discount_total,
      cgst,
      sgst,
      tax_total: data.quotation.tax_total,
      grand_total: data.quotation.grand_total,
      notes: data.quotation.notes
    };
  }

  return {
    doc,
    firm,
    filename: `${doc.number.replace(/\//g, '-')}.pdf`
  };
};
