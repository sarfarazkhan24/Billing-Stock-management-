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

/**
 * Opens WhatsApp directly to the customer's chat with pre-filled summary text.
 * Returns false if no valid phone digits are available.
 */
export function openWhatsAppChat(phone: string, text: string): boolean {
  const normalized = normalizeIndianPhone(phone);
  if (!normalized) return false;
  window.open(`https://wa.me/${normalized}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  return true;
}

export async function fetchPublicDocLink(
  kind: 'invoice' | 'quotation',
  id: number
): Promise<string | null> {
  try {
    const res = await fetch('/api/share-link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, id })
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { url?: string };
    return data.url ?? null;
  } catch {
    return null;
  }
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
