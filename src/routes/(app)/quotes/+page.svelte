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
    if (status === 'converted') return 'bg-emerald-100 text-emerald-800';
    if (status === 'approved') return 'bg-sky-100 text-sky-800';
    if (status === 'sent') return 'bg-amber-100 text-amber-800';
    return 'bg-slate-200 text-slate-700';
  }
</script>

<svelte:head>
  <title>Quotations — Ellora</title>
</svelte:head>

<header class="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
  <div class="flex items-center justify-between">
    <h1 class="text-lg font-bold">Quotations</h1>
    <a
      href="/quotes/new"
      class="tap-target flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white dark:bg-sky-500 dark:text-slate-950"
    >
      <Plus class="h-4 w-4" />
      <span>New Quote</span>
    </a>
  </div>

  <div class="relative mt-2">
    <Search
      class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
    />
    <input
      type="search"
      bind:value={search}
      placeholder="Search quote number, customer, phone..."
      class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-3 pl-9 text-sm outline-none focus:border-sky-500"
    />
  </div>

  <div class="mt-2 flex gap-1.5 overflow-x-auto pb-0.5">
    {#each ['all', 'draft', 'sent', 'approved', 'converted'] as st}
      <button
        type="button"
        onclick={() => (statusFilter = st as typeof statusFilter)}
        class="shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize {statusFilter === st
          ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
          : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'}"
      >
        {st}
      </button>
    {/each}
  </div>
</header>

<main class="space-y-2.5 p-4">
  {#if filtered.length === 0}
    <div class="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center">
      <FileText class="mx-auto mb-2 h-9 w-9 text-[var(--text-muted)] opacity-50" />
      <p class="text-sm font-semibold">No quotations found</p>
      <a
        href="/quotes/new"
        class="tap-target mt-4 inline-flex items-center gap-1 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white dark:bg-sky-500 dark:text-slate-950"
      >
        <Plus class="h-4 w-4" />
        Create Quotation
      </a>
    </div>
  {:else}
    {#each filtered as qt (qt.id)}
      <a
        href={`/quotes/${qt.id}`}
        class="tap-target flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 transition active:scale-[0.99]"
      >
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            <span class="font-bold">{qt.number}</span>
            <span class="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase {statusBadge(qt.status)}">
              {qt.status}
            </span>
          </div>
          <div class="mt-0.5 text-sm font-medium">{qt.customer_name}</div>
          <div class="text-xs text-[var(--text-muted)]">
            {qt.customer_phone} • {new Date(qt.created_at).toLocaleDateString('en-IN')}
          </div>
        </div>
        <div class="text-right text-base font-extrabold">{formatINR(qt.grand_total)}</div>
        <ChevronRight class="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
      </a>
    {/each}
  {/if}
</main>
