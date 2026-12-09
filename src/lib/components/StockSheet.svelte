<script lang="ts">
  import { Minus, Plus, X, Loader2 } from 'lucide-svelte';
  import type { ProductDTO } from '$lib/server/repositories/products.repository';
  import { onlineState } from '$lib/stores/online.svelte';
  import { toast } from '$lib/stores/toast.svelte';

  interface Props {
    product: ProductDTO;
    onClose: () => void;
    onUpdated: (newQty: number) => void;
  }

  let { product, onClose, onUpdated }: Props = $props();

  let delta = $state(1);
  let reason = $state<'restock' | 'adjustment' | 'return'>('restock');
  let note = $state('');
  let saving = $state(false);
  let errorMsg = $state('');

  const projectedQty = $derived(product.stock_qty + delta);

  function bump(amount: number) {
    delta += amount;
    if (delta > 0) reason = 'restock';
    else if (delta < 0) reason = 'adjustment';
  }

  async function handleSave() {
    if (!onlineState.isOnline) {
      toast.error('Cannot update stock while offline');
      return;
    }
    if (delta === 0) {
      errorMsg = 'Change cannot be 0';
      return;
    }
    if (projectedQty < 0) {
      errorMsg = 'Stock cannot go below 0';
      return;
    }

    errorMsg = '';
    saving = true;
    try {
      const res = await fetch('/api/stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: product.id,
          delta,
          reason,
          note: note.trim() || undefined
        })
      });
      const data = (await res.json()) as { ok?: boolean; stock_qty?: number; error?: string };
      if (!res.ok || data.stock_qty === undefined) {
        errorMsg = data.error ?? 'Failed to update stock';
        return;
      }
      toast.success(`Stock updated to ${data.stock_qty}`);
      onUpdated(data.stock_qty);
      onClose();
    } catch {
      errorMsg = 'Network error';
    } finally {
      saving = false;
    }
  }
</script>

<div
  class="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[1px]"
  role="dialog"
  aria-modal="true"
  aria-label="Adjust Stock"
>
  <button
    type="button"
    aria-label="Close sheet"
    onclick={onClose}
    class="absolute inset-0 cursor-default"
  ></button>

  <div
    class="pb-safe relative z-10 w-full max-w-2xl rounded-t-3xl border-t border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl"
  >
    <div class="mb-4 flex items-start justify-between gap-3">
      <div>
        <span class="text-xs font-semibold text-[var(--text-muted)] uppercase">
          {product.category_name}
        </span>
        <h2 class="text-base font-bold">{product.name}</h2>
        <p class="mt-0.5 text-xs text-[var(--text-muted)]">
          Current stock: <strong class="text-[var(--text)]">{product.stock_qty}</strong>
          → New: <strong class={projectedQty < 0 ? 'text-rose-600' : 'text-sky-600'}>{projectedQty}</strong>
        </p>
      </div>
      <button
        type="button"
        aria-label="Close"
        onclick={onClose}
        class="tap-target flex items-center justify-center rounded-xl bg-[var(--surface-muted)] p-2"
      >
        <X class="h-5 w-5" />
      </button>
    </div>

    {#if errorMsg}
      <div class="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
        {errorMsg}
      </div>
    {/if}

    <!-- Stepper + direct input -->
    <div class="flex items-center gap-3">
      <button
        type="button"
        aria-label="Decrease quantity"
        onclick={() => bump(-1)}
        class="tap-target flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] text-lg font-bold active:scale-95"
      >
        <Minus class="h-5 w-5" />
      </button>

      <input
        type="number"
        aria-label="Quantity change"
        bind:value={delta}
        class="tap-target h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] text-center text-xl font-extrabold outline-none focus:border-sky-500"
      />

      <button
        type="button"
        aria-label="Increase quantity"
        onclick={() => bump(1)}
        class="tap-target flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] text-lg font-bold active:scale-95"
      >
        <Plus class="h-5 w-5" />
      </button>
    </div>

    <!-- Quick bulk buttons -->
    <div class="mt-3 grid grid-cols-4 gap-2">
      {#each [5, 10, 15, -5] as quick}
        <button
          type="button"
          onclick={() => (delta = quick)}
          class="tap-target rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2 text-xs font-bold transition active:scale-95 {delta ===
          quick
            ? 'border-sky-500 bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
            : ''}"
        >
          {quick > 0 ? `+${quick}` : quick}
        </button>
      {/each}
    </div>

    <!-- Reason & Note -->
    <div class="mt-4 grid grid-cols-3 gap-2">
      <select
        aria-label="Reason"
        bind:value={reason}
        class="tap-target col-span-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2.5 text-xs font-semibold"
      >
        <option value="restock">Restock</option>
        <option value="adjustment">Adjustment</option>
        <option value="return">Return</option>
      </select>
      <input
        type="text"
        bind:value={note}
        placeholder="Note (e.g. Truck delivery)"
        class="tap-target col-span-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm outline-none focus:border-sky-500"
      />
    </div>

    <button
      type="button"
      disabled={saving || delta === 0 || projectedQty < 0 || !onlineState.isOnline}
      onclick={handleSave}
      class="tap-target mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3.5 text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950"
    >
      {#if saving}
        <Loader2 class="h-5 w-5 animate-spin" />
        <span>Updating...</span>
      {:else}
        <span>Save Stock ({delta > 0 ? `+${delta}` : delta})</span>
      {/if}
    </button>
  </div>
</div>
