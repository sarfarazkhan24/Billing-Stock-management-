<script lang="ts">
  import { Download, FileText, Loader2, Box } from 'lucide-svelte';
  import { generateDocumentPdf } from '$lib/pdf';
  import { downloadPdfBlob } from '$lib/utils/share';
  import { formatINR } from '$lib/utils/money';
  import { toast } from '$lib/stores/toast.svelte';

  let { data } = $props();
  let busy = $state(false);

  async function handleDownload() {
    busy = true;
    try {
      const blob = await generateDocumentPdf(data.doc, data.firm);
      downloadPdfBlob(blob, data.filename);
      toast.success(`Downloaded ${data.filename}`);
    } catch {
      toast.error('Failed to generate PDF');
    } finally {
      busy = false;
    }
  }
</script>

<svelte:head>
  <title>{data.doc.number} — {data.firm.firm_name}</title>
</svelte:head>

<div class="mx-auto min-h-dvh max-w-2xl bg-[var(--bg-canvas)]">
  <header class="bg-[#0F172A] px-4 py-4 text-white">
    <div class="flex items-center gap-3">
      <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1E293B] text-[#E59E28]">
        <Box class="h-5 w-5" />
      </div>
      <div>
        <h1 class="text-base font-extrabold tracking-tight">{data.firm.firm_name}</h1>
        <p class="text-[11px] font-medium text-[#94A3B8]">
          {data.doc.kind === 'invoice' ? 'Invoice' : 'Quotation'} • {data.doc.number}
        </p>
      </div>
    </div>
  </header>

  <main class="space-y-4 p-4">
    <div class="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 text-center shadow-xs">
      <div class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-amber-soft)] text-[var(--accent-amber-text)]">
        <FileText class="h-6 w-6" />
      </div>
      <div class="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
        {data.doc.kind === 'invoice' ? 'Invoice Total' : 'Quotation Total'}
      </div>
      <div class="mt-1 text-3xl font-extrabold tabular-nums">{formatINR(data.doc.grand_total)}</div>
      <div class="mt-1 text-xs text-[var(--text-muted)]">
        For <strong>{data.doc.customer.name}</strong> •
        {new Date(data.doc.dateIso).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        })}
      </div>

      <button
        type="button"
        disabled={busy}
        onclick={handleDownload}
        class="tap-target mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#E59E28] py-3.5 text-base font-extrabold text-white shadow-sm transition hover:bg-[#D97706] active:scale-[0.99] disabled:opacity-60"
      >
        {#if busy}
          <Loader2 class="h-5 w-5 animate-spin" />
          <span>Preparing PDF...</span>
        {:else}
          <Download class="h-5 w-5" />
          <span>Download PDF ({data.filename})</span>
        {/if}
      </button>
    </div>

    <section class="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] px-4">
      <div class="py-3 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
        Items ({data.doc.items.length})
      </div>
      {#each data.doc.items as item}
        <div class="flex items-center justify-between py-3 text-sm">
          <div class="min-w-0 pr-3">
            <div class="font-bold">{item.description}</div>
            {#if item.spec_text}
              <div class="text-xs text-[var(--text-muted)]">{item.spec_text}</div>
            {/if}
            <div class="text-xs text-[var(--text-muted)] tabular-nums">
              {item.qty} × {formatINR(item.unit_price)}
            </div>
          </div>
          <div class="shrink-0 font-extrabold tabular-nums">{formatINR(item.line_total)}</div>
        </div>
      {/each}
    </section>
  </main>
</div>
