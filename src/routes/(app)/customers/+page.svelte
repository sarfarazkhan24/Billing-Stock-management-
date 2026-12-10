<script lang="ts">
  import { Search, Users, ChevronRight, Phone } from 'lucide-svelte';
  import { formatINR } from '$lib/utils/money';

  let { data } = $props();
  let search = $state(data.query ?? '');

  const filtered = $derived.by(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.customers;
    return data.customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.firm_name ?? '').toLowerCase().includes(q)
    );
  });
</script>

<svelte:head>
  <title>Customers — SAIF ENTERPRISES</title>
</svelte:head>

<header class="bg-[#0F172A] px-4 py-3.5 text-white">
  <h1 class="text-base font-extrabold tracking-tight">Customers</h1>
  <p class="text-[11px] font-medium text-[#94A3B8] tabular-nums">{filtered.length} customer(s)</p>
</header>

<div class="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface)]/95 px-4 py-3 backdrop-blur">
  <div class="relative">
    <Search
      class="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
    />
    <input
      type="search"
      bind:value={search}
      placeholder="Search name, firm, or phone..."
      class="tap-target w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] py-2.5 pr-3 pl-10 text-sm outline-none focus:border-[#E59E28]"
    />
  </div>
</div>

<main class="space-y-2.5 p-4">
  {#if filtered.length === 0}
    <div class="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center">
      <Users class="mx-auto mb-2 h-9 w-9 text-[var(--text-muted)] opacity-50" />
      <p class="text-sm font-semibold">No customers found</p>
    </div>
  {:else}
    {#each filtered as cust (cust.id)}
      <a
        href={`/customers/${cust.id}`}
        class="tap-target flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 transition active:scale-[0.99]"
      >
        <div class="min-w-0 flex-1">
          <div class="font-bold">{cust.name}</div>
          {#if cust.firm_name}
            <div class="text-xs text-[var(--text-muted)]">{cust.firm_name}</div>
          {/if}
          <div class="mt-1 flex items-center gap-1 text-xs text-[var(--text-muted)]">
            <Phone class="h-3 w-3" />
            <span>{cust.phone}</span>
            <span>• {cust.invoice_count} bills</span>
          </div>
        </div>

        <div class="text-right">
          <div class="text-sm font-extrabold">{formatINR(cust.total_spend)}</div>
          {#if cust.outstanding > 0}
            <div class="text-xs font-bold text-rose-600">Due {formatINR(cust.outstanding)}</div>
          {:else}
            <div class="text-xs font-semibold text-emerald-600">Settled</div>
          {/if}
        </div>
        <ChevronRight class="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
      </a>
    {/each}
  {/if}
</main>
