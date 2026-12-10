import { PDFDocument, type PDFImage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { drawHeader } from './header';
import { drawBody } from './body';
import { drawFooter } from './footer';
import type { PdfDocumentInput, PdfFirmSettings } from './types';

let cachedRegularFont: ArrayBuffer | null = null;
let cachedBoldFont: ArrayBuffer | null = null;

async function loadFonts(): Promise<{ regular: ArrayBuffer; bold: ArrayBuffer }> {
  if (!cachedRegularFont) {
    const res = await fetch('/fonts/NotoSans-Regular.ttf');
    if (!res.ok) throw new Error('Failed to load PDF regular font');
    cachedRegularFont = await res.arrayBuffer();
  }
  if (!cachedBoldFont) {
    const res = await fetch('/fonts/NotoSans-Bold.ttf');
    if (!res.ok) throw new Error('Failed to load PDF bold font');
    cachedBoldFont = await res.arrayBuffer();
  }
  return { regular: cachedRegularFont, bold: cachedBoldFont };
}

async function fetchAndEmbedImage(
  pdfDoc: PDFDocument,
  key: string
): Promise<PDFImage | null> {
  if (!key) return null;
  try {
    const src = key.startsWith('data:') ? key : `/api/media/${key}`;
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();

    // Convert WebP or any browser-supported image into PNG bytes for pdf-lib
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0);
    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (!pngBlob) return null;
    return await pdfDoc.embedPng(await pngBlob.arrayBuffer());
  } catch {
    return null;
  }
}

export async function generateDocumentPdf(
  doc: PdfDocumentInput,
  firm: PdfFirmSettings
): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  const { regular, bold } = await loadFonts();
  const regularFont = await pdfDoc.embedFont(regular, { subset: true });
  const boldFont = await pdfDoc.embedFont(bold, { subset: true });

  const [logoImg, sigImg] = await Promise.all([
    fetchAndEmbedImage(pdfDoc, firm.logo_key),
    fetchAndEmbedImage(pdfDoc, firm.signature_key)
  ]);

  // A4 portrait
  const page = pdfDoc.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();
  const ctx = {
    pdfDoc,
    page,
    regularFont,
    boldFont,
    width,
    height,
    margin: 36
  };

  const bodyStartY = await drawHeader(ctx, firm, doc, logoImg);
  drawBody(ctx, doc, bodyStartY);
  drawFooter(ctx, firm, sigImg);

  const bytes = await pdfDoc.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}
