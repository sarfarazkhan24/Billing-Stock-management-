import { rgb, type PDFImage } from 'pdf-lib';
import type { PdfDocumentInput, PdfFirmSettings, PdfRenderContext } from './types';

export async function drawHeader(
  ctx: PdfRenderContext,
  firm: PdfFirmSettings,
  doc: PdfDocumentInput,
  logoImage: PDFImage | null
): Promise<number> {
  const { page, regularFont, boldFont, width, height, margin } = ctx;
  let y = height - margin;

  const docTitle =
    doc.kind === 'quotation'
      ? 'QUOTATION'
      : doc.gst_enabled
        ? 'TAX INVOICE'
        : 'INVOICE / ESTIMATE';

  // Left: optional logo + firm details
  let textStartX = margin;
  if (logoImage) {
    const dims = logoImage.scaleToFit(56, 56);
    page.drawImage(logoImage, {
      x: margin,
      y: y - dims.height,
      width: dims.width,
      height: dims.height
    });
    textStartX = margin + dims.width + 12;
  }

  page.drawText(firm.firm_name || 'Ellora Steel Furniture', {
    x: textStartX,
    y: y - 16,
    size: 16,
    font: boldFont,
    color: rgb(0.06, 0.09, 0.16)
  });

  let leftY = y - 31;
  if (firm.firm_address) {
    page.drawText(firm.firm_address, {
      x: textStartX,
      y: leftY,
      size: 9,
      font: regularFont,
      color: rgb(0.28, 0.33, 0.41)
    });
    leftY -= 12;
  }
  const contactParts: string[] = [];
  if (firm.firm_phone) contactParts.push(`Ph: ${firm.firm_phone}`);
  if (firm.firm_gstin) contactParts.push(`GSTIN: ${firm.firm_gstin}`);
  if (contactParts.length > 0) {
    page.drawText(contactParts.join('  |  '), {
      x: textStartX,
      y: leftY,
      size: 9,
      font: regularFont,
      color: rgb(0.28, 0.33, 0.41)
    });
    leftY -= 12;
  }

  // Right: Document type badge
  const titleWidth = boldFont.widthOfTextAtSize(docTitle, 14);
  page.drawText(docTitle, {
    x: width - margin - titleWidth,
    y: y - 16,
    size: 14,
    font: boldFont,
    color: rgb(0.01, 0.52, 0.78)
  });

  const dividerY = Math.min(leftY, y - 62);
  page.drawLine({
    start: { x: margin, y: dividerY },
    end: { x: width - margin, y: dividerY },
    thickness: 1,
    color: rgb(0.85, 0.88, 0.92)
  });

  return dividerY - 16;
}
