import { generateDocumentPdf } from './index';
import type { PdfDocumentInput, PdfFirmSettings } from './types';
import { formatINR } from '$lib/utils/money';

export async function generateInvoicePdfFromApi(
  invoiceId: number,
  firm: PdfFirmSettings
): Promise<{ blob: Blob; filename: string; phone: string; summaryText: string }> {
  const res = await fetch(`/api/invoices/${invoiceId}`);
  if (!res.ok) throw new Error('Failed to load invoice');

  const data = (await res.json()) as {
    invoice: {
      number: string;
      created_at: string;
      gst_enabled: boolean;
      gst_rate_bp: number;
      subtotal: number;
      discount_total: number;
      cgst: number;
      sgst: number;
      grand_total: number;
      amount_paid: number;
      payment_status: string;
    };
    customer: {
      name: string;
      phone: string;
      firm_name: string | null;
      address: string | null;
    };
    items: {
      description: string;
      spec_text: string;
      qty: number;
      unit_price: number;
      discount: number;
      line_total: number;
    }[];
    payments: { mode: string }[];
  };

  const doc: PdfDocumentInput = {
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

  const blob = await generateDocumentPdf(doc, firm);
  const safeNum = data.invoice.number.replace(/\//g, '-');
  const summaryText = `Hello ${data.customer.name}, please find your invoice ${data.invoice.number} from ${firm.firm_name} for ${formatINR(data.invoice.grand_total)}. Status: ${data.invoice.payment_status.toUpperCase()}.`;

  return {
    blob,
    filename: `${safeNum}.pdf`,
    phone: data.customer.phone,
    summaryText
  };
}
