<script lang="ts">
  import {
    IndianRupee,
    Package,
    FileText,
    AlertTriangle,
    ReceiptIndianRupee,
    Boxes,
    ChevronRight
  } from 'lucide-svelte';
  import { formatINR } from '$lib/utils/money';

  let { data } = $props();
  const s = $derived(data.summary);
</script>

<svelte:head>
  <title>Home — Ellora Steel Furniture</title>
</svelte:head>

<header class="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-4">
  <h1 class="text-lg font-bold">Ellora Steel Furniture</h1>
  <p class="text-xs text-[var(--text-muted)]">
    {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}
  </p>
</header>

<main class="space-y-4 p-4">
  <!-- Quick Actions -->
  <div class="grid grid-cols-3 gap-2">
    <a
      href="/catalog"
      class="tap-target flex flex-col items-center justify-center gap-1 rounded-2xl bg-slate-900 p-3 text-center text-xs font-bold text-white dark:bg-sky-500 dark:text-slate-950"
    >
      <ReceiptIndianRupee class="h-5 w-5" />
      <span>New Bill</span>
    </a>
    <a
      href="/quotes/new"
      class="tap-target flex flex-col items-center justify-center gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-center text-xs font-bold"
    >
      <FileText class="h-5 w-5 text-sky-600" />
      <span>New Quote</span>
    </a>
    <a
      href="/reports"
      class="tap-target flex flex-col items-center justify-center gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-center text-xs font-bold"
    >
      <IndianRupee class="h-5 w-5 text-emerald-600" />
      <span>Reports</span>
    </a>
  </div>

  <!-- Summary Cards -->
  <div class="grid grid-cols-2 gap-3">
    <div class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
      <div class="text-xs font-semibold text-[var(--text-muted)]">Today's Sales</div>
      <div class="mt-1 text-xl font-extrabold">{formatINR(s.todaySales)}</div>
      <div class="mt-0.5 text-[11px] text-[var(--text-muted)]">{s.todayCount} bill(s)</div>
    </div>

    <div class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
      <div class="text-xs font-semibold text-[var(--text-muted)]">This Month</div>
      <div class="mt-1 text-xl font-extrabold">{formatINR(s.monthSales)}</div>
      <div class="mt-0.5 text-[11px] text-[var(--text-muted)]">{s.monthCount} bill(s)</div>
    </div>

    <div class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
      <div class="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
        <Package class="h-3.5 w-3.5" />
        <span>Items in Stock</span>
      </div>
      <div class="mt-1 text-xl font-extrabold">{s.totalStockItems}</div>
    </div>

    <a
      href="/quotes"
      class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 transition active:scale-[0.98]"
    >
      <div class="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
        <FileText class="h-3.5 w-3.5" />
        <span>Pending Quotes</span>
      </div>
      <div class="mt-1 text-xl font-extrabold">{s.pendingQuotations}</div>
    </a>
  </div>

  <!-- Outstanding Payments -->
  <a
    href="/customers"
    class="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition active:scale-[0.99]"
  >
    <div>
      <div class="text-xs font-semibold text-[var(--text-muted)]">Outstanding Payments</div>
      <div class="mt-0.5 text-xl font-extrabold {s.outstandingPayments > 0 ? 'text-rose-600' : 'text-emerald-600'}">
        {formatINR(s.outstandingPayments)}
      </div>
    </div>
    <ChevronRight class="h-5 w-5 text-[var(--text-muted)]" />
  </a>

  <!-- Low Stock Alert List -->
  <section class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
    <div class="mb-3 flex items-center justify-between">
      <div class="flex items-center gap-2">
        <AlertTriangle class="h-4 w-4 text-amber-500" />
        <h2 class="text-sm font-bold uppercase text-[var(--text-muted)]">
          Low Stock ({s.lowStockItems.length})
        </h2>
      </div>
      <a href="/catalog" class="text-xs font-bold text-sky-600">View Catalog</a>
    </div>

    {#if s.lowStockItems.length === 0}
      <p class="text-sm text-[var(--text-muted)]">All products are well stocked.</p>
    {:else}
      <div class="divide-y divide-[var(--border)]">
        {#each s.lowStockItems as item (item.id)}
          <a
            href={`/catalog/${item.id}`}
            class="tap-target flex items-center justify-between py-2.5 text-sm"
          >
            <div>
              <div class="font-semibold">{item.name}</div>
              <div class="text-xs text-[var(--text-muted)]">{item.category_name}</div>
            </div>
            <span
              class="rounded-full px-2.5 py-0.5 text-xs font-bold {item.stock_qty <= 0
                ? 'bg-rose-100 text-rose-800'
                : 'bg-amber-100 text-amber-800'}"
            >
              {item.stock_qty} left
            </span>
          </a>
        {/each}
      </div>
    {/if}
  </section>
</main>
