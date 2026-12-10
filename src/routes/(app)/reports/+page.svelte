<script lang="ts">
  import { ArrowLeft, Download, Loader2 } from 'lucide-svelte';
  import { formatINR } from '$lib/utils/money';
  import type { SalesReportRow } from '$lib/server/services/reports.service';

  let { data } = $props();

  let from = $state(data.from);
  let to = $state(data.to);
  let paymentFilter = $state<'all' | 'cash' | 'online'>('all');
  let gstFilter = $state<'all' | 'gst' | 'non_gst'>('all');
  let loading = $state(false);
  let rows = $state<SalesReportRow[]>(data.report.rows);
  let totals = $state(data.report.totals);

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
    a.download = `ellora-sales-${from}-to-${to}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
</script>

<svelte:head>
  <title>Sales Reports — SAIF ENTERPRISES</title>
</svelte:head>

<header class="sticky top-0 z-30 flex items-center justify-between bg-[#0F172A] px-4 py-3 text-white">
  <div class="flex items-center gap-2">
    <a href="/more" aria-label="Back" class="tap-target flex items-center justify-center rounded-xl bg-[#1E293B] p-2">
      <ArrowLeft class="h-5 w-5" />
    </a>
    <h1 class="text-base font-extrabold">Sales Reports</h1>
  </div>

  <button
    type="button"
    onclick={exportCsv}
    disabled={rows.length === 0}
    class="tap-target flex items-center gap-1 rounded-xl bg-[#E59E28] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
  >
    <Download class="h-4 w-4" />
    <span>Export CSV</span>
  </button>
</header>

<main class="space-y-4 p-4">
  <!-- Filters -->
  <section class="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
    <div class="grid grid-cols-2 gap-2">
      <div>
        <label for="rep-from" class="mb-1 block text-xs font-semibold">From</label>
        <input id="rep-from" type="date" bind:value={from} onchange={applyFilters} class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm" />
      </div>
      <div>
        <label for="rep-to" class="mb-1 block text-xs font-semibold">To</label>
        <input id="rep-to" type="date" bind:value={to} onchange={applyFilters} class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm" />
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
          class="rounded-xl py-2 text-xs font-bold {paymentFilter === val
            ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
            : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'}"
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
          class="rounded-xl py-2 text-xs font-bold {gstFilter === val
            ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
            : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'}"
        >
          {label}
        </button>
      {/each}
    </div>
  </section>

  <!-- Totals -->
  <section class="grid grid-cols-2 gap-3">
    <div class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
      <div class="text-xs text-[var(--text-muted)]">Total Sales ({totals.count})</div>
      <div class="mt-1 text-lg font-extrabold">{formatINR(totals.totalSales)}</div>
    </div>
    <div class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
      <div class="text-xs text-[var(--text-muted)]">GST Collected</div>
      <div class="mt-1 text-lg font-extrabold">{formatINR(totals.totalTax)}</div>
    </div>
    <div class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
      <div class="text-xs text-[var(--text-muted)]">Received</div>
      <div class="mt-1 text-lg font-extrabold text-emerald-600">{formatINR(totals.totalPaid)}</div>
    </div>
    <div class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
      <div class="text-xs text-[var(--text-muted)]">Pending Due</div>
      <div class="mt-1 text-lg font-extrabold text-rose-600">{formatINR(totals.outstanding)}</div>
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
        <div class="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-sm">
          <div>
            <div class="font-bold">{row.number}</div>
            <div class="text-xs text-[var(--text-muted)]">
              {row.customer_name} • {new Date(row.created_at).toLocaleDateString('en-IN')}
            </div>
          </div>
          <div class="text-right">
            <div class="font-extrabold">{formatINR(row.grand_total)}</div>
            <div class="text-[10px] font-bold uppercase text-[var(--text-muted)]">
              {row.primary_mode ?? 'cash'} • {row.payment_status}
            </div>
          </div>
        </div>
      {/each}
    {/if}
  </section>
</main>
