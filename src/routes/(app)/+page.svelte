<script lang="ts">
  import { invalidateAll } from '$app/navigation';
  import {
    Box,
    Bell,
    FileText,
    AlertTriangle,
    ReceiptIndianRupee,
    PlusSquare,
    ChevronRight
  } from 'lucide-svelte';
  import { formatINR } from '$lib/utils/money';
  import StockSheet from '$lib/components/StockSheet.svelte';
  import type { ProductDTO } from '$lib/server/repositories/products.repository';

  let { data } = $props();
  const s = $derived(data.summary);

  let restockTarget = $state<ProductDTO | null>(null);

  function openRestock(item: {
    id: number;
    name: string;
    stock_qty: number;
    low_stock_threshold: number;
    category_name: string;
  }) {
    restockTarget = {
      id: item.id,
      category_id: 0,
      category_name: item.category_name,
      name: item.name,
      base_price: 0,
      stock_qty: item.stock_qty,
      low_stock_threshold: item.low_stock_threshold,
      specs_json: '{}',
      specs: {},
      image_key: null,
      thumb_key: null,
      is_archived: false,
      created_at: '',
      updated_at: ''
    };
  }
</script>

<svelte:head>
  <title>Home — {data.firmName}</title>
</svelte:head>

<header class="bg-[#0F172A] px-4 py-4 text-white">
  <div class="flex items-center justify-between gap-3">
    <div class="flex items-center gap-3">
      <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1E293B] text-[#E59E28]">
        <Box class="h-5 w-5" strokeWidth={2.2} />
      </div>
      <div>
        <h1 class="text-base font-extrabold tracking-tight">{data.firmName}</h1>
        <p class="text-[11px] font-medium text-[#94A3B8]">Steel Furniture Admin</p>
      </div>
    </div>
    <div class="flex items-center gap-2">
      <a
        href="/history"
        aria-label="Recent activity"
        class="tap-target relative flex h-10 w-10 items-center justify-center rounded-xl bg-[#1E293B] text-[#94A3B8] hover:text-white"
      >
        <Bell class="h-4 w-4" />
        {#if s.lowStockItems.length > 0}
          <span class="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-[#E59E28]"></span>
        {/if}
      </a>
      <a
        href="/settings"
        aria-label="Shop settings"
        class="tap-target flex h-10 w-10 items-center justify-center rounded-xl bg-[#E59E28] text-xs font-extrabold text-[#0F172A]"
      >
        SE
      </a>
    </div>
  </div>
</header>

<main class="space-y-4 p-4">
  <!-- 2-Column KPI Cards -->
  <div class="grid grid-cols-2 gap-3">
    <a
      href="/reports"
      class="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 transition active:scale-[0.98]"
    >
      <div class="flex items-center justify-between gap-1">
        <span class="text-xs font-semibold text-[var(--text-muted)]">Daily Sales</span>
        <span
          class="rounded-full bg-[var(--status-success-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--status-success-text)]"
        >
          {s.todayCount} bill{s.todayCount === 1 ? '' : 's'}
        </span>
      </div>
      <div class="mt-2 text-2xl font-extrabold tabular-nums">{formatINR(s.todaySales)}</div>
      <div class="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
        Month: {formatINR(s.monthSales)}
      </div>
    </a>

    <a
      href="/customers"
      class="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 transition active:scale-[0.98]"
    >
      <div class="flex items-center justify-between gap-1">
        <span class="text-xs font-semibold text-[var(--text-muted)]">Pending Balance</span>
        <span class="h-2.5 w-2.5 rounded-full bg-[#E59E28]"></span>
      </div>
      <div class="mt-2 text-2xl font-extrabold tabular-nums">{formatINR(s.outstandingPayments)}</div>
      <div class="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
        {s.pendingQuotations} active quote{s.pendingQuotations === 1 ? '' : 's'}
      </div>
    </a>
  </div>

  <!-- Quick Actions (3-Column Grid) -->
  <div class="grid grid-cols-3 gap-2.5">
    <a
      href="/bill"
      class="tap-target flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3 text-center text-xs font-bold transition hover:border-[#E59E28] active:scale-[0.98]"
    >
      <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-amber-soft)] text-[var(--accent-amber-text)]">
        <ReceiptIndianRupee class="h-5 w-5" />
      </div>
      <span>New Bill</span>
    </a>
    <a
      href="/quotes/new"
      class="tap-target flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3 text-center text-xs font-bold transition hover:border-[#E59E28] active:scale-[0.98]"
    >
      <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface-subtle)] text-[var(--text)]">
        <FileText class="h-5 w-5" />
      </div>
      <span>New Quote</span>
    </a>
    <a
      href="/catalog/new"
      class="tap-target flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3 text-center text-xs font-bold transition hover:border-[#E59E28] active:scale-[0.98]"
    >
      <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface-subtle)] text-[var(--text)]">
        <PlusSquare class="h-5 w-5" />
      </div>
      <span>Add Product</span>
    </a>
  </div>

  <!-- Low-Stock Alerts -->
  <section class="space-y-2.5">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-1.5">
        <AlertTriangle class="h-4 w-4 text-[#E59E28]" />
        <h2 class="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Low-Stock Alerts ({s.lowStockItems.length})
        </h2>
      </div>
      <a href="/catalog" class="text-xs font-bold text-[#D97706] hover:underline">View Catalog</a>
    </div>

    {#if s.lowStockItems.length === 0}
      <div class="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 text-sm text-[var(--text-muted)]">
        All products are well stocked ({s.totalStockItems} units total).
      </div>
    {:else}
      <div class="grid grid-cols-2 gap-2.5">
        {#each s.lowStockItems.slice(0, 4) as item (item.id)}
          <div class="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3.5">
            <div>
              <span
                class="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold {item.stock_qty <= 0
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  : 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber-text)]'}"
              >
                {item.stock_qty} left • Low Stock
              </span>
              <a href={`/catalog/${item.id}`} class="mt-2 block line-clamp-2 text-sm font-bold leading-snug hover:underline">
                {item.name}
              </a>
              <div class="mt-0.5 text-[11px] text-[var(--text-muted)]">{item.category_name}</div>
            </div>
            <button
              type="button"
              onclick={() => openRestock(item)}
              class="tap-target mt-3 w-full rounded-xl bg-[#E59E28] py-2 text-xs font-bold text-white transition hover:bg-[#D97706] active:scale-[0.98]"
            >
              Restock
            </button>
          </div>
        {/each}
      </div>
    {/if}
  </section>

  <!-- Recent Invoices -->
  <section class="space-y-2.5">
    <div class="flex items-center justify-between">
      <h2 class="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
        Recent Invoices
      </h2>
      <a href="/history" class="flex items-center gap-0.5 text-xs font-bold text-[#D97706] hover:underline">
        <span>All History</span>
        <ChevronRight class="h-3.5 w-3.5" />
      </a>
    </div>

    {#if data.recentInvoices.length === 0}
      <div class="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 text-sm text-[var(--text-muted)]">
        No invoices yet. Tap <strong>New Bill</strong> to create your first invoice.
      </div>
    {:else}
      <div class="space-y-2">
        {#each data.recentInvoices as inv (inv.id)}
          <a
            href="/history"
            class="tap-target flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3 transition hover:border-[#E59E28]"
          >
            <div class="min-w-0">
              <div class="truncate text-sm font-bold">
                {inv.number} <span class="font-normal text-[var(--text-muted)]">• {inv.customer_name}</span>
              </div>
              <div class="text-[11px] text-[var(--text-muted)]">
                {new Date(inv.created_at).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric'
                })}
              </div>
            </div>
            <div class="flex shrink-0 items-center gap-2.5">
              <span class="text-sm font-extrabold tabular-nums">{formatINR(inv.grand_total)}</span>
              <span
                class="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase {inv.payment_status === 'paid'
                  ? 'bg-[var(--status-success-soft)] text-[var(--status-success-text)]'
                  : 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber-text)]'}"
              >
                {inv.payment_status}
              </span>
            </div>
          </a>
        {/each}
      </div>
    {/if}
  </section>
</main>

{#if restockTarget}
  <StockSheet
    product={restockTarget}
    onClose={() => (restockTarget = null)}
    onUpdated={() => invalidateAll()}
  />
{/if}
