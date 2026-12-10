<script lang="ts">
  import { goto, invalidateAll } from '$app/navigation';
  import { ArrowLeft, Download, Share2, MessageCircle, ArrowRightCircle, CheckCircle2 } from 'lucide-svelte';
  import { formatINR } from '$lib/utils/money';
  import { generateDocumentPdf } from '$lib/pdf';
  import {
    downloadPdfBlob,
    fetchPublicDocLink,
    openWhatsAppChat,
    sharePdfOrWhatsApp
  } from '$lib/utils/share';
  import { cart } from '$lib/stores/cart.svelte';
  import { toast } from '$lib/stores/toast.svelte';

  let { data } = $props();
  let busy = $state(false);

  async function buildPdf() {
    const q = data.quotation;
    const cgst = Math.floor(q.tax_total / 2);
    const sgst = q.tax_total - cgst;
    const blob = await generateDocumentPdf(
      {
        kind: 'quotation',
        number: q.number,
        dateIso: q.created_at,
        validUntil: q.valid_until,
        status: q.status,
        customer: data.customer!,
        items: data.items,
        gst_enabled: Boolean(q.gst_enabled),
        gst_rate_bp: q.gst_rate_bp,
        subtotal: q.subtotal,
        discount_total: q.discount_total,
        cgst,
        sgst,
        tax_total: q.tax_total,
        grand_total: q.grand_total,
        notes: q.notes
      },
      data.firm
    );
    const filename = `${q.number.replace(/\//g, '-')}.pdf`;
    const summaryText = `Hello ${data.customer?.name ?? ''}, please find quotation ${q.number} from ${data.firm.firm_name} for ${formatINR(q.grand_total)}.`;
    return { blob, filename, summaryText };
  }

  async function handleDownload() {
    busy = true;
    try {
      const pdf = await buildPdf();
      downloadPdfBlob(pdf.blob, pdf.filename);
      toast.success(`Downloaded ${pdf.filename}`);
    } finally {
      busy = false;
    }
  }

  async function handleShare() {
    busy = true;
    try {
      const pdf = await buildPdf();
      await sharePdfOrWhatsApp({
        blob: pdf.blob,
        filename: pdf.filename,
        title: `${data.quotation.number} — ${data.firm.firm_name}`,
        phone: data.customer?.phone ?? '',
        summaryText: pdf.summaryText
      });
    } finally {
      busy = false;
    }
  }

  async function handleWhatsApp() {
    busy = true;
    try {
      const [pdf, shareUrl] = await Promise.all([
        buildPdf(),
        fetchPublicDocLink('quotation', data.quotation.id)
      ]);
      const msg = shareUrl ? `${pdf.summaryText}\n\nDownload PDF: ${shareUrl}` : pdf.summaryText;
      if (!openWhatsAppChat(data.customer?.phone ?? '', msg)) {
        toast.error('Customer phone number missing');
      }
    } finally {
      busy = false;
    }
  }

  async function setStatus(status: 'draft' | 'sent' | 'approved') {
    busy = true;
    try {
      const res = await fetch(`/api/quotations/${data.quotation.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (!res.ok) {
        toast.error('Failed to update status');
        return;
      }
      toast.success(`Marked as ${status}`);
      await invalidateAll();
    } finally {
      busy = false;
    }
  }

  async function convertToBill() {
    if (!data.customer) return;
    cart.loadFromQuotation({
      quotationId: data.quotation.id,
      gstEnabled: Boolean(data.quotation.gst_enabled),
      gstRateBp: data.quotation.gst_rate_bp,
      overallDiscount: data.quotation.discount_total,
      customer: {
        phone: data.customer.phone,
        name: data.customer.name,
        firm_name: data.customer.firm_name,
        address: data.customer.address
      },
      items: data.items.map((i) => ({
        product_id: i.product_id,
        description: i.description,
        spec_text: i.spec_text,
        qty: i.qty,
        unit_price: i.unit_price,
        discount: i.discount,
        availableStock: null
      }))
    });
    toast.info('Loaded quotation into bill for review');
    await goto('/bill');
  }
</script>

<svelte:head>
  <title>{data.quotation.number} — Ellora</title>
</svelte:head>

<header class="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
  <div class="flex items-center gap-2">
    <a href="/quotes" aria-label="Back to quotes" class="tap-target flex items-center justify-center rounded-xl p-2">
      <ArrowLeft class="h-5 w-5" />
    </a>
    <div>
      <h1 class="text-base font-bold">{data.quotation.number}</h1>
      <span class="text-xs font-semibold uppercase text-sky-600">{data.quotation.status}</span>
    </div>
  </div>

  <div class="flex gap-2">
    <button type="button" disabled={busy} onclick={handleDownload} class="tap-target rounded-xl border border-[var(--border)] p-2.5" aria-label="Download PDF">
      <Download class="h-4 w-4" />
    </button>
    <button type="button" disabled={busy} onclick={handleShare} class="tap-target rounded-xl border border-[var(--border)] p-2.5" aria-label="Share PDF">
      <Share2 class="h-4 w-4" />
    </button>
    <button type="button" disabled={busy} onclick={handleWhatsApp} class="tap-target rounded-xl bg-emerald-600 p-2.5 text-white" aria-label="WhatsApp">
      <MessageCircle class="h-4 w-4" />
    </button>
  </div>
</header>

<main class="space-y-4 p-4">
  {#if data.quotation.status === 'converted'}
    <div class="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-sm font-semibold text-emerald-800">
      <CheckCircle2 class="h-5 w-5 shrink-0" />
      <span>Converted to Invoice #{data.quotation.converted_invoice_id}</span>
    </div>
  {:else}
    <!-- Status Workflow & Convert -->
    <div class="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div class="grid grid-cols-3 gap-2">
        {#each ['draft', 'sent', 'approved'] as st}
          <button
            type="button"
            disabled={busy}
            onclick={() => setStatus(st as 'draft' | 'sent' | 'approved')}
            class="tap-target rounded-xl border py-2 text-xs font-bold capitalize {data.quotation
              .status === st
              ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
              : 'border-[var(--border)] bg-[var(--bg)]'}"
          >
            {st}
          </button>
        {/each}
      </div>

      <button
        type="button"
        onclick={convertToBill}
        class="tap-target flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-extrabold text-white"
      >
        <ArrowRightCircle class="h-5 w-5" />
        <span>Convert to Final Bill</span>
      </button>
    </div>
  {/if}

  <!-- Customer -->
  {#if data.customer}
    <section class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">
      <div class="text-xs font-bold uppercase text-[var(--text-muted)]">Customer</div>
      <div class="mt-1 font-bold">{data.customer.name}</div>
      <div class="text-xs text-[var(--text-muted)]">{data.customer.phone}</div>
      {#if data.customer.firm_name}
        <div class="text-xs text-[var(--text-muted)]">{data.customer.firm_name}</div>
      {/if}
    </section>
  {/if}

  <!-- Items -->
  <section class="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4">
    {#each data.items as item}
      <div class="flex items-center justify-between py-3 text-sm">
        <div>
          <div class="font-bold">{item.description}</div>
          {#if item.spec_text}
            <div class="text-xs text-[var(--text-muted)]">{item.spec_text}</div>
          {/if}
          <div class="text-xs text-[var(--text-muted)]">
            {item.qty} × {formatINR(item.unit_price)}
          </div>
        </div>
        <div class="font-extrabold">{formatINR(item.line_total)}</div>
      </div>
    {/each}
    <div class="flex items-center justify-between py-3 text-base font-extrabold">
      <span>Grand Total</span>
      <span>{formatINR(data.quotation.grand_total)}</span>
    </div>
  </section>
</main>
