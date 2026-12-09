import type { PDFFont, PDFDocument, PDFPage } from 'pdf-lib';

export interface PdfFirmSettings {
  firm_name: string;
  firm_gstin: string;
  firm_address: string;
  firm_phone: string;
  firm_terms: string;
  logo_key: string;
  signature_key: string;
}

export interface PdfLineItem {
  description: string;
  spec_text: string;
  qty: number;
  unit_price: number; // paise
  discount: number; // paise
  line_total: number; // paise
}

export interface PdfDocumentInput {
  kind: 'invoice' | 'quotation';
  number: string;
  dateIso: string;
  validUntil?: string | null;
  status?: string;
  customer: {
    name: string;
    phone: string;
    firm_name?: string | null;
    address?: string | null;
  };
  items: PdfLineItem[];
  gst_enabled: boolean;
  gst_rate_bp: number;
  subtotal: number;
  discount_total: number;
  cgst: number;
  sgst: number;
  tax_total: number;
  grand_total: number;
  amount_paid?: number;
  payment_mode?: string;
  payment_status?: string;
  notes?: string | null;
}

export interface PdfRenderContext {
  pdfDoc: PDFDocument;
  page: PDFPage;
  regularFont: PDFFont;
  boldFont: PDFFont;
  width: number;
  height: number;
  margin: number;
}
