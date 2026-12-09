<script lang="ts">
  import { goto } from '$app/navigation';
  import { Search, Plus, SlidersHorizontal, Package, X, Boxes, ShoppingBag, ArrowRight } from 'lucide-svelte';
  import type { ProductDTO } from '$lib/server/repositories/products.repository';
  import { formatINR } from '$lib/utils/money';
  import { formatSpecTags } from '$lib/utils/specs';
  import { cart } from '$lib/stores/cart.svelte';
  import { toast } from '$lib/stores/toast.svelte';
  import StockSheet from '$lib/components/StockSheet.svelte';

  let { data } = $props();

  let mode = $state<'browse' | 'stock' | 'bill'>('browse');
  let stockSheetProduct = $state<ProductDTO | null>(null);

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
        label: `Low (${p.stock_qty})`,
        cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
      };
    }
    return {
      label: `In Stock (${p.stock_qty})`,
      cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
    };
  }

  function clearSpecFilters() {
    doorsFilter = '';
    gaugeFilter = '';
    mirrorFilter = '';
    stockFilter = 'all';
  }

  const activeSpecCount = $derived(
    (doorsFilter ? 1 : 0) +
      (gaugeFilter ? 1 : 0) +
      (mirrorFilter ? 1 : 0) +
      (stockFilter !== 'all' ? 1 : 0)
  );
</script>

<svelte:head>
  <title>Catalog — Ellora Steel Furniture</title>
</svelte:head>

<!-- Sticky search & filter header -->
<header
  class="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/95 px-3 pt-3 pb-2.5 backdrop-blur"
>
  <div class="flex items-center gap-2">
    <div class="relative flex-1">
      <Search
        class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
      />
      <input
        type="search"
        bind:value={search}
        placeholder="Search almirahs, desks, gauge..."
        class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-3 pl-9 text-sm outline-none focus:border-sky-500"
      />
    </div>
    <button
      type="button"
      onclick={() => (showMoreFilters = !showMoreFilters)}
      aria-label="Toggle spec filters"
      class="tap-target relative flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3"
    >
      <SlidersHorizontal class="h-4 w-4" />
      {#if activeSpecCount > 0}
        <span
          class="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-sky-600 text-[10px] font-bold text-white"
        >
          {activeSpecCount}
        </span>
      {/if}
    </button>
    <a
      href="/catalog/new"
      class="tap-target flex items-center gap-1 rounded-xl bg-slate-900 px-3 text-xs font-bold text-white dark:bg-sky-500 dark:text-slate-950"
    >
      <Plus class="h-4 w-4" />
      <span>Add</span>
    </a>
  </div>

  <!-- Mode toggle + Category chips -->
  <div class="mt-2.5 flex items-center gap-2">
    <div class="inline-flex shrink-0 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-0.5">
      <button
        type="button"
        onclick={() => (mode = 'browse')}
        class="rounded-lg px-2.5 py-1 text-xs font-bold transition {mode === 'browse'
          ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
          : 'text-[var(--text-muted)]'}"
      >
        Browse
      </button>
      <button
        type="button"
        onclick={() => (mode = 'stock')}
        class="flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition {mode ===
        'stock'
          ? 'bg-amber-500 text-slate-950'
          : 'text-[var(--text-muted)]'}"
      >
        <Boxes class="h-3.5 w-3.5" />
        Stock
      </button>
      <button
        type="button"
        onclick={() => (mode = 'bill')}
        class="flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition {mode ===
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
        class="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition {selectedCategoryId ===
        null
          ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
          : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'}"
      >
        All ({allProducts.length})
      </button>
      {#each data.categories as cat}
        <button
          type="button"
          onclick={() => (selectedCategoryId = selectedCategoryId === cat.id ? null : cat.id)}
          class="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition {selectedCategoryId ===
          cat.id
            ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
            : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'}"
        >
          {cat.name}
        </button>
      {/each}
    </div>
  </div>

  <!-- Expandable spec & stock filters -->
  {#if showMoreFilters}
    <div class="mt-2 space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold text-[var(--text-muted)] uppercase">Filters</span>
        <div class="flex items-center gap-3">
          <label class="flex items-center gap-1.5 text-xs font-medium">
            <input
              type="checkbox"
              checked={showArchived}
              onchange={toggleShowArchived}
              class="h-4 w-4 rounded"
            />
            <span>Show Archived</span>
          </label>
          {#if activeSpecCount > 0}
            <button
              type="button"
              onclick={clearSpecFilters}
              class="flex items-center gap-1 text-xs font-semibold text-sky-600"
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
          class="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs font-medium"
        >
          <option value="all">Stock: All</option>
          <option value="in_stock">In Stock</option>
          <option value="low">Low Stock</option>
          <option value="out">Out of Stock</option>
        </select>

        <select
          aria-label="Doors"
          bind:value={doorsFilter}
          class="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs font-medium"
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
          class="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs font-medium"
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
          class="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs font-medium"
        >
          <option value="">Mirror: Any</option>
          <option value="Yes">With Mirror</option>
          <option value="No">No Mirror</option>
        </select>
      </div>
    </div>
  {/if}
</header>

<main class="p-3">
  {#if loadingArchived}
    <div class="grid grid-cols-2 gap-3">
      {#each Array(4) as _}
        <div class="h-60 animate-pulse rounded-2xl bg-[var(--surface-muted)]"></div>
      {/each}
    </div>
  {:else if filteredProducts.length === 0}
    <div
      class="mt-8 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-12 text-center"
    >
      <Package class="mb-2 h-10 w-10 text-[var(--text-muted)]" />
      <p class="text-sm font-semibold">No products match your filters</p>
      <a
        href="/catalog/new"
        class="tap-target mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white dark:bg-sky-500 dark:text-slate-950"
      >
        <Plus class="h-4 w-4" />
        Add Product
      </a>
    </div>
  {:else}
    <div class="grid grid-cols-2 gap-3">
      {#each filteredProducts as product (product.id)}
        {@const badge = stockBadge(product)}
        {@const tags = formatSpecTags(product.specs).slice(0, 3)}
        <button
          type="button"
          onclick={() => {
            if (mode === 'stock') {
              stockSheetProduct = product;
            } else if (mode === 'bill') {
              cart.addProduct(product);
              toast.success(`Added ${product.name}`);
            } else {
              goto(`/catalog/${product.id}`);
            }
          }}
          class="flex flex-col overflow-hidden rounded-2xl border bg-[var(--surface)] text-left shadow-xs transition active:scale-[0.98] {mode ===
          'stock'
            ? 'border-amber-400/70'
            : mode === 'bill'
              ? 'border-emerald-500/70'
              : 'border-[var(--border)]'} {product.is_archived ? 'opacity-60' : ''}"
        >
          <!-- Thumbnail -->
          <div class="relative aspect-[4/3] w-full overflow-hidden bg-[var(--surface-muted)]">
            {#if product.thumb_key}
              {#if !loadedImages[product.id]}
                <div class="absolute inset-0 animate-pulse bg-[var(--surface-muted)]"></div>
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
              class="absolute top-2 right-2 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-xs {badge.cls}"
            >
              {badge.label}
            </span>
          </div>

          <!-- Card Body -->
          <div class="flex flex-1 flex-col justify-between p-2.5">
            <div>
              <div class="text-[10px] font-semibold tracking-wide text-[var(--text-muted)] uppercase">
                {product.category_name}
              </div>
              <h2 class="mt-0.5 line-clamp-2 text-sm leading-snug font-bold">
                {product.name}
              </h2>

              {#if tags.length > 0}
                <div class="mt-1.5 flex flex-wrap gap-1">
                  {#each tags as tag}
                    <span
                      class="rounded-md bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]"
                    >
                      {tag}
                    </span>
                  {/each}
                </div>
              {/if}
            </div>

            <div class="mt-2 flex items-center justify-between pt-1">
              <span class="text-base font-extrabold tracking-tight">
                {formatINR(product.base_price)}
              </span>
              {#if product.is_archived}
                <span class="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                  Archived
                </span>
              {:else if mode === 'stock'}
                <span class="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                  Tap +/-
                </span>
              {:else if mode === 'bill'}
                <span class="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                  + Add
                </span>
              {/if}
            </div>
          </div>
        </button>
      {/each}
    </div>
  {/if}
</main>

{#if cart.itemCount > 0}
  <div class="fixed inset-x-0 bottom-20 z-30 mx-auto max-w-2xl px-4">
    <a
      href="/bill"
      class="tap-target flex items-center justify-between rounded-2xl bg-emerald-600 px-4 py-3 text-white shadow-xl transition active:scale-[0.99]"
    >
      <div class="flex items-center gap-2.5">
        <ShoppingBag class="h-5 w-5" />
        <div>
          <div class="text-xs font-semibold opacity-90">{cart.itemCount} item(s) in bill</div>
          <div class="text-base font-extrabold">{formatINR(cart.totals.grandTotal)}</div>
        </div>
      </div>
      <div class="flex items-center gap-1 text-sm font-bold">
        <span>Review Bill</span>
        <ArrowRight class="h-4 w-4" />
      </div>
    </a>
  </div>
{/if}

{#if stockSheetProduct}
  <StockSheet
    product={stockSheetProduct}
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
