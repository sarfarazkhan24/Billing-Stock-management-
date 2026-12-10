<script lang="ts">
  import { Search, Plus, FileText, ChevronRight } from 'lucide-svelte';
  import { formatINR } from '$lib/utils/money';

  let { data } = $props();
  let search = $state('');
  let statusFilter = $state<'all' | 'draft' | 'sent' | 'approved' | 'converted'>('all');

  const quotes = $derived(
    data.quotations as Array<{
      id: number;
      number: string;
      status: string;
      grand_total: number;
      created_at: string;
      valid_until: string | null;
      customer_name: string;
      customer_phone: string;
    }>
  );

  const counts = $derived({
    all: quotes.length,
    draft: quotes.filter((q) => q.status === 'draft').length,
    sent: quotes.filter((q) => q.status === 'sent').length,
    approved: quotes.filter((q) => q.status === 'approved').length,
    converted: quotes.filter((q) => q.status === 'converted').length
  });

  const filtered = $derived.by(() => {
    const q = search.trim().toLowerCase();
    return quotes.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.number.toLowerCase().includes(q) ||
        item.customer_name.toLowerCase().includes(q) ||
        item.customer_phone.toLowerCase().includes(q)
      );
    });
  });

  function statusBadge(status: string): string {
    if (status === 'approved' || status === 'converted') {
      return 'bg-[var(--status-success-soft)] text-[var(--status-success-text)]';
    }
    if (status === 'sent') return 'bg-[var(--status-info-soft)] text-[var(--status-info-text)]';
    return 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]';
  }
</script>

<svelte:head>
  <title>Quotation Manager — SAIF ENTERPRISES</title>
</svelte:head>

<header class="bg-[#0F172A] px-4 py-3.5 text-white">
  <div class="flex items-center justify-between gap-2">
    <div>
      <h1 class="text-base font-extrabold tracking-tight">Quotation Manager</h1>
      <p class="text-[11px] font-medium text-[#94A3B8] tabular-nums">
        {quotes.length} Total Quotation{quotes.length === 1 ? '' : 's'}
      </p>
    </div>
    <a
      href="/quotes/new"
      class="tap-target flex items-center gap-1 rounded-xl bg-[#E59E28] px-3 py-2 text-xs font-bold text-white hover:bg-[#D97706]"
    >
      <Plus class="h-4 w-4" />
      <span>Create Quote</span>
    </a>
  </div>
</header>

<div class="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface)]/95 px-4 py-3 backdrop-blur">
  <div class="relative">
    <Search
      class="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
    />
    <input
      type="search"
      bind:value={search}
      placeholder="Search quote number, customer, phone..."
      class="tap-target w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] py-2.5 pr-3 pl-10 text-sm outline-none focus:border-[#E59E28]"
    />
  </div>

  <div class="mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
    {#each ['all', 'draft', 'sent', 'approved', 'converted'] as st}
      {@const count = counts[st as keyof typeof counts]}
      <button
        type="button"
        onclick={() => (statusFilter = st as typeof statusFilter)}
        class="shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold capitalize tabular-nums transition {statusFilter === st
          ? 'bg-[#E59E28] text-white'
          : 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]'}"
      >
        {st} ({count})
      </button>
    {/each}
  </div>
</div>

<main class="space-y-2.5 p-4">
  {#if filtered.length === 0}
    <div class="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface)] p-8 text-center">
      <FileText class="mx-auto mb-2 h-9 w-9 text-[var(--text-muted)] opacity-50" />
      <p class="text-sm font-semibold">No quotations found</p>
      <a
        href="/quotes/new"
        class="tap-target mt-4 inline-flex items-center gap-1 rounded-xl bg-[#E59E28] px-4 py-2.5 text-sm font-bold text-white"
      >
        <Plus class="h-4 w-4" />
        Create Quotation
      </a>
    </div>
  {:else}
    {#each filtered as qt (qt.id)}
      <a
        href={`/quotes/${qt.id}`}
        class="tap-target flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 transition hover:border-[#E59E28] active:scale-[0.99]"
      >
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            <span class="font-extrabold">{qt.number}</span>
            <span class="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase {statusBadge(qt.status)}">
              {qt.status}
            </span>
          </div>
          <div class="mt-0.5 text-sm font-semibold">{qt.customer_name}</div>
          <div class="text-xs text-[var(--text-muted)]">
            {qt.customer_phone} • {new Date(qt.created_at).toLocaleDateString('en-IN')}
          </div>
        </div>
        <div class="text-right text-base font-extrabold tabular-nums">{formatINR(qt.grand_total)}</div>
        <ChevronRight class="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
      </a>
    {/each}
  {/if}
</main>
