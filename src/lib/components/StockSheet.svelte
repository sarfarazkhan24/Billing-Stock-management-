<script lang="ts">
  import { Minus, Plus, X, Loader2 } from 'lucide-svelte';
  import type { ProductDTO } from '$lib/server/repositories/products.repository';
  import { onlineState } from '$lib/stores/online.svelte';
  import { toast } from '$lib/stores/toast.svelte';

  interface Props {
    product: ProductDTO;
    initialDelta?: number;
    onClose: () => void;
    onUpdated: (newQty: number) => void;
  }

  let { product, initialDelta = 1, onClose, onUpdated }: Props = $props();

  let delta = $state(initialDelta);
  let reason = $state<'restock' | 'adjustment' | 'return'>(
    initialDelta < 0 ? 'adjustment' : 'restock'
  );
  let note = $state('');
  let saving = $state(false);
  let errorMsg = $state('');

  const projectedQty = $derived(product.stock_qty + delta);

  function bump(amount: number) {
    delta += amount;
    if (delta > 0 && reason === 'adjustment') reason = 'restock';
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
    class="pb-safe relative z-10 w-full max-w-2xl rounded-t-3xl border-t border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-2xl"
  >
    <div class="mb-4 flex items-start justify-between gap-3">
      <div>
        <span class="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          {product.category_name}
        </span>
        <h2 class="text-base font-extrabold">{product.name}</h2>
        <p class="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums">
          Current: <strong class="text-[var(--text)]">{product.stock_qty}</strong>
          → New: <strong class={projectedQty < 0 ? 'text-rose-600' : 'text-[#D97706]'}>{projectedQty}</strong>
        </p>
      </div>
      <button
        type="button"
        aria-label="Close"
        onclick={onClose}
        class="tap-target flex items-center justify-center rounded-xl bg-[var(--bg-surface-subtle)] p-2"
      >
        <X class="h-5 w-5" />
      </button>
    </div>

    {#if errorMsg}
      <div class="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
        {errorMsg}
      </div>
    {/if}

    <!-- Segmented Type Selector -->
    <div class="mb-4 grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--bg-surface-subtle)] p-1">
      {#each [
        { id: 'restock', label: 'Restock' },
        { id: 'adjustment', label: 'Adjustment' },
        { id: 'return', label: 'Return' }
      ] as opt}
        <button
          type="button"
          onclick={() => (reason = opt.id as 'restock' | 'adjustment' | 'return')}
          class="tap-target rounded-lg py-2 text-xs font-bold transition {reason === opt.id
            ? 'bg-[#0F172A] text-white shadow-xs'
            : 'text-[var(--text-muted)]'}"
        >
          {opt.label}
        </button>
      {/each}
    </div>

    <!-- Stepper + direct input -->
    <div class="flex items-center gap-3">
      <button
        type="button"
        aria-label="Decrease quantity"
        onclick={() => bump(-1)}
        class="tap-target flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-lg font-bold active:scale-95"
      >
        <Minus class="h-5 w-5" />
      </button>

      <input
        type="number"
        aria-label="Quantity change"
        bind:value={delta}
        class="tap-target h-12 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-center text-xl font-extrabold tabular-nums outline-none focus:border-[#E59E28]"
      />

      <button
        type="button"
        aria-label="Increase quantity"
        onclick={() => bump(1)}
        class="tap-target flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-lg font-bold active:scale-95"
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
          class="tap-target rounded-xl border py-2 text-xs font-bold tabular-nums transition active:scale-95 {delta ===
          quick
            ? 'border-[#E59E28] bg-[var(--accent-amber-soft)] text-[var(--accent-amber-text)]'
            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'}"
        >
          {quick > 0 ? `+${quick}` : quick}
        </button>
      {/each}
    </div>

    <!-- Note -->
    <input
      type="text"
      bind:value={note}
      placeholder="Note (optional, e.g. Truck delivery)"
      class="tap-target mt-3 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm outline-none focus:border-[#E59E28]"
    />

    <button
      type="button"
      disabled={saving || delta === 0 || projectedQty < 0 || !onlineState.isOnline}
      onclick={handleSave}
      class="tap-target mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#E59E28] py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-[#D97706] active:scale-[0.99] disabled:opacity-50"
    >
      {#if saving}
        <Loader2 class="h-5 w-5 animate-spin" />
        <span>Updating...</span>
      {:else}
        <span>Confirm Stock Update ({delta > 0 ? `+${delta}` : delta})</span>
      {/if}
    </button>
  </div>
</div>
