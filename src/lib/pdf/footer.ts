import { rgb, type PDFImage } from 'pdf-lib';
import type { PdfFirmSettings, PdfRenderContext } from './types';

export function drawFooter(
  ctx: PdfRenderContext,
  firm: PdfFirmSettings,
  signatureImage: PDFImage | null
): void {
  const { page, regularFont, boldFont, width, margin } = ctx;
  const footerBaseY = margin + 10;

  page.drawLine({
    start: { x: margin, y: footerBaseY + 72 },
    end: { x: width - margin, y: footerBaseY + 72 },
    thickness: 0.75,
    color: rgb(0.85, 0.88, 0.92)
  });

  // Left: Terms & Conditions
  page.drawText('Terms & Conditions:', {
    x: margin,
    y: footerBaseY + 56,
    size: 8.5,
    font: boldFont,
    color: rgb(0.3, 0.35, 0.45)
  });

  const termLines = (firm.firm_terms || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 4);

  let termY = footerBaseY + 44;
  for (const line of termLines) {
    page.drawText(line, {
      x: margin,
      y: termY,
      size: 7.5,
      font: regularFont,
      color: rgb(0.4, 0.45, 0.55)
    });
    termY -= 11;
  }

  // Right: Signature
  const sigX = width - margin - 130;
  if (signatureImage) {
    const dims = signatureImage.scaleToFit(100, 38);
    page.drawImage(signatureImage, {
      x: sigX + 15,
      y: footerBaseY + 20,
      width: dims.width,
      height: dims.height
    });
  }

  page.drawText(`For ${firm.firm_name || 'Ellora Steel Furniture'}`, {
    x: sigX,
    y: footerBaseY + 56,
    size: 8.5,
    font: boldFont,
    color: rgb(0.15, 0.2, 0.3)
  });
  page.drawText('Authorised Signatory', {
    x: sigX + 12,
    y: footerBaseY + 4,
    size: 8,
    font: regularFont,
    color: rgb(0.4, 0.45, 0.55)
  });
}
