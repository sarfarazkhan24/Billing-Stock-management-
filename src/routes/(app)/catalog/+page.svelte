<script lang="ts">
  import { goto } from '$app/navigation';
  import {
    Search,
    Plus,
    Minus,
    SlidersHorizontal,
    Package,
    X,
    Boxes,
    ShoppingBag,
    ArrowRight
  } from 'lucide-svelte';
  import type { ProductDTO } from '$lib/server/repositories/products.repository';
  import { formatINR } from '$lib/utils/money';
  import { formatSpecTags } from '$lib/utils/specs';
  import { cart } from '$lib/stores/cart.svelte';
  import { toast } from '$lib/stores/toast.svelte';
  import StockSheet from '$lib/components/StockSheet.svelte';

  let { data } = $props();

  let mode = $state<'browse' | 'stock' | 'bill'>('browse');
  let stockSheetProduct = $state<ProductDTO | null>(null);
  let stockSheetInitialDelta = $state(1);

  let search = $state('');
  let selectedCategoryId = $state<number | null>(null);
  let stockFilter = $state<'all' | 'in_stock' | 'low' | 'out'>('all');
  let doorsFilter = $state('');
  let gaugeFilter = $state('');
  let mirrorFilter = $state('');
  let showArchived = $state(false);
  let showMoreFilters = $state(false);

  let allProducts = $state<ProductDTO[]>(data.products);
  let loadingArchived = $state(false);
  let loadedImages = $state<Record<number, boolean>>({});

  async function toggleShowArchived() {
    showArchived = !showArchived;
    loadingArchived = true;
    try {
      const res = await fetch(`/api/products?includeArchived=${showArchived}`);
      if (res.ok) {
        const json = (await res.json()) as { products: ProductDTO[] };
        allProducts = json.products;
      }
    } finally {
      loadingArchived = false;
    }
  }

  const filteredProducts = $derived.by(() => {
    const q = search.trim().toLowerCase();
    return allProducts.filter((p) => {
      if (!showArchived && p.is_archived) return false;
      if (selectedCategoryId !== null && p.category_id !== selectedCategoryId) return false;

      if (stockFilter === 'out' && p.stock_qty > 0) return false;
      if (stockFilter === 'low' && (p.stock_qty <= 0 || p.stock_qty > p.low_stock_threshold))
        return false;
      if (stockFilter === 'in_stock' && p.stock_qty <= p.low_stock_threshold) return false;

      if (doorsFilter && p.specs.doors !== doorsFilter) return false;
      if (gaugeFilter && p.specs.gauge !== gaugeFilter) return false;
      if (mirrorFilter && p.specs.mirror !== mirrorFilter) return false;

      if (q) {
        const haystack = `${p.name} ${p.category_name} ${Object.values(p.specs).join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  });

  function stockBadge(p: ProductDTO): { label: string; cls: string } {
    if (p.stock_qty <= 0) {
      return {
        label: 'Out (0)',
        cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
      };
    }
    if (p.stock_qty <= p.low_stock_threshold) {
      return {
        label: `Low Stock: ${p.stock_qty}`,
        cls: 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber-text)]'
      };
    }
    return {
      label: `Stock: ${p.stock_qty}`,
      cls: 'bg-[var(--status-success-soft)] text-[var(--status-success-text)]'
    };
  }

  function clearSpecFilters() {
    doorsFilter = '';
    gaugeFilter = '';
    mirrorFilter = '';
    stockFilter = 'all';
  }

  function openStockModal(product: ProductDTO, initialDelta: number) {
    stockSheetInitialDelta = initialDelta;
    stockSheetProduct = product;
  }

  const activeSpecCount = $derived(
    (doorsFilter ? 1 : 0) +
      (gaugeFilter ? 1 : 0) +
      (mirrorFilter ? 1 : 0) +
      (stockFilter !== 'all' ? 1 : 0)
  );
</script>

<svelte:head>
  <title>Catalog — SAIF ENTERPRISES</title>
</svelte:head>

<!-- Dark Slate Top Header -->
<header class="bg-[#0F172A] px-4 pt-4 pb-3 text-white">
  <div class="flex items-center justify-between gap-2">
    <div>
      <h1 class="text-base font-extrabold tracking-tight">Product Catalog</h1>
      <p class="text-[11px] font-medium text-[#94A3B8] tabular-nums">
        {filteredProducts.length} Product{filteredProducts.length === 1 ? '' : 's'}
      </p>
    </div>

    <div class="flex items-center gap-2">
      <button
        type="button"
        onclick={() => (showMoreFilters = !showMoreFilters)}
        aria-label="Toggle spec filters"
        class="tap-target relative flex items-center justify-center rounded-xl bg-[#1E293B] px-3 text-[#94A3B8] hover:text-white"
      >
        <SlidersHorizontal class="h-4 w-4" />
        {#if activeSpecCount > 0}
          <span
            class="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#E59E28] text-[10px] font-bold text-[#0F172A]"
          >
            {activeSpecCount}
          </span>
        {/if}
      </button>
      <a
        href="/catalog/new"
        class="tap-target flex items-center gap-1 rounded-xl bg-[#E59E28] px-3 text-xs font-bold text-white hover:bg-[#D97706]"
      >
        <Plus class="h-4 w-4" />
        <span>Add</span>
      </a>
    </div>
  </div>
</header>

<!-- Sticky Search & Category Filter Bar -->
<div class="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface)]/95 px-3 pt-3 pb-2.5 backdrop-blur">
  <div class="relative">
    <Search
      class="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
    />
    <input
      type="search"
      bind:value={search}
      placeholder="Search steel furniture, almirahs..."
      class="tap-target w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] py-2.5 pr-3 pl-10 text-sm outline-none focus:border-[#E59E28]"
    />
  </div>

  <!-- Mode toggle + Category chips -->
  <div class="mt-2.5 flex items-center gap-2">
    <div class="inline-flex shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-0.5">
      <button
        type="button"
        onclick={() => (mode = 'browse')}
        class="rounded-lg px-2.5 py-1.5 text-xs font-bold transition {mode === 'browse'
          ? 'bg-[#0F172A] text-white'
          : 'text-[var(--text-muted)]'}"
      >
        Browse
      </button>
      <button
        type="button"
        onclick={() => (mode = 'stock')}
        class="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition {mode ===
        'stock'
          ? 'bg-[#E59E28] text-white'
          : 'text-[var(--text-muted)]'}"
      >
        <Boxes class="h-3.5 w-3.5" />
        Stock
      </button>
      <button
        type="button"
        onclick={() => (mode = 'bill')}
        class="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition {mode ===
        'bill'
          ? 'bg-emerald-600 text-white'
          : 'text-[var(--text-muted)]'}"
      >
        <ShoppingBag class="h-3.5 w-3.5" />
        Bill
      </button>
    </div>

    <div class="flex flex-1 gap-1.5 overflow-x-auto pb-0.5">
      <button
        type="button"
        onclick={() => (selectedCategoryId = null)}
        class="shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition {selectedCategoryId ===
        null
          ? 'bg-[#E59E28] text-white'
          : 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]'}"
      >
        All ({allProducts.length})
      </button>
      {#each data.categories as cat}
        <button
          type="button"
          onclick={() => (selectedCategoryId = selectedCategoryId === cat.id ? null : cat.id)}
          class="shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition {selectedCategoryId ===
          cat.id
            ? 'bg-[#E59E28] text-white'
            : 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]'}"
        >
          {cat.name}
        </button>
      {/each}
    </div>
  </div>

  <!-- Expandable spec & stock filters -->
  {#if showMoreFilters}
    <div class="mt-2.5 space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase text-[var(--text-muted)]">Filters</span>
        <div class="flex items-center gap-3">
          <label class="flex items-center gap-1.5 text-xs font-medium">
            <input
              type="checkbox"
              checked={showArchived}
              onchange={toggleShowArchived}
              class="h-4 w-4 rounded accent-[#E59E28]"
            />
            <span>Archived</span>
          </label>
          {#if activeSpecCount > 0}
            <button
              type="button"
              onclick={clearSpecFilters}
              class="flex items-center gap-1 text-xs font-semibold text-[#D97706]"
            >
              <X class="h-3.5 w-3.5" />
              Reset
            </button>
          {/if}
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2">
        <select
          aria-label="Stock status"
          bind:value={stockFilter}
          class="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2.5 py-2 text-xs font-medium"
        >
          <option value="all">Stock: All</option>
          <option value="in_stock">In Stock</option>
          <option value="low">Low Stock</option>
          <option value="out">Out of Stock</option>
        </select>

        <select
          aria-label="Doors"
          bind:value={doorsFilter}
          class="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2.5 py-2 text-xs font-medium"
        >
          <option value="">Doors: Any</option>
          <option value="1-Door">1-Door</option>
          <option value="2-Door">2-Door</option>
          <option value="3-Door">3-Door</option>
          <option value="4-Door">4-Door</option>
        </select>

        <select
          aria-label="Gauge"
          bind:value={gaugeFilter}
          class="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2.5 py-2 text-xs font-medium"
        >
          <option value="">Gauge: Any</option>
          <option value="16G">16G</option>
          <option value="18G">18G</option>
          <option value="20G">20G</option>
          <option value="22G">22G</option>
        </select>

        <select
          aria-label="Mirror"
          bind:value={mirrorFilter}
          class="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2.5 py-2 text-xs font-medium"
        >
          <option value="">Mirror: Any</option>
          <option value="Yes">With Mirror</option>
          <option value="No">No Mirror</option>
        </select>
      </div>
    </div>
  {/if}
</div>

<main class="p-3">
  {#if loadingArchived}
    <div class="grid grid-cols-2 gap-3">
      {#each Array(4) as _}
        <div class="h-60 animate-pulse rounded-2xl bg-[var(--bg-surface-subtle)]"></div>
      {/each}
    </div>
  {:else if filteredProducts.length === 0}
    <div
      class="mt-8 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-12 text-center"
    >
      <Package class="mb-2 h-10 w-10 text-[var(--text-muted)]" />
      <p class="text-sm font-semibold">No products match your filters</p>
      <a
        href="/catalog/new"
        class="tap-target mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#E59E28] px-4 py-2.5 text-sm font-bold text-white"
      >
        <Plus class="h-4 w-4" />
        Add Product
      </a>
    </div>
  {:else}
    <div class="grid grid-cols-2 gap-3">
      {#each filteredProducts as product (product.id)}
        {@const badge = stockBadge(product)}
        {@const tags = formatSpecTags(product.specs).slice(0, 2)}
        <div
          class="flex flex-col overflow-hidden rounded-2xl border bg-[var(--surface)] shadow-xs transition {mode ===
          'stock'
            ? 'border-[#E59E28]'
            : mode === 'bill'
              ? 'border-emerald-500'
              : 'border-[var(--border-subtle)]'} {product.is_archived ? 'opacity-60' : ''}"
        >
          <!-- Tappable Card Body -->
          <button
            type="button"
            onclick={() => {
              if (mode === 'stock') {
                openStockModal(product, 1);
              } else if (mode === 'bill') {
                cart.addProduct(product);
                toast.success(`Added ${product.name}`);
              } else {
                goto(`/catalog/${product.id}`);
              }
            }}
            class="flex flex-1 flex-col text-left active:opacity-90"
          >
            <!-- Thumbnail -->
            <div class="relative aspect-[4/3] w-full overflow-hidden bg-[var(--bg-surface-subtle)]">
              {#if product.thumb_key}
                {#if !loadedImages[product.id]}
                  <div class="absolute inset-0 animate-pulse bg-[var(--bg-surface-subtle)]"></div>
                {/if}
                <img
                  src={`/api/media/${product.thumb_key}`}
                  alt={product.name}
                  loading="lazy"
                  onload={() => (loadedImages[product.id] = true)}
                  class="h-full w-full object-cover"
                />
              {:else}
                <div class="flex h-full w-full items-center justify-center text-[var(--text-muted)]">
                  <Package class="h-8 w-8 opacity-40" />
                </div>
              {/if}

              <span
                class="absolute top-2 right-2 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-xs tabular-nums {badge.cls}"
              >
                {badge.label}
              </span>
            </div>

            <!-- Card Details -->
            <div class="flex flex-1 flex-col justify-between p-2.5 pb-1.5">
              <div>
                <div class="text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                  {product.category_name}
                </div>
                <h2 class="mt-0.5 line-clamp-2 text-sm font-bold leading-snug">
                  {product.name}
                </h2>
                {#if tags.length > 0}
                  <div class="mt-1 flex flex-wrap gap-1">
                    {#each tags as tag}
                      <span
                        class="rounded bg-[var(--bg-surface-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]"
                      >
                        {tag}
                      </span>
                    {/each}
                  </div>
                {/if}
              </div>

              <div class="mt-2 flex items-center justify-between">
                <span class="text-base font-extrabold tracking-tight tabular-nums">
                  {formatINR(product.base_price)}
                </span>
                {#if product.is_archived}
                  <span class="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                    Archived
                  </span>
                {:else if mode === 'bill'}
                  <span class="rounded bg-[var(--status-success-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--status-success-text)]">
                    + Bill
                  </span>
                {/if}
              </div>
            </div>
          </button>

          <!-- Inline Stock Stepper Bar -->
          {#if !product.is_archived}
            <div class="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/50 px-1.5 py-1">
              <button
                type="button"
                aria-label="Decrease stock"
                onclick={() => openStockModal(product, -1)}
                class="tap-target flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text)] hover:bg-[var(--bg-surface-subtle)] active:scale-95"
              >
                <Minus class="h-4 w-4" />
              </button>
              <span class="text-xs font-extrabold tabular-nums">{product.stock_qty}</span>
              <button
                type="button"
                aria-label="Increase stock"
                onclick={() => openStockModal(product, 1)}
                class="tap-target flex h-11 w-11 items-center justify-center rounded-xl text-[#D97706] hover:bg-[var(--accent-amber-soft)] active:scale-95"
              >
                <Plus class="h-4 w-4" />
              </button>
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</main>

{#if cart.itemCount > 0}
  <div class="fixed inset-x-0 bottom-20 z-30 mx-auto max-w-2xl px-4">
    <a
      href="/bill"
      class="tap-target flex items-center justify-between rounded-2xl bg-[#0F172A] px-4 py-3 text-white shadow-xl transition active:scale-[0.99]"
    >
      <div class="flex items-center gap-2.5">
        <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E59E28] text-[#0F172A]">
          <ShoppingBag class="h-5 w-5" />
        </div>
        <div>
          <div class="text-xs font-semibold text-[#94A3B8]">{cart.itemCount} item(s) in bill</div>
          <div class="text-base font-extrabold tabular-nums">{formatINR(cart.totals.grandTotal)}</div>
        </div>
      </div>
      <div class="flex items-center gap-1 text-sm font-bold text-[#E59E28]">
        <span>Review Bill</span>
        <ArrowRight class="h-4 w-4" />
      </div>
    </a>
  </div>
{/if}

{#if stockSheetProduct}
  <StockSheet
    product={stockSheetProduct}
    initialDelta={stockSheetInitialDelta}
    onClose={() => (stockSheetProduct = null)}
    onUpdated={(newQty) => {
      if (!stockSheetProduct) return;
      const targetId = stockSheetProduct.id;
      allProducts = allProducts.map((p) =>
        p.id === targetId ? { ...p, stock_qty: newQty } : p
      );
    }}
  />
{/if}
