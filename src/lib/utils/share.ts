export function normalizeIndianPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.startsWith('0') && digits.length === 11) return `91${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const normalized = normalizeIndianPhone(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function downloadPdfBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function sharePdfOrWhatsApp(params: {
  blob: Blob;
  filename: string;
  title: string;
  phone: string;
  summaryText: string;
}): Promise<'web-share' | 'whatsapp-fallback'> {
  const file = new File([params.blob], params.filename, { type: 'application/pdf' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    await navigator.share({
      title: params.title,
      text: params.summaryText,
      files: [file]
    });
    return 'web-share';
  }

  const waUrl = buildWhatsAppUrl(params.phone, params.summaryText);
  window.open(waUrl, '_blank', 'noopener,noreferrer');
  return 'whatsapp-fallback';
}
