<script lang="ts">
  import { goto, invalidateAll } from '$app/navigation';
  import { ArrowLeft, Archive, ArchiveRestore, Boxes, History } from 'lucide-svelte';
  import ProductForm from '$lib/components/ProductForm.svelte';
  import StockSheet from '$lib/components/StockSheet.svelte';
  import { toast } from '$lib/stores/toast.svelte';
  import { onlineState } from '$lib/stores/online.svelte';

  let { data } = $props();
  let archiving = $state(false);
  let showStockSheet = $state(false);

  async function toggleArchive() {
    if (!onlineState.isOnline) {
      toast.error('Cannot modify while offline');
      return;
    }
    const nextState = !data.product.is_archived;
    const confirmed = window.confirm(
      nextState
        ? `Archive "${data.product.name}"? It will be hidden from the active catalog.`
        : `Restore "${data.product.name}" to the active catalog?`
    );
    if (!confirmed) return;

    archiving = true;
    try {
      const res = await fetch(`/api/products/${data.product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_archived: nextState })
      });
      if (!res.ok) {
        toast.error('Failed to update archive status');
        return;
      }
      toast.success(nextState ? 'Product archived' : 'Product restored');
      await goto('/catalog', { invalidateAll: true });
    } finally {
      archiving = false;
    }
  }

  function formatDate(iso: string): string {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
</script>

<svelte:head>
  <title>{data.product.name} — Ellora</title>
</svelte:head>

<header class="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
  <div class="flex items-center gap-2">
    <a href="/catalog" aria-label="Back to catalog" class="tap-target flex items-center justify-center rounded-xl p-2">
      <ArrowLeft class="h-5 w-5" />
    </a>
    <h1 class="line-clamp-1 text-lg font-bold">Product Details</h1>
  </div>

  <div class="flex items-center gap-2">
    <button
      type="button"
      onclick={() => (showStockSheet = true)}
      class="tap-target flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950"
    >
      <Boxes class="h-4 w-4" />
      <span>Stock: {data.product.stock_qty}</span>
    </button>

    <button
      type="button"
      disabled={archiving || !onlineState.isOnline}
      onclick={toggleArchive}
      class="tap-target flex items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-bold {data
        .product.is_archived
        ? 'text-emerald-600'
        : 'text-rose-600'}"
    >
      {#if data.product.is_archived}
        <ArchiveRestore class="h-4 w-4" />
        <span>Restore</span>
      {:else}
        <Archive class="h-4 w-4" />
        <span>Archive</span>
      {/if}
    </button>
  </div>
</header>

<main class="space-y-6 p-4">
  <ProductForm categories={data.categories} product={data.product} />

  <!-- Stock Movement History -->
  <section class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
    <div class="mb-3 flex items-center gap-2">
      <History class="h-4 w-4 text-[var(--text-muted)]" />
      <h2 class="text-sm font-bold tracking-wide text-[var(--text-muted)] uppercase">
        Stock Movement History
      </h2>
    </div>

    {#if data.movements.length === 0}
      <p class="text-sm text-[var(--text-muted)]">No stock movements recorded yet.</p>
    {:else}
      <div class="divide-y divide-[var(--border)]">
        {#each data.movements as mov (mov.id)}
          <div class="flex items-center justify-between py-2.5 text-sm">
            <div>
              <div class="font-semibold capitalize">{mov.reason}</div>
              {#if mov.note}
                <div class="text-xs text-[var(--text-muted)]">{mov.note}</div>
              {/if}
              <div class="text-[11px] text-[var(--text-muted)]">{formatDate(mov.created_at)}</div>
            </div>
            <span
              class="rounded-full px-2.5 py-0.5 text-xs font-extrabold {mov.delta > 0
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'}"
            >
              {mov.delta > 0 ? `+${mov.delta}` : mov.delta}
            </span>
          </div>
        {/each}
      </div>
    {/if}
  </section>
</main>

{#if showStockSheet}
  <StockSheet
    product={data.product}
    onClose={() => (showStockSheet = false)}
    onUpdated={async () => {
      await invalidateAll();
    }}
  />
{/if}
