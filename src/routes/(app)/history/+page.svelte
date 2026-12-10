<script lang="ts">
  import { Search, Download, Share2, MessageCircle, FileText, Loader2 } from 'lucide-svelte';
  import { formatINR } from '$lib/utils/money';
  import { generateInvoicePdfFromApi } from '$lib/pdf/mappers';
  import { generateDocumentPdf } from '$lib/pdf';
  import { downloadPdfBlob, openWhatsAppChat, sharePdfOrWhatsApp } from '$lib/utils/share';
  import { toast } from '$lib/stores/toast.svelte';
  import type { HistoryDocRow } from './+page.server';

  let { data } = $props();

  let search = $state('');
  let kindFilter = $state<'all' | 'invoice' | 'quotation'>('all');
  let busyKey = $state<string | null>(null);

  const filtered = $derived.by(() => {
    const q = search.trim().toLowerCase();
    return data.documents.filter((d) => {
      if (kindFilter !== 'all' && d.kind !== kindFilter) return false;
      if (!q) return true;
      const dateStr = new Date(d.created_at).toLocaleDateString('en-IN').toLowerCase();
      return (
        d.number.toLowerCase().includes(q) ||
        d.customer_name.toLowerCase().includes(q) ||
        d.customer_phone.toLowerCase().includes(q) ||
        dateStr.includes(q)
      );
    });
  });

  async function buildPdfForDoc(doc: HistoryDocRow) {
    if (doc.kind === 'invoice') {
      return generateInvoicePdfFromApi(doc.id, data.firm);
    }
    const res = await fetch(`/api/quotations/${doc.id}`);
    if (!res.ok) throw new Error('Failed to load quotation');
    const qData = (await res.json()) as {
      quotation: {
        number: string;
        created_at: string;
        valid_until: string | null;
        status: string;
        gst_enabled: boolean;
        gst_rate_bp: number;
        subtotal: number;
        discount_total: number;
        tax_total: number;
        grand_total: number;
        notes: string | null;
      };
      customer: { name: string; phone: string; firm_name: string | null; address: string | null };
      items: {
        description: string;
        spec_text: string;
        qty: number;
        unit_price: number;
        discount: number;
        line_total: number;
      }[];
    };
    const cgst = Math.floor(qData.quotation.tax_total / 2);
    const sgst = qData.quotation.tax_total - cgst;
    const blob = await generateDocumentPdf(
      {
        kind: 'quotation',
        number: qData.quotation.number,
        dateIso: qData.quotation.created_at,
        validUntil: qData.quotation.valid_until,
        status: qData.quotation.status,
        customer: qData.customer,
        items: qData.items,
        gst_enabled: Boolean(qData.quotation.gst_enabled),
        gst_rate_bp: qData.quotation.gst_rate_bp,
        subtotal: qData.quotation.subtotal,
        discount_total: qData.quotation.discount_total,
        cgst,
        sgst,
        tax_total: qData.quotation.tax_total,
        grand_total: qData.quotation.grand_total,
        notes: qData.quotation.notes
      },
      data.firm
    );
    const safeNum = qData.quotation.number.replace(/\//g, '-');
    return {
      blob,
      filename: `${safeNum}.pdf`,
      phone: qData.customer.phone,
      summaryText: `Hello ${qData.customer.name}, please find quotation ${qData.quotation.number} from ${data.firm.firm_name} for ${formatINR(qData.quotation.grand_total)}.`
    };
  }

  async function handleDownload(doc: HistoryDocRow) {
    const key = `dl-${doc.kind}-${doc.id}`;
    busyKey = key;
    try {
      const pdf = await buildPdfForDoc(doc);
      downloadPdfBlob(pdf.blob, pdf.filename);
      toast.success(`Downloaded ${pdf.filename}`);
    } catch {
      toast.error('Failed to generate PDF');
    } finally {
      busyKey = null;
    }
  }

  async function handleShare(doc: HistoryDocRow) {
    const key = `sh-${doc.kind}-${doc.id}`;
    busyKey = key;
    try {
      const pdf = await buildPdfForDoc(doc);
      await sharePdfOrWhatsApp({
        blob: pdf.blob,
        filename: pdf.filename,
        title: `${doc.number} — ${data.firm.firm_name}`,
        phone: pdf.phone,
        summaryText: pdf.summaryText
      });
    } catch {
      toast.error('Share cancelled or failed');
    } finally {
      busyKey = null;
    }
  }

  async function handleWhatsApp(doc: HistoryDocRow) {
    const key = `wa-${doc.kind}-${doc.id}`;
    busyKey = key;
    try {
      const pdf = await buildPdfForDoc(doc);
      if (!openWhatsAppChat(pdf.phone, pdf.summaryText)) {
        toast.error('Customer phone number missing');
      }
    } catch {
      toast.error('Failed to prepare WhatsApp message');
    } finally {
      busyKey = null;
    }
  }
</script>

<svelte:head>
  <title>Document History — Ellora</title>
</svelte:head>

<header class="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
  <h1 class="text-lg font-bold">Document History</h1>
  <div class="relative mt-2">
    <Search
      class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
    />
    <input
      type="search"
      bind:value={search}
      placeholder="Search number, customer, phone, or date..."
      class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-3 pl-9 text-sm outline-none focus:border-sky-500"
    />
  </div>

  <div class="mt-2 flex gap-2">
    {#each ['all', 'invoice', 'quotation'] as k}
      <button
        type="button"
        onclick={() => (kindFilter = k as 'all' | 'invoice' | 'quotation')}
        class="rounded-full px-3 py-1 text-xs font-semibold capitalize {kindFilter === k
          ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
          : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'}"
      >
        {k === 'all' ? 'All' : `${k}s`}
      </button>
    {/each}
  </div>
</header>

<main class="space-y-3 p-4">
  {#if filtered.length === 0}
    <div class="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center">
      <FileText class="mx-auto mb-2 h-9 w-9 text-[var(--text-muted)] opacity-50" />
      <p class="text-sm font-semibold">No documents found</p>
    </div>
  {:else}
    {#each filtered as doc (`${doc.kind}-${doc.id}`)}
      <div class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
        <div class="flex items-start justify-between gap-2">
          <div>
            <div class="flex items-center gap-2">
              <span class="font-bold">{doc.number}</span>
              <span class="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-bold uppercase">
                {doc.status}
              </span>
            </div>
            <div class="mt-0.5 text-sm font-medium">{doc.customer_name}</div>
            <div class="text-xs text-[var(--text-muted)]">
              {doc.customer_phone} • {new Date(doc.created_at).toLocaleDateString('en-IN')}
            </div>
          </div>
          <div class="text-right text-base font-extrabold">{formatINR(doc.grand_total)}</div>
        </div>

        <div class="mt-3 grid grid-cols-3 gap-2 border-t border-[var(--border)] pt-2.5">
          <button
            type="button"
            disabled={busyKey !== null}
            onclick={() => handleDownload(doc)}
            class="tap-target flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2 text-xs font-bold"
          >
            {#if busyKey === `dl-${doc.kind}-${doc.id}`}
              <Loader2 class="h-4 w-4 animate-spin" />
            {:else}
              <Download class="h-4 w-4" />
            {/if}
            <span>PDF</span>
          </button>

          <button
            type="button"
            disabled={busyKey !== null}
            onclick={() => handleShare(doc)}
            class="tap-target flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2 text-xs font-bold"
          >
            {#if busyKey === `sh-${doc.kind}-${doc.id}`}
              <Loader2 class="h-4 w-4 animate-spin" />
            {:else}
              <Share2 class="h-4 w-4" />
            {/if}
            <span>Share</span>
          </button>

          <button
            type="button"
            disabled={busyKey !== null}
            onclick={() => handleWhatsApp(doc)}
            class="tap-target flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white"
          >
            {#if busyKey === `wa-${doc.kind}-${doc.id}`}
              <Loader2 class="h-4 w-4 animate-spin" />
            {:else}
              <MessageCircle class="h-4 w-4" />
            {/if}
            <span>WhatsApp</span>
          </button>
        </div>
      </div>
    {/each}
  {/if}
</main>
