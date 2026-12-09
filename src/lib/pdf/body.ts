import { rgb } from 'pdf-lib';
import { formatINR } from '$lib/utils/money';
import { amountInWordsINR } from './amountInWords';
import type { PdfDocumentInput, PdfRenderContext } from './types';

function wrapText(text: string, maxChars: number): string[] {
  if (!text) return [];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if ((current + ' ' + w).trim().length > maxChars) {
      if (current) lines.push(current);
      current = w;
    } else {
      current = (current + ' ' + w).trim();
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function drawBody(
  ctx: PdfRenderContext,
  doc: PdfDocumentInput,
  startY: number
): number {
  const { page, regularFont, boldFont, width, margin } = ctx;
  let y = startY;

  // Meta & Customer block
  const dateStr = new Date(doc.dateIso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  // Left: Bill To
  page.drawText('BILL TO:', {
    x: margin,
    y,
    size: 8.5,
    font: boldFont,
    color: rgb(0.4, 0.45, 0.55)
  });
  let custY = y - 13;
  page.drawText(doc.customer.name, {
    x: margin,
    y: custY,
    size: 11,
    font: boldFont,
    color: rgb(0.06, 0.09, 0.16)
  });
  custY -= 13;
  if (doc.customer.firm_name) {
    page.drawText(doc.customer.firm_name, {
      x: margin,
      y: custY,
      size: 9,
      font: regularFont,
      color: rgb(0.2, 0.25, 0.33)
    });
    custY -= 12;
  }
  page.drawText(`Ph: ${doc.customer.phone}`, {
    x: margin,
    y: custY,
    size: 9,
    font: regularFont,
    color: rgb(0.2, 0.25, 0.33)
  });
  custY -= 12;
  if (doc.customer.address) {
    for (const line of wrapText(doc.customer.address, 42)) {
      page.drawText(line, {
        x: margin,
        y: custY,
        size: 8.5,
        font: regularFont,
        color: rgb(0.35, 0.4, 0.48)
      });
      custY -= 11;
    }
  }

  // Right: Doc meta
  const metaX = width - margin - 175;
  let metaY = y;
  const metaRows: [string, string][] = [
    [doc.kind === 'quotation' ? 'Quote No:' : 'Invoice No:', doc.number],
    ['Date:', dateStr]
  ];
  if (doc.validUntil) {
    metaRows.push(['Valid Until:', new Date(doc.validUntil).toLocaleDateString('en-IN')]);
  }
  if (doc.kind === 'invoice' && doc.payment_status) {
    metaRows.push(['Status:', doc.payment_status.toUpperCase()]);
  }
  if (doc.kind === 'invoice' && doc.payment_mode) {
    metaRows.push(['Mode:', doc.payment_mode.toUpperCase()]);
  }

  for (const [label, val] of metaRows) {
    page.drawText(label, {
      x: metaX,
      y: metaY,
      size: 9,
      font: regularFont,
      color: rgb(0.4, 0.45, 0.55)
    });
    page.drawText(val, {
      x: metaX + 68,
      y: metaY,
      size: 9,
      font: boldFont,
      color: rgb(0.06, 0.09, 0.16)
    });
    metaY -= 14;
  }

  y = Math.min(custY, metaY) - 14;

  // Table header
  const tableWidth = width - margin * 2;
  page.drawRectangle({
    x: margin,
    y: y - 16,
    width: tableWidth,
    height: 20,
    color: rgb(0.06, 0.09, 0.16)
  });

  const colItem = margin + 6;
  const colQty = margin + 275;
  const colRate = margin + 325;
  const colDisc = margin + 395;
  const colTotal = width - margin - 6;

  page.drawText('#  Item & Specifications', {
    x: colItem,
    y: y - 10,
    size: 8.5,
    font: boldFont,
    color: rgb(1, 1, 1)
  });
  page.drawText('Qty', { x: colQty, y: y - 10, size: 8.5, font: boldFont, color: rgb(1, 1, 1) });
  page.drawText('Rate', { x: colRate, y: y - 10, size: 8.5, font: boldFont, color: rgb(1, 1, 1) });
  page.drawText('Disc', { x: colDisc, y: y - 10, size: 8.5, font: boldFont, color: rgb(1, 1, 1) });
  const amtHeader = 'Amount';
  page.drawText(amtHeader, {
    x: colTotal - boldFont.widthOfTextAtSize(amtHeader, 8.5),
    y: y - 10,
    size: 8.5,
    font: boldFont,
    color: rgb(1, 1, 1)
  });

  y -= 28;

  // Table rows
  doc.items.forEach((item, idx) => {
    const descLines = wrapText(`${idx + 1}. ${item.description}`, 42);
    const specLines = item.spec_text ? wrapText(item.spec_text, 46) : [];
    const rowHeight = Math.max(22, descLines.length * 12 + specLines.length * 10 + 8);

    let lineY = y;
    for (const dl of descLines) {
      page.drawText(dl, {
        x: colItem,
        y: lineY,
        size: 9,
        font: boldFont,
        color: rgb(0.06, 0.09, 0.16)
      });
      lineY -= 12;
    }
    for (const sl of specLines) {
      page.drawText(sl, {
        x: colItem + 10,
        y: lineY,
        size: 7.5,
        font: regularFont,
        color: rgb(0.4, 0.45, 0.55)
      });
      lineY -= 10;
    }

    page.drawText(String(item.qty), { x: colQty, y, size: 9, font: regularFont });
    page.drawText(formatINR(item.unit_price), { x: colRate, y, size: 9, font: regularFont });
    page.drawText(item.discount > 0 ? formatINR(item.discount) : '-', {
      x: colDisc,
      y,
      size: 9,
      font: regularFont
    });

    const totalText = formatINR(item.line_total);
    page.drawText(totalText, {
      x: colTotal - boldFont.widthOfTextAtSize(totalText, 9),
      y,
      size: 9,
      font: boldFont
    });

    y -= rowHeight;
    page.drawLine({
      start: { x: margin, y: y + 6 },
      end: { x: width - margin, y: y + 6 },
      thickness: 0.5,
      color: rgb(0.9, 0.92, 0.95)
    });
  });

  y -= 10;

  // Totals block (right-aligned)
  const labelX = width - margin - 180;
  const valRightX = width - margin - 6;

  const drawTotalRow = (label: string, value: string, bold = false) => {
    const f = bold ? boldFont : regularFont;
    const sz = bold ? 11 : 9.5;
    page.drawText(label, { x: labelX, y, size: sz, font: f, color: rgb(0.15, 0.2, 0.3) });
    page.drawText(value, {
      x: valRightX - f.widthOfTextAtSize(value, sz),
      y,
      size: sz,
      font: f,
      color: rgb(0.06, 0.09, 0.16)
    });
    y -= bold ? 18 : 14;
  };

  drawTotalRow('Subtotal', formatINR(doc.subtotal));
  if (doc.discount_total > 0) {
    drawTotalRow('Discount', `-${formatINR(doc.discount_total)}`);
  }
  if (doc.gst_enabled) {
    const halfPct = (doc.gst_rate_bp / 200).toFixed(1);
    drawTotalRow(`CGST (${halfPct}%)`, formatINR(doc.cgst));
    drawTotalRow(`SGST (${halfPct}%)`, formatINR(doc.sgst));
  }
  drawTotalRow('Grand Total', formatINR(doc.grand_total), true);

  if (doc.kind === 'invoice' && doc.amount_paid !== undefined) {
    drawTotalRow('Amount Paid', formatINR(doc.amount_paid));
    const bal = Math.max(0, doc.grand_total - doc.amount_paid);
    if (bal > 0) {
      drawTotalRow('Balance Due', formatINR(bal), true);
    }
  }

  // Amount in words
  y -= 6;
  page.drawText('Amount in Words:', {
    x: margin,
    y,
    size: 8.5,
    font: boldFont,
    color: rgb(0.4, 0.45, 0.55)
  });
  y -= 12;
  page.drawText(amountInWordsINR(doc.grand_total), {
    x: margin,
    y,
    size: 9.5,
    font: boldFont,
    color: rgb(0.06, 0.09, 0.16)
  });
  y -= 16;

  if (doc.notes) {
    page.drawText(`Notes: ${doc.notes}`, {
      x: margin,
      y,
      size: 8.5,
      font: regularFont,
      color: rgb(0.3, 0.35, 0.45)
    });
    y -= 14;
  }

  return y;
}
