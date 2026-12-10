import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { formatINR } from '$lib/utils/money';
import type { SalesReportRow } from '$lib/server/services/reports.service';

export interface SalesReportPdfInput {
  firmName: string;
  from: string;
  to: string;
  paymentFilter: string;
  gstFilter: string;
  totals: {
    count: number;
    totalSales: number;
    totalTax: number;
    totalPaid: number;
    outstanding: number;
  };
  rows: SalesReportRow[];
}

export async function generateSalesReportPdf(input: SalesReportPdfInput): Promise<Blob> {
  const [regRes, boldRes] = await Promise.all([
    fetch('/fonts/NotoSans-Regular.ttf'),
    fetch('/fonts/NotoSans-Bold.ttf')
  ]);
  if (!regRes.ok || !boldRes.ok) {
    throw new Error('Failed to load PDF fonts');
  }

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const regularFont = await pdfDoc.embedFont(await regRes.arrayBuffer(), { subset: true });
  const boldFont = await pdfDoc.embedFont(await boldRes.arrayBuffer(), { subset: true });

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 36;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  // Header
  page.drawText(input.firmName || 'SAIF ENTERPRISES', {
    x: margin,
    y: y - 16,
    size: 16,
    font: boldFont,
    color: rgb(0.06, 0.09, 0.16)
  });

  const title = 'SALES REPORT';
  const titleW = boldFont.widthOfTextAtSize(title, 14);
  page.drawText(title, {
    x: pageWidth - margin - titleW,
    y: y - 16,
    size: 14,
    font: boldFont,
    color: rgb(0.85, 0.47, 0.02)
  });

  y -= 32;
  page.drawText(
    `Period: ${input.from} to ${input.to}   |   Payment: ${input.paymentFilter.toUpperCase()}   |   GST: ${input.gstFilter.toUpperCase()}`,
    {
      x: margin,
      y,
      size: 9,
      font: regularFont,
      color: rgb(0.28, 0.33, 0.41)
    }
  );

  y -= 14;
  page.drawLine({
    start: { x: margin, y },
    end: { x: pageWidth - margin, y },
    thickness: 1,
    color: rgb(0.85, 0.88, 0.92)
  });

  // Summary Box
  y -= 20;
  const summaryItems = [
    `Bills: ${input.totals.count}`,
    `Total Sales: ${formatINR(input.totals.totalSales)}`,
    `GST: ${formatINR(input.totals.totalTax)}`,
    `Received: ${formatINR(input.totals.totalPaid)}`,
    `Due: ${formatINR(input.totals.outstanding)}`
  ];
  page.drawText(summaryItems.join('   •   '), {
    x: margin,
    y,
    size: 9,
    font: boldFont,
    color: rgb(0.06, 0.09, 0.16)
  });

  y -= 18;

  const drawTableHeader = () => {
    page.drawRectangle({
      x: margin,
      y: y - 18,
      width: pageWidth - margin * 2,
      height: 20,
      color: rgb(0.06, 0.09, 0.16)
    });
    const cols = [
      { label: 'Invoice', x: margin + 6 },
      { label: 'Date', x: margin + 96 },
      { label: 'Customer', x: margin + 158 },
      { label: 'Mode', x: margin + 305 },
      { label: 'GST', x: margin + 355 },
      { label: 'Total', x: margin + 412 },
      { label: 'Status', x: margin + 478 }
    ];
    for (const c of cols) {
      page.drawText(c.label, {
        x: c.x,
        y: y - 12,
        size: 8.5,
        font: boldFont,
        color: rgb(1, 1, 1)
      });
    }
    y -= 22;
  };

  drawTableHeader();

  for (let i = 0; i < input.rows.length; i++) {
    const r = input.rows[i]!;
    if (y < margin + 36) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
      drawTableHeader();
    }

    if (i % 2 === 1) {
      page.drawRectangle({
        x: margin,
        y: y - 16,
        width: pageWidth - margin * 2,
        height: 18,
        color: rgb(0.96, 0.97, 0.98)
      });
    }

    const dateStr = new Date(r.created_at).toLocaleDateString('en-IN');
    const cust = r.customer_name.length > 24 ? `${r.customer_name.slice(0, 22)}..` : r.customer_name;
    const tax = r.cgst + r.sgst;

    page.drawText(r.number, { x: margin + 6, y: y - 11, size: 8, font: boldFont, color: rgb(0.06, 0.09, 0.16) });
    page.drawText(dateStr, { x: margin + 96, y: y - 11, size: 8, font: regularFont, color: rgb(0.28, 0.33, 0.41) });
    page.drawText(cust, { x: margin + 158, y: y - 11, size: 8, font: regularFont, color: rgb(0.06, 0.09, 0.16) });
    page.drawText((r.primary_mode ?? 'cash').toUpperCase(), { x: margin + 305, y: y - 11, size: 8, font: regularFont, color: rgb(0.28, 0.33, 0.41) });
    page.drawText(tax > 0 ? formatINR(tax) : '-', { x: margin + 355, y: y - 11, size: 8, font: regularFont, color: rgb(0.28, 0.33, 0.41) });
    page.drawText(formatINR(r.grand_total), { x: margin + 412, y: y - 11, size: 8, font: boldFont, color: rgb(0.06, 0.09, 0.16) });
    page.drawText(r.payment_status.toUpperCase(), { x: margin + 478, y: y - 11, size: 7.5, font: boldFont, color: rgb(0.28, 0.33, 0.41) });

    y -= 18;
  }

  const bytes = await pdfDoc.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}
