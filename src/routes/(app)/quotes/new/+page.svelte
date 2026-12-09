<script lang="ts">
  import { goto } from '$app/navigation';
  import { ArrowLeft, Plus, Minus, Trash2, Search, Loader2, X } from 'lucide-svelte';
  import { formatINR, paiseToRupeesInput, rupeesToPaise } from '$lib/utils/money';
  import { calculateDocumentTotals, calculateLineTotal } from '$lib/utils/billing';
  import { formatSpecSummary } from '$lib/utils/specs';
  import { onlineState } from '$lib/stores/online.svelte';
  import { toast } from '$lib/stores/toast.svelte';
  import type { CustomerDTO } from '$lib/server/repositories/customers.repository';
  import type { ProductDTO } from '$lib/server/repositories/products.repository';

  let { data } = $props();

  interface QuoteDraftItem {
    uid: string;
    product_id: number | null;
    description: string;
    spec_text: string;
    qty: number;
    unit_price: number;
    discount: number;
  }

  let uidCounter = 1;
  let items = $state<QuoteDraftItem[]>([]);
  let gstEnabled = $state(true);
  let gstRateBp = $state(data.defaultGstRateBp);
  let overallDiscountRupees = $state('');
  let status = $state<'draft' | 'sent' | 'approved'>('sent');
  let validUntil = $state('');
  let notes = $state('');

  let phone = $state('');
  let name = $state('');
  let firm = $state('');
  let address = $state('');
  let suggestions = $state<CustomerDTO[]>([]);
  let lookupTimer: ReturnType<typeof setTimeout> | null = null;

  // Pickers
  let showCatalogPicker = $state(false);
  let catalogSearch = $state('');
  let showCustomForm = $state(false);
  let customDesc = $state('');
  let customSpec = $state('');
  let customQty = $state(1);
  let customPrice = $state('');

  let saving = $state(false);

  const totals = $derived(
    calculateDocumentTotals({
      items: items.map((i) => ({ qty: i.qty, unitPrice: i.unit_price, discount: i.discount })),
      overallDiscountPaise: rupeesToPaise(overallDiscountRupees || '0'),
      gstEnabled,
      gstRateBp
    })
  );

  const filteredProducts = $derived.by(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return data.products;
    return data.products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.category_name.toLowerCase().includes(q)
    );
  });

  function addCatalogProduct(p: ProductDTO) {
    items = [
      ...items,
      {
        uid: `qp-${uidCounter++}`,
        product_id: p.id,
        description: p.name,
        spec_text: formatSpecSummary(p.specs),
        qty: 1,
        unit_price: p.base_price,
        discount: 0
      }
    ];
    toast.success(`Added ${p.name}`);
  }

  function addCustomItem() {
    if (!customDesc.trim()) {
      toast.error('Description required');
      return;
    }
    items = [
      ...items,
      {
        uid: `qc-${uidCounter++}`,
        product_id: null,
        description: customDesc.trim(),
        spec_text: customSpec.trim(),
        qty: Math.max(1, customQty),
        unit_price: rupeesToPaise(customPrice || '0'),
        discount: 0
      }
    ];
    customDesc = '';
    customSpec = '';
    customQty = 1;
    customPrice = '';
    showCustomForm = false;
  }

  function handlePhoneInput(val: string) {
    phone = val;
    if (lookupTimer) clearTimeout(lookupTimer);
    if (val.trim().length < 3) {
      suggestions = [];
      return;
    }
    lookupTimer = setTimeout(async () => {
      const res = await fetch(`/api/customers?q=${encodeURIComponent(val.trim())}`);
      if (res.ok) {
        const json = (await res.json()) as { customers: CustomerDTO[] };
        suggestions = json.customers;
        const exact = json.customers.find((c) => c.phone === val.trim());
        if (exact) {
          name = exact.name;
          firm = exact.firm_name ?? '';
          address = exact.address ?? '';
          suggestions = [];
        }
      }
    }, 250);
  }

  async function handleSave(e: SubmitEvent) {
    e.preventDefault();
    if (!onlineState.isOnline) {
      toast.error('Cannot save quotation while offline');
      return;
    }
    if (items.length === 0) {
      toast.error('Add at least one item');
      return;
    }
    if (!phone.trim() || !name.trim()) {
      toast.error('Customer phone and name are required');
      return;
    }

    saving = true;
    try {
      const res = await fetch('/api/quotations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: {
            phone: phone.trim(),
            name: name.trim(),
            firm_name: firm.trim() || undefined,
            address: address.trim() || undefined
          },
          items: items.map((i) => ({
            product_id: i.product_id,
            description: i.description,
            spec_text: i.spec_text,
            qty: i.qty,
            unit_price: i.unit_price,
            discount: i.discount
          })),
          status,
          gst_enabled: gstEnabled,
          gst_rate_bp: gstRateBp,
          discount_total: rupeesToPaise(overallDiscountRupees || '0'),
          valid_until: validUntil || undefined,
          notes: notes.trim() || undefined
        })
      });

      const json = (await res.json()) as { quotation?: { id: number; number: string }; error?: string };
      if (!res.ok || !json.quotation) {
        toast.error(json.error ?? 'Failed to save quotation');
        return;
      }

      toast.success(`Quotation ${json.quotation.number} created`);
      await goto(`/quotes/${json.quotation.id}`, { invalidateAll: true });
    } finally {
      saving = false;
    }
  }
</script>

<svelte:head>
  <title>New Quotation — Ellora</title>
</svelte:head>

<header class="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
  <div class="flex items-center gap-2">
    <a href="/quotes" aria-label="Back to quotes" class="tap-target flex items-center justify-center rounded-xl p-2">
      <ArrowLeft class="h-5 w-5" />
    </a>
    <h1 class="text-lg font-bold">New Quotation</h1>
  </div>

  <div class="flex gap-2">
    <button
      type="button"
      onclick={() => (showCatalogPicker = true)}
      class="tap-target rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-bold"
    >
      + Catalog
    </button>
    <button
      type="button"
      onclick={() => (showCustomForm = !showCustomForm)}
      class="tap-target rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white dark:bg-sky-500 dark:text-slate-950"
    >
      + Custom
    </button>
  </div>
</header>

<main class="space-y-4 p-4">
  {#if showCustomForm}
    <div class="space-y-3 rounded-2xl border border-sky-300 bg-[var(--surface)] p-4">
      <h2 class="text-sm font-bold">Add Custom / Made-to-Order Item</h2>
      <input
        type="text"
        bind:value={customDesc}
        placeholder="Description (e.g. Custom 18G School Desk)"
        class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm"
      />
      <input
        type="text"
        bind:value={customSpec}
        placeholder="Dimensions / Gauge / Specs"
        class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm"
      />
      <div class="grid grid-cols-2 gap-2">
        <input
          type="number"
          min="1"
          bind:value={customQty}
          placeholder="Qty"
          class="tap-target rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm"
        />
        <input
          type="number"
          step="0.01"
          min="0"
          bind:value={customPrice}
          placeholder="Est. Rate (₹)"
          class="tap-target rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm"
        />
      </div>
      <div class="flex gap-2">
        <button type="button" onclick={addCustomItem} class="tap-target flex-1 rounded-xl bg-sky-600 py-2.5 text-sm font-bold text-white">
          Add Item
        </button>
        <button type="button" onclick={() => (showCustomForm = false)} class="tap-target rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm">
          Cancel
        </button>
      </div>
    </div>
  {/if}

  <form method="post" onsubmit={handleSave} class="space-y-4">
    <!-- Items -->
    {#if items.length === 0}
      <div class="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-6 text-center text-sm text-[var(--text-muted)]">
        Tap <strong>+ Catalog</strong> or <strong>+ Custom</strong> to add items to this quotation.
      </div>
    {:else}
      <div class="space-y-2.5">
        {#each items as item (item.uid)}
          <div class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="font-bold">{item.description}</div>
                {#if item.spec_text}
                  <div class="text-xs text-[var(--text-muted)]">{item.spec_text}</div>
                {/if}
              </div>
              <button
                type="button"
                onclick={() => (items = items.filter((x) => x.uid !== item.uid))}
                class="p-1 text-rose-600"
              >
                <Trash2 class="h-4 w-4" />
              </button>
            </div>

            <div class="mt-3 grid grid-cols-3 items-center gap-2">
              <div class="flex items-center rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                <button type="button" onclick={() => (item.qty = Math.max(1, item.qty - 1))} class="tap-target flex w-9 items-center justify-center">
                  <Minus class="h-4 w-4" />
                </button>
                <input type="number" min="1" bind:value={item.qty} class="w-full bg-transparent text-center text-sm font-bold" />
                <button type="button" onclick={() => (item.qty += 1)} class="tap-target flex w-9 items-center justify-center">
                  <Plus class="h-4 w-4" />
                </button>
              </div>
              <input
                type="number"
                step="0.01"
                value={paiseToRupeesInput(item.unit_price)}
                onchange={(e) => (item.unit_price = rupeesToPaise((e.currentTarget as HTMLInputElement).value))}
                class="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-2 text-sm font-semibold"
              />
              <div class="text-right text-sm font-extrabold">
                {formatINR(calculateLineTotal(item.qty, item.unit_price, item.discount))}
              </div>
            </div>
          </div>
        {/each}
      </div>
    {/if}

    <!-- GST & Totals -->
    <section class="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div class="flex items-center justify-between">
        <span class="text-sm font-bold">Include GST ({(gstRateBp / 100).toFixed(0)}%)</span>
        <input type="checkbox" bind:checked={gstEnabled} class="h-6 w-6 rounded accent-slate-900" />
      </div>
      <div class="flex items-center justify-between">
        <span class="text-sm">Overall Discount (₹)</span>
        <input
          type="number"
          step="0.01"
          min="0"
          bind:value={overallDiscountRupees}
          placeholder="0"
          class="w-28 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-right text-sm font-bold"
        />
      </div>
      <div class="flex justify-between border-t border-[var(--border)] pt-2 text-lg font-extrabold">
        <span>Estimated Total</span>
        <span>{formatINR(totals.grandTotal)}</span>
      </div>
    </section>

    <!-- Customer -->
    <section class="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <h2 class="text-sm font-bold uppercase text-[var(--text-muted)]">Customer</h2>
      <input
        type="tel"
        required
        value={phone}
        oninput={(e) => handlePhoneInput((e.currentTarget as HTMLInputElement).value)}
        placeholder="Mobile Number *"
        class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-base"
      />
      {#if suggestions.length > 0}
        <div class="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--bg)]">
          {#each suggestions as sug}
            <button
              type="button"
              onclick={() => {
                phone = sug.phone;
                name = sug.name;
                firm = sug.firm_name ?? '';
                address = sug.address ?? '';
                suggestions = [];
              }}
              class="flex w-full justify-between px-3 py-2 text-left text-xs"
            >
              <span class="font-bold">{sug.name}</span>
              <span>{sug.phone}</span>
            </button>
          {/each}
        </div>
      {/if}
      <input type="text" required bind:value={name} placeholder="Customer Name *" class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm" />
      <div class="grid grid-cols-2 gap-2">
        <input type="text" bind:value={firm} placeholder="Firm / School" class="tap-target rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm" />
        <input type="text" bind:value={address} placeholder="Address" class="tap-target rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm" />
      </div>
    </section>

    <!-- Quote meta -->
    <section class="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div class="grid grid-cols-2 gap-2">
        <div>
          <label for="qt-status" class="mb-1 block text-xs font-semibold">Status</label>
          <select id="qt-status" bind:value={status} class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm font-semibold">
            <option value="draft">Draft</option>
            <option value="sent">Sent</option>
            <option value="approved">Approved</option>
          </select>
        </div>
        <div>
          <label for="qt-valid" class="mb-1 block text-xs font-semibold">Valid Until</label>
          <input id="qt-valid" type="date" bind:value={validUntil} class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm" />
        </div>
      </div>
      <textarea
        rows="2"
        bind:value={notes}
        placeholder="Notes / Delivery timeline (optional)"
        class="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm"
      ></textarea>
    </section>

    <button
      type="submit"
      disabled={saving || !onlineState.isOnline}
      class="tap-target flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 py-4 text-base font-extrabold text-white dark:bg-sky-500 dark:text-slate-950"
    >
      {#if saving}
        <Loader2 class="h-5 w-5 animate-spin" />
        <span>Saving Quotation...</span>
      {:else}
        <span>Save Quotation • {formatINR(totals.grandTotal)}</span>
      {/if}
    </button>
  </form>
</main>

<!-- Catalog Picker Modal -->
{#if showCatalogPicker}
  <div class="fixed inset-0 z-50 flex items-end justify-center bg-black/50" role="dialog" aria-modal="true">
    <div class="pb-safe flex max-h-[80dvh] w-full max-w-2xl flex-col rounded-t-3xl bg-[var(--surface)] p-4">
      <div class="mb-3 flex items-center justify-between">
        <h2 class="text-base font-bold">Pick from Catalog</h2>
        <button type="button" onclick={() => (showCatalogPicker = false)} class="tap-target rounded-xl bg-[var(--surface-muted)] p-2">
          <X class="h-5 w-5" />
        </button>
      </div>
      <div class="relative mb-3">
        <Search class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
        <input
          type="search"
          bind:value={catalogSearch}
          placeholder="Search products..."
          class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2.5 pr-3 pl-9 text-sm"
        />
      </div>
      <div class="flex-1 space-y-2 overflow-y-auto">
        {#each filteredProducts as prod (prod.id)}
          <button
            type="button"
            onclick={() => {
              addCatalogProduct(prod);
              showCatalogPicker = false;
            }}
            class="tap-target flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-left"
          >
            <div>
              <div class="text-sm font-bold">{prod.name}</div>
              <div class="text-xs text-[var(--text-muted)]">{prod.category_name}</div>
            </div>
            <div class="text-sm font-extrabold">{formatINR(prod.base_price)}</div>
          </button>
        {/each}
      </div>
    </div>
  </div>
{/if}
