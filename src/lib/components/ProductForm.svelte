<script lang="ts">
  import { goto } from '$app/navigation';
  import { Camera, ImagePlus, Loader2 } from 'lucide-svelte';
  import type { CategoryDTO, ProductDTO } from '$lib/server/repositories/products.repository';
  import { paiseToRupeesInput, rupeesToPaise } from '$lib/utils/money';
  import { isAlmirahCategory } from '$lib/utils/specs';
  import { compressAndUploadProductImage } from '$lib/utils/imageUpload';
  import { onlineState } from '$lib/stores/online.svelte';
  import { toast } from '$lib/stores/toast.svelte';

  interface Props {
    categories: CategoryDTO[];
    product?: ProductDTO;
    defaultLowStock?: number;
  }

  let { categories, product, defaultLowStock = 2 }: Props = $props();

  const isEdit = $derived(Boolean(product));

  let categoryId = $state(product?.category_id ?? categories[0]?.id ?? 1);
  let name = $state(product?.name ?? '');
  let priceRupees = $state(product ? paiseToRupeesInput(product.base_price) : '');
  let stockQty = $state(product ? String(product.stock_qty) : '0');
  let lowStockThreshold = $state(
    product ? String(product.low_stock_threshold) : String(defaultLowStock)
  );

  // Almirah specs
  let doors = $state(product?.specs.doors ?? '2-Door');
  let gauge = $state(product?.specs.gauge ?? '20G');
  let mirror = $state(product?.specs.mirror ?? 'No');
  let color = $state(product?.specs.color ?? '');

  // General specs
  let dimensions = $state(product?.specs.dimensions ?? '');
  let material = $state(product?.specs.material ?? '');
  let seatingCapacity = $state(product?.specs.seating_capacity ?? '');

  let imageKey = $state<string | null>(product?.image_key ?? null);
  let thumbKey = $state<string | null>(product?.thumb_key ?? null);
  let selectedFile = $state<File | null>(null);
  let previewUrl = $state<string | null>(
    product?.image_key ? `/api/media/${product.image_key}` : null
  );

  let saving = $state(false);
  let errorMsg = $state('');

  const selectedCategory = $derived(categories.find((c) => c.id === categoryId));
  const showAlmirahSpecs = $derived(isAlmirahCategory(selectedCategory?.name));

  function handleFileChange(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    selectedFile = file;
    previewUrl = URL.createObjectURL(file);
  }

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    if (!onlineState.isOnline) {
      toast.error('Cannot save while offline');
      return;
    }

    errorMsg = '';
    const basePricePaise = rupeesToPaise(priceRupees);
    if (basePricePaise < 0 || !Number.isFinite(basePricePaise)) {
      errorMsg = 'Enter a valid price';
      return;
    }

    saving = true;
    try {
      if (selectedFile) {
        const uploaded = await compressAndUploadProductImage(selectedFile);
        imageKey = uploaded.image_key;
        thumbKey = uploaded.thumb_key;
      }

      const specs: Record<string, string> = showAlmirahSpecs
        ? { doors, gauge, mirror, color }
        : { dimensions, material, seating_capacity: seatingCapacity };

      const payload = {
        category_id: Number(categoryId),
        name: name.trim(),
        base_price: basePricePaise,
        ...(isEdit ? {} : { stock_qty: Math.max(0, Number.parseInt(stockQty || '0', 10) || 0) }),
        low_stock_threshold: Math.max(0, Number.parseInt(lowStockThreshold || '2', 10) || 0),
        specs,
        image_key: imageKey,
        thumb_key: thumbKey
      };

      const url = isEdit && product ? `/api/products/${product.id}` : '/api/products';
      const method = isEdit ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = (await res.json()) as { product?: ProductDTO; error?: string };
      if (!res.ok) {
        errorMsg = data.error ?? 'Failed to save product';
        return;
      }

      toast.success(isEdit ? 'Product updated' : 'Product added');
      await goto('/catalog', { invalidateAll: true });
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : 'Something went wrong';
    } finally {
      saving = false;
    }
  }
</script>

<form method="post" onsubmit={handleSubmit} class="space-y-5">
  {#if errorMsg}
    <div
      role="alert"
      class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
    >
      {errorMsg}
    </div>
  {/if}

  <!-- Photo capture / gallery -->
  <div class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
    <span class="mb-2 block text-sm font-semibold">Product Photo</span>
    <div class="flex items-center gap-4">
      <div
        class="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]"
      >
        {#if previewUrl}
          <img src={previewUrl} alt="Product preview" class="h-full w-full object-cover" />
        {:else}
          <ImagePlus class="h-8 w-8 text-[var(--text-muted)]" />
        {/if}
      </div>

      <div class="flex flex-1 flex-col gap-2">
        <label
          class="tap-target flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white dark:bg-sky-500 dark:text-slate-950"
        >
          <Camera class="h-4 w-4" />
          <span>{previewUrl ? 'Change Photo' : 'Camera / Gallery'}</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onchange={handleFileChange}
            class="sr-only"
          />
        </label>
        <p class="text-xs text-[var(--text-muted)]">
          Auto-compressed to WebP (~800px + 200px thumb)
        </p>
      </div>
    </div>
  </div>

  <!-- Core details -->
  <div class="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
    <div>
      <label for="category" class="mb-1.5 block text-sm font-semibold">Category</label>
      <select
        id="category"
        bind:value={categoryId}
        class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 text-base outline-none focus:border-sky-500"
      >
        {#each categories as cat}
          <option value={cat.id}>{cat.name}</option>
        {/each}
      </select>
    </div>

    <div>
      <label for="prod-name" class="mb-1.5 block text-sm font-semibold">Product Name</label>
      <input
        id="prod-name"
        type="text"
        required
        bind:value={name}
        placeholder="e.g. Maharaja 2-Door Almirah 78x36"
        class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 text-base outline-none focus:border-sky-500"
      />
    </div>

    <div class="grid grid-cols-2 gap-3">
      <div>
        <label for="base-price" class="mb-1.5 block text-sm font-semibold">Base Price (₹)</label>
        <input
          id="base-price"
          type="number"
          step="0.01"
          min="0"
          required
          bind:value={priceRupees}
          placeholder="16500"
          class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 text-base outline-none focus:border-sky-500"
        />
      </div>

      <div>
        <label for="low-thresh" class="mb-1.5 block text-sm font-semibold">Low Stock Alert</label>
        <input
          id="low-thresh"
          type="number"
          min="0"
          required
          bind:value={lowStockThreshold}
          class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 text-base outline-none focus:border-sky-500"
        />
      </div>
    </div>

    {#if !isEdit}
      <div>
        <label for="stock-qty" class="mb-1.5 block text-sm font-semibold">Opening Stock Qty</label>
        <input
          id="stock-qty"
          type="number"
          min="0"
          required
          bind:value={stockQty}
          class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 text-base outline-none focus:border-sky-500"
        />
      </div>
    {/if}
  </div>

  <!-- Adaptive Specifications -->
  <div class="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
    <h2 class="text-sm font-bold tracking-wide text-[var(--text-muted)] uppercase">
      {showAlmirahSpecs ? 'Almirah Specifications' : 'Item Specifications'}
    </h2>

    {#if showAlmirahSpecs}
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label for="spec-doors" class="mb-1.5 block text-sm font-semibold">Doors</label>
          <select
            id="spec-doors"
            bind:value={doors}
            class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-3 text-base"
          >
            <option value="1-Door">1-Door</option>
            <option value="2-Door">2-Door</option>
            <option value="3-Door">3-Door</option>
            <option value="4-Door">4-Door</option>
          </select>
        </div>

        <div>
          <label for="spec-gauge" class="mb-1.5 block text-sm font-semibold">Steel Gauge</label>
          <select
            id="spec-gauge"
            bind:value={gauge}
            class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-3 text-base"
          >
            <option value="16G">16G (Extra Heavy)</option>
            <option value="18G">18G (Heavy)</option>
            <option value="20G">20G (Standard)</option>
            <option value="22G">22G (Light)</option>
          </select>
        </div>

        <div>
          <label for="spec-mirror" class="mb-1.5 block text-sm font-semibold">Mirror</label>
          <select
            id="spec-mirror"
            bind:value={mirror}
            class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-3 text-base"
          >
            <option value="Yes">Yes</option>
            <option value="No">No</option>
          </select>
        </div>

        <div>
          <label for="spec-color" class="mb-1.5 block text-sm font-semibold">Color / Finish</label>
          <input
            id="spec-color"
            type="text"
            bind:value={color}
            placeholder="e.g. Teak Brown"
            class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 text-base"
          />
        </div>
      </div>
    {:else}
      <div class="space-y-3">
        <div>
          <label for="spec-dims" class="mb-1.5 block text-sm font-semibold">Dimensions</label>
          <input
            id="spec-dims"
            type="text"
            bind:value={dimensions}
            placeholder="e.g. 42x16x30 in"
            class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 text-base"
          />
        </div>
        <div>
          <label for="spec-mat" class="mb-1.5 block text-sm font-semibold">Material</label>
          <input
            id="spec-mat"
            type="text"
            bind:value={material}
            placeholder="e.g. 18G CR Pipe + Pre-lam"
            class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 text-base"
          />
        </div>
        <div>
          <label for="spec-seat" class="mb-1.5 block text-sm font-semibold">Seating / Capacity</label>
          <input
            id="spec-seat"
            type="text"
            bind:value={seatingCapacity}
            placeholder="e.g. 2 Students"
            class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 text-base"
          />
        </div>
      </div>
    {/if}
  </div>

  <button
    type="submit"
    disabled={saving || !onlineState.isOnline}
    class="tap-target flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-4 text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950"
  >
    {#if saving}
      <Loader2 class="h-5 w-5 animate-spin" />
      <span>Saving...</span>
    {:else}
      <span>{isEdit ? 'Save Changes' : 'Add Product'}</span>
    {/if}
  </button>
</form>
