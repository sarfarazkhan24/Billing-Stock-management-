<script lang="ts">
  import { ArrowLeft, Download, FileText, Loader2 } from 'lucide-svelte';
  import { formatINR } from '$lib/utils/money';
  import { generateSalesReportPdf } from '$lib/pdf/salesReport';
  import { downloadPdfBlob } from '$lib/utils/share';
  import { toast } from '$lib/stores/toast.svelte';
  import type { SalesReportRow } from '$lib/server/services/reports.service';

  let { data } = $props();

  type PeriodPreset = 'today' | 'week' | 'month' | 'year' | 'custom';

  let period = $state<PeriodPreset>('month');
  let from = $state(data.from);
  let to = $state(data.to);
  let paymentFilter = $state<'all' | 'cash' | 'online'>('all');
  let gstFilter = $state<'all' | 'gst' | 'non_gst'>('all');
  let loading = $state(false);
  let exportingPdf = $state(false);
  let rows = $state<SalesReportRow[]>(data.report.rows);
  let totals = $state(data.report.totals);

  function toIsoDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function applyPeriodPreset(next: PeriodPreset) {
    period = next;
    if (next === 'custom') return;

    const now = new Date();
    const todayStr = toIsoDate(now);
    to = todayStr;

    if (next === 'today') {
      from = todayStr;
    } else if (next === 'week') {
      const dayOfWeek = now.getDay(); // 0=Sun
      const diffToMon = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      const start = new Date(now);
      start.setDate(now.getDate() - diffToMon);
      from = toIsoDate(start);
    } else if (next === 'month') {
      from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    } else if (next === 'year') {
      // Indian Fiscal Year starts April 1
      const fyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
      from = `${fyStartYear}-04-01`;
    }

    applyFilters();
  }

  async function applyFilters() {
    loading = true;
    try {
      const qs = new URLSearchParams({
        from,
        to,
        payment: paymentFilter,
        gst: gstFilter
      });
      const res = await fetch(`/api/reports?${qs.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as {
          rows: SalesReportRow[];
          totals: typeof totals;
        };
        rows = json.rows;
        totals = json.totals;
      }
    } finally {
      loading = false;
    }
  }

  function exportCsv() {
    const header = ['Invoice No', 'Date', 'Customer', 'Phone', 'Mode', 'GST', 'Tax (INR)', 'Total (INR)', 'Paid (INR)', 'Status'];
    const csvRows = rows.map((r) => [
      r.number,
      new Date(r.created_at).toLocaleDateString('en-IN'),
      `"${r.customer_name.replace(/"/g, '""')}"`,
      r.customer_phone,
      r.primary_mode ?? '',
      r.gst_enabled ? 'Yes' : 'No',
      ((r.cgst + r.sgst) / 100).toFixed(2),
      (r.grand_total / 100).toFixed(2),
      (r.amount_paid / 100).toFixed(2),
      r.payment_status
    ]);
    const csv = [header.join(','), ...csvRows.map((c) => c.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `saif-sales-${from}-to-${to}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  async function exportPdf() {
    exportingPdf = true;
    try {
      const blob = await generateSalesReportPdf({
        firmName: data.firmName,
        from,
        to,
        paymentFilter,
        gstFilter,
        totals,
        rows
      });
      const filename = `saif-sales-${from}-to-${to}.pdf`;
      downloadPdfBlob(blob, filename);
      toast.success(`Downloaded ${filename}`);
    } catch {
      toast.error('Failed to generate PDF report');
    } finally {
      exportingPdf = false;
    }
  }
</script>

<svelte:head>
  <title>Sales Reports — {data.firmName}</title>
</svelte:head>

<header class="sticky top-0 z-30 flex items-center justify-between bg-[#0F172A] px-4 py-3 text-white">
  <div class="flex items-center gap-2">
    <a href="/more" aria-label="Back" class="tap-target flex items-center justify-center rounded-xl bg-[#1E293B] p-2">
      <ArrowLeft class="h-5 w-5" />
    </a>
    <h1 class="text-base font-extrabold">Sales Reports</h1>
  </div>

  <div class="flex items-center gap-1.5">
    <button
      type="button"
      onclick={exportCsv}
      disabled={rows.length === 0}
      class="tap-target flex items-center gap-1 rounded-xl bg-[#1E293B] px-2.5 py-2 text-xs font-bold text-white disabled:opacity-50"
    >
      <Download class="h-3.5 w-3.5" />
      <span>CSV</span>
    </button>
    <button
      type="button"
      onclick={exportPdf}
      disabled={rows.length === 0 || exportingPdf}
      class="tap-target flex items-center gap-1 rounded-xl bg-[#E59E28] px-2.5 py-2 text-xs font-bold text-white hover:bg-[#D97706] disabled:opacity-50"
    >
      {#if exportingPdf}
        <Loader2 class="h-3.5 w-3.5 animate-spin" />
      {:else}
        <FileText class="h-3.5 w-3.5" />
      {/if}
      <span>PDF</span>
    </button>
  </div>
</header>

<main class="space-y-4 p-4">
  <!-- Filters -->
  <section class="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
    <div>
      <label for="rep-period" class="mb-1 block text-xs font-semibold text-[var(--text-muted)]">Quick Period</label>
      <select
        id="rep-period"
        value={period}
        onchange={(e) => applyPeriodPreset((e.currentTarget as HTMLSelectElement).value as PeriodPreset)}
        class="tap-target w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-2.5 text-sm font-bold outline-none focus:border-[#E59E28]"
      >
        <option value="today">Today</option>
        <option value="week">This Week</option>
        <option value="month">This Month</option>
        <option value="year">This Year (FY)</option>
        <option value="custom">Custom Range</option>
      </select>
    </div>

    <div class="grid grid-cols-2 gap-2">
      <div>
        <label for="rep-from" class="mb-1 block text-xs font-semibold">From</label>
        <input
          id="rep-from"
          type="date"
          bind:value={from}
          onchange={() => {
            period = 'custom';
            applyFilters();
          }}
          class="tap-target w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 text-sm"
        />
      </div>
      <div>
        <label for="rep-to" class="mb-1 block text-xs font-semibold">To</label>
        <input
          id="rep-to"
          type="date"
          bind:value={to}
          onchange={() => {
            period = 'custom';
            applyFilters();
          }}
          class="tap-target w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2 text-sm"
        />
      </div>
    </div>

    <div class="grid grid-cols-3 gap-1.5">
      {#each [['all', 'All Modes'], ['cash', 'Cash'], ['online', 'Online']] as [val, label]}
        <button
          type="button"
          onclick={() => {
            paymentFilter = val as 'all' | 'cash' | 'online';
            applyFilters();
          }}
          class="tap-target rounded-xl py-2 text-xs font-bold transition {paymentFilter === val
            ? 'bg-[#E59E28] text-white'
            : 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]'}"
        >
          {label}
        </button>
      {/each}
    </div>

    <div class="grid grid-cols-3 gap-1.5">
      {#each [['all', 'All Bills'], ['gst', 'With GST'], ['non_gst', 'Non-GST']] as [val, label]}
        <button
          type="button"
          onclick={() => {
            gstFilter = val as 'all' | 'gst' | 'non_gst';
            applyFilters();
          }}
          class="tap-target rounded-xl py-2 text-xs font-bold transition {gstFilter === val
            ? 'bg-[#0F172A] text-white'
            : 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]'}"
        >
          {label}
        </button>
      {/each}
    </div>
  </section>

  <!-- Totals -->
  <section class="grid grid-cols-2 gap-3">
    <div class="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3.5">
      <div class="text-xs text-[var(--text-muted)]">Total Sales ({totals.count})</div>
      <div class="mt-1 text-lg font-extrabold tabular-nums">{formatINR(totals.totalSales)}</div>
    </div>
    <div class="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3.5">
      <div class="text-xs text-[var(--text-muted)]">GST Collected</div>
      <div class="mt-1 text-lg font-extrabold tabular-nums">{formatINR(totals.totalTax)}</div>
    </div>
    <div class="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3.5">
      <div class="text-xs text-[var(--text-muted)]">Received</div>
      <div class="mt-1 text-lg font-extrabold text-emerald-600 tabular-nums">{formatINR(totals.totalPaid)}</div>
    </div>
    <div class="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3.5">
      <div class="text-xs text-[var(--text-muted)]">Pending Due</div>
      <div class="mt-1 text-lg font-extrabold text-rose-600 tabular-nums">{formatINR(totals.outstanding)}</div>
    </div>
  </section>

  <!-- List -->
  <section class="space-y-2">
    {#if loading}
      <div class="flex justify-center py-6">
        <Loader2 class="h-6 w-6 animate-spin text-[var(--text-muted)]" />
      </div>
    {:else if rows.length === 0}
      <p class="py-6 text-center text-sm text-[var(--text-muted)]">No invoices in this range.</p>
    {:else}
      {#each rows as row (row.id)}
        <div class="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3.5 text-sm">
          <div>
            <div class="font-bold">{row.number}</div>
            <div class="text-xs text-[var(--text-muted)]">
              {row.customer_name} • {new Date(row.created_at).toLocaleDateString('en-IN')}
            </div>
          </div>
          <div class="text-right">
            <div class="font-extrabold tabular-nums">{formatINR(row.grand_total)}</div>
            <div class="text-[10px] font-bold uppercase text-[var(--text-muted)]">
              {row.primary_mode ?? 'cash'} • {row.payment_status}
            </div>
          </div>
        </div>
      {/each}
    {/if}
  </section>
</main>
