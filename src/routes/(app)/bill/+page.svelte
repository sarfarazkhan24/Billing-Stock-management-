  <script lang="ts">
  import {
    Plus,
    Minus,
    Trash2,
    AlertTriangle,
    UserSearch,
    CheckCircle2,
    Loader2,
    ShoppingBag,
    Download,
    Printer,
    Share2,
    MessageCircle
  } from 'lucide-svelte';
  import { cart } from '$lib/stores/cart.svelte';
  import { formatINR, paiseToRupeesInput, rupeesToPaise } from '$lib/utils/money';
  import { onlineState } from '$lib/stores/online.svelte';
  import { toast } from '$lib/stores/toast.svelte';
  import { generateInvoicePdfFromApi } from '$lib/pdf/mappers';
  import {
    downloadPdfBlob,
    fetchPublicDocLink,
    openWhatsAppChat,
    printPdfBlob,
    sharePdfOrWhatsApp
  } from '$lib/utils/share';
  import type { CustomerDTO } from '$lib/server/repositories/customers.repository';

  let { data } = $props();

  $effect(() => {
    if (cart.items.length === 0 && cart.gstRateBp !== data.defaultGstRateBp) {
      cart.gstRateBp = data.defaultGstRateBp;
    }
  });

  // Ad-hoc custom item form
  let showCustomForm = $state(false);
  let customDesc = $state('');
  let customSpec = $state('');
  let customQty = $state(1);
  let customPrice = $state('');

  // Overall discount input (in rupees)
  let overallDiscountRupees = $state(
    cart.overallDiscount > 0 ? paiseToRupeesInput(cart.overallDiscount) : ''
  );

  // Payment
  let paymentMode = $state<'cash' | 'upi' | 'bank'>('cash');
  let paymentStatus = $state<'paid' | 'partial' | 'pending'>('paid');
  let advanceRupees = $state('');
  let paymentNote = $state('');

  // Customer auto-lookup
  let customerSuggestions = $state<CustomerDTO[]>([]);
  let lookupTimer: ReturnType<typeof setTimeout> | null = null;

  // Checkout state
  let submitting = $state(false);
  let pdfBusy = $state(false);
  let idempotencyKey = $state(crypto.randomUUID());
  let createdInvoice = $state<{
    id: number;
    number: string;
    grand_total: number;
    payment_status: string;
  } | null>(null);

  async function downloadCreatedPdf() {
    if (!createdInvoice) return;
    pdfBusy = true;
    try {
      const pdf = await generateInvoicePdfFromApi(createdInvoice.id, data.firm);
      downloadPdfBlob(pdf.blob, pdf.filename);
      toast.success(`Downloaded ${pdf.filename}`);
    } catch {
      toast.error('Failed to generate PDF');
    } finally {
      pdfBusy = false;
    }
  }

  async function printCreatedPdf() {
    if (!createdInvoice) return;
    pdfBusy = true;
    try {
      const pdf = await generateInvoicePdfFromApi(createdInvoice.id, data.firm);
      printPdfBlob(pdf.blob);
    } catch {
      toast.error('Failed to prepare print view');
    } finally {
      pdfBusy = false;
    }
  }

  async function shareCreatedPdf() {
    if (!createdInvoice) return;
    pdfBusy = true;
    try {
      const pdf = await generateInvoicePdfFromApi(createdInvoice.id, data.firm);
      await sharePdfOrWhatsApp({
        blob: pdf.blob,
        filename: pdf.filename,
        title: `${createdInvoice.number} — ${data.firm.firm_name}`,
        phone: pdf.phone,
        summaryText: pdf.summaryText
      });
    } catch {
      toast.error('Share cancelled or failed');
    } finally {
      pdfBusy = false;
    }
  }

  async function openCreatedWhatsApp() {
    if (!createdInvoice) return;
    pdfBusy = true;
    try {
      const [pdf, shareUrl] = await Promise.all([
        generateInvoicePdfFromApi(createdInvoice.id, data.firm),
        fetchPublicDocLink('invoice', createdInvoice.id)
      ]);
      const msg = shareUrl ? `${pdf.summaryText}\n\nDownload PDF: ${shareUrl}` : pdf.summaryText;
      if (!openWhatsAppChat(pdf.phone, msg)) {
        toast.error('Customer phone number missing');
      }
    } catch {
      toast.error('Failed to prepare WhatsApp message');
    } finally {
      pdfBusy = false;
    }
  }

  function handlePhoneInput(val: string) {
    cart.customerPhone = val;
    if (lookupTimer) clearTimeout(lookupTimer);
    const trimmed = val.trim();
    if (trimmed.length < 3) {
      customerSuggestions = [];
      return;
    }
    lookupTimer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/customers?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const json = (await res.json()) as { customers: CustomerDTO[] };
          customerSuggestions = json.customers;
          const exact = json.customers.find((c) => c.phone === trimmed);
          if (exact) {
            selectCustomer(exact);
          }
        }
      } catch {
        // ignore offline lookup errors
      }
    }, 250);
  }

  function selectCustomer(c: CustomerDTO) {
    cart.customerPhone = c.phone;
    cart.customerName = c.name;
    cart.customerFirm = c.firm_name ?? '';
    cart.customerAddress = c.address ?? '';
    customerSuggestions = [];
  }

  function addCustomItem() {
    if (!customDesc.trim()) {
      toast.error('Enter item description');
      return;
    }
    cart.addCustomItem({
      description: customDesc.trim(),
      spec_text: customSpec.trim(),
      qty: Math.max(1, customQty),
      unit_price: rupeesToPaise(customPrice || '0')
    });
    customDesc = '';
    customSpec = '';
    customQty = 1;
    customPrice = '';
    showCustomForm = false;
    toast.success('Custom item added');
  }

  async function handleCheckout(e: SubmitEvent) {
    e.preventDefault();
    if (!onlineState.isOnline) {
      toast.error('Cannot complete billing while offline');
      return;
    }
    if (cart.items.length === 0) {
      toast.error('Add at least one item');
      return;
    }
    if (!cart.customerPhone.trim() || !cart.customerName.trim()) {
      toast.error('Customer phone and name are required');
      return;
    }
    if (submitting) return;

    submitting = true;
    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotency_key: idempotencyKey,
          quotation_id: cart.quotationId,
          customer: {
            phone: cart.customerPhone.trim(),
            name: cart.customerName.trim(),
            firm_name: cart.customerFirm.trim() || undefined,
            address: cart.customerAddress.trim() || undefined
          },
          items: cart.items.map((i) => ({
            product_id: i.product_id,
            description: i.description,
            spec_text: i.spec_text,
            qty: i.qty,
            unit_price: i.unit_price,
            discount: i.discount
          })),
          gst_enabled: cart.gstEnabled,
          gst_rate_bp: cart.gstRateBp,
          discount_total: cart.overallDiscount,
          payment_mode: paymentMode,
          payment_status: paymentStatus,
          amount_paid: paymentStatus === 'partial' ? rupeesToPaise(advanceRupees || '0') : 0,
          payment_note: paymentNote.trim() || undefined
        })
      });

      const data = (await res.json()) as {
        invoice?: { id: number; number: string; grand_total: number; payment_status: string };
        error?: string;
      };

      if (!res.ok || !data.invoice) {
        toast.error(data.error ?? 'Checkout failed');
        return;
      }

      createdInvoice = data.invoice;
      cart.clear();
      overallDiscountRupees = '';
      advanceRupees = '';
      paymentNote = '';
      idempotencyKey = crypto.randomUUID();
      toast.success(`Invoice ${data.invoice.number} saved!`);
    } catch {
      toast.error('Network error during checkout');
    } finally {
      submitting = false;
    }
  }
</script>

<svelte:head>
  <title>Quick POS Billing — SAIF ENTERPRISES</title>
</svelte:head>

<header class="sticky top-0 z-30 flex items-center justify-between bg-[#0F172A] px-4 py-3 text-white">
  <div>
    <h1 class="text-base font-extrabold tracking-tight">Quick POS Billing</h1>
    {#if cart.quotationId}
      <p class="text-[11px] font-semibold text-[#E59E28]">Converting Quotation #{cart.quotationId}</p>
    {:else}
      <p class="text-[11px] font-medium text-[#94A3B8]">SAIF ENTERPRISES</p>
    {/if}
  </div>
  <div class="flex items-center gap-2">
    <a
      href="/catalog"
      class="tap-target flex items-center rounded-xl bg-[#1E293B] px-3 py-2 text-xs font-bold text-white"
    >
      + Catalog
    </a>
    <button
      type="button"
      onclick={() => (showCustomForm = !showCustomForm)}
      class="tap-target flex items-center rounded-xl bg-[#E59E28] px-3 py-2 text-xs font-bold text-white hover:bg-[#D97706]"
    >
      + Custom
    </button>
  </div>
</header>

<main class="space-y-4 p-4">
  {#if createdInvoice}
    <div class="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-center dark:border-emerald-900 dark:bg-emerald-950/40">
      <CheckCircle2 class="mx-auto mb-2 h-10 w-10 text-emerald-600" />
      <h2 class="text-lg font-bold">Bill Saved: {createdInvoice.number}</h2>
      <p class="mt-1 text-sm text-[var(--text-muted)]">
        Total: <strong>{formatINR(createdInvoice.grand_total)}</strong> • Status:
        <span class="uppercase">{createdInvoice.payment_status}</span>
      </p>
      <div class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button
          type="button"
          disabled={pdfBusy}
          onclick={downloadCreatedPdf}
          class="tap-target flex items-center justify-center gap-1 rounded-xl bg-[#0F172A] px-2.5 py-3 text-xs font-bold text-white"
        >
          <Download class="h-4 w-4 shrink-0" />
          <span>PDF</span>
        </button>
        <button
          type="button"
          disabled={pdfBusy}
          onclick={printCreatedPdf}
          class="tap-target flex items-center justify-center gap-1 rounded-xl bg-[#E59E28] px-2.5 py-3 text-xs font-bold text-white hover:bg-[#D97706]"
        >
          <Printer class="h-4 w-4 shrink-0" />
          <span>Print</span>
        </button>
        <button
          type="button"
          disabled={pdfBusy}
          onclick={shareCreatedPdf}
          class="tap-target flex items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 py-3 text-xs font-bold text-[var(--text)]"
        >
          <Share2 class="h-4 w-4 shrink-0" />
          <span>Share PDF</span>
        </button>
        <button
          type="button"
          disabled={pdfBusy}
          onclick={openCreatedWhatsApp}
          class="tap-target flex items-center justify-center gap-1 rounded-xl bg-[#16A34A] px-2.5 py-3 text-xs font-bold text-white hover:bg-[#15803D]"
        >
          <MessageCircle class="h-4 w-4 shrink-0" />
          <span>WhatsApp</span>
        </button>
      </div>
      <div class="mt-2 flex justify-center gap-3">
        <a href="/history" class="py-2 text-xs font-semibold text-sky-600">View History</a>
        <button
          type="button"
          onclick={() => (createdInvoice = null)}
          class="py-2 text-xs font-semibold text-[var(--text-muted)]"
        >
          Start Another Bill
        </button>
      </div>
    </div>
  {/if}

  {#if showCustomForm}
    <div class="space-y-3 rounded-2xl border border-sky-300 bg-[var(--surface)] p-4">
      <h2 class="text-sm font-bold">Add Custom / Ad-hoc Item</h2>
      <input
        type="text"
        bind:value={customDesc}
        placeholder="Description (e.g. Custom 6ft Rack)"
        class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm"
      />
      <input
        type="text"
        bind:value={customSpec}
        placeholder="Specs / Dimensions (optional)"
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
          placeholder="Unit Price (₹)"
          class="tap-target rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm"
        />
      </div>
      <div class="flex gap-2">
        <button
          type="button"
          onclick={addCustomItem}
          class="tap-target flex-1 rounded-xl bg-sky-600 py-2.5 text-sm font-bold text-white"
        >
          Add to Bill
        </button>
        <button
          type="button"
          onclick={() => (showCustomForm = false)}
          class="tap-target rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm font-semibold"
        >
          Cancel
        </button>
      </div>
    </div>
  {/if}

  {#if cart.items.length === 0 && !createdInvoice}
    <div class="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center">
      <ShoppingBag class="mx-auto mb-2 h-10 w-10 text-[var(--text-muted)] opacity-50" />
      <p class="text-sm font-semibold">Your bill cart is empty</p>
      <p class="mt-1 text-xs text-[var(--text-muted)]">
        Switch Catalog to <strong>Bill</strong> mode and tap products, or add a custom item.
      </p>
      <a
        href="/catalog"
        class="tap-target mt-4 inline-flex items-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white dark:bg-sky-500 dark:text-slate-950"
      >
        Open Catalog
      </a>
    </div>
  {:else if cart.items.length > 0}
    <form method="post" onsubmit={handleCheckout} class="space-y-4">
      <!-- Line Items -->
      <section class="space-y-2.5">
        {#each cart.items as item (item.uid)}
          <div class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1">
                <div class="font-bold">{item.description}</div>
                {#if item.spec_text}
                  <div class="text-xs text-[var(--text-muted)]">{item.spec_text}</div>
                {/if}
                {#if item.availableStock !== null && item.qty > item.availableStock}
                  <div class="mt-1 inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                    <AlertTriangle class="h-3.5 w-3.5" />
                    Only {item.availableStock} in stock (proceeding anyway)
                  </div>
                {/if}
              </div>
              <button
                type="button"
                aria-label="Remove item"
                onclick={() => cart.removeItem(item.uid)}
                class="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
              >
                <Trash2 class="h-4 w-4" />
              </button>
            </div>

            <div class="mt-3 grid grid-cols-3 items-center gap-2">
              <!-- Qty stepper -->
              <div class="flex items-center rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                <button
                  type="button"
                  aria-label="Decrease qty"
                  onclick={() => (item.qty = Math.max(1, item.qty - 1))}
                  class="tap-target flex w-9 items-center justify-center"
                >
                  <Minus class="h-4 w-4" />
                </button>
                <input
                  type="number"
                  min="1"
                  aria-label="Quantity"
                  bind:value={item.qty}
                  class="w-full bg-transparent text-center text-sm font-bold outline-none"
                />
                <button
                  type="button"
                  aria-label="Increase qty"
                  onclick={() => (item.qty += 1)}
                  class="tap-target flex w-9 items-center justify-center"
                >
                  <Plus class="h-4 w-4" />
                </button>
              </div>

              <!-- Unit price -->
              <div>
                <label class="block text-[10px] font-semibold text-[var(--text-muted)]">Rate (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={paiseToRupeesInput(item.unit_price)}
                  onchange={(e) =>
                    (item.unit_price = rupeesToPaise((e.currentTarget as HTMLInputElement).value))}
                  class="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm font-semibold"
                />
              </div>

              <!-- Line discount -->
              <div>
                <label class="block text-[10px] font-semibold text-[var(--text-muted)]">Disc (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={item.discount > 0 ? paiseToRupeesInput(item.discount) : ''}
                  placeholder="0"
                  onchange={(e) =>
                    (item.discount = rupeesToPaise((e.currentTarget as HTMLInputElement).value || '0'))}
                  class="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm font-semibold"
                />
              </div>
            </div>

            <div class="mt-2 flex justify-end text-sm font-extrabold">
              Line Total: {formatINR(cart.lineTotal(item))}
            </div>
          </div>
        {/each}
      </section>

      <!-- GST & Totals -->
      <section class="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div class="flex items-center justify-between">
          <div>
            <div class="text-sm font-bold">Include GST</div>
            <div class="text-xs text-[var(--text-muted)]">
              {(cart.gstRateBp / 100).toFixed(0)}% (CGST + SGST)
            </div>
          </div>
          <input
            type="checkbox"
            aria-label="Toggle GST"
            bind:checked={cart.gstEnabled}
            class="h-6 w-6 rounded accent-slate-900"
          />
        </div>

        <div class="flex items-center justify-between gap-3">
          <label for="overall-disc" class="text-sm font-medium">Overall Discount (₹)</label>
          <input
            id="overall-disc"
            type="number"
            step="0.01"
            min="0"
            bind:value={overallDiscountRupees}
            oninput={() => (cart.overallDiscount = rupeesToPaise(overallDiscountRupees || '0'))}
            placeholder="0"
            class="w-32 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-right text-sm font-bold"
          />
        </div>

        <div class="space-y-1 border-t border-[var(--border)] pt-3 text-sm">
          <div class="flex justify-between">
            <span class="text-[var(--text-muted)]">Subtotal</span>
            <span class="font-semibold">{formatINR(cart.totals.rawSubtotal)}</span>
          </div>
          {#if cart.totals.discountTotal > 0}
            <div class="flex justify-between text-emerald-600">
              <span>Discount</span>
              <span>-{formatINR(cart.totals.discountTotal)}</span>
            </div>
          {/if}
          {#if cart.gstEnabled}
            <div class="flex justify-between">
              <span class="text-[var(--text-muted)]">CGST ({(cart.gstRateBp / 200).toFixed(1)}%)</span>
              <span>{formatINR(cart.totals.cgst)}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-[var(--text-muted)]">SGST ({(cart.gstRateBp / 200).toFixed(1)}%)</span>
              <span>{formatINR(cart.totals.sgst)}</span>
            </div>
          {/if}
          <div class="flex justify-between pt-1 text-lg font-extrabold">
            <span>Grand Total</span>
            <span>{formatINR(cart.totals.grandTotal)}</span>
          </div>
        </div>
      </section>

      <!-- Customer Details -->
      <section class="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div class="flex items-center gap-2">
          <UserSearch class="h-4 w-4 text-[var(--text-muted)]" />
          <h2 class="text-sm font-bold uppercase text-[var(--text-muted)]">Customer</h2>
        </div>

        <div class="relative">
          <label for="cust-phone" class="mb-1 block text-xs font-semibold">Mobile Number *</label>
          <input
            id="cust-phone"
            type="tel"
            required
            value={cart.customerPhone}
            oninput={(e) => handlePhoneInput((e.currentTarget as HTMLInputElement).value)}
            placeholder="10-digit phone (auto-searches)"
            class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-base"
          />
          {#if customerSuggestions.length > 0}
            <div class="mt-1 divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--bg)] shadow">
              {#each customerSuggestions as sug}
                <button
                  type="button"
                  onclick={() => selectCustomer(sug)}
                  class="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[var(--surface-muted)]"
                >
                  <span class="font-bold">{sug.name}</span>
                  <span class="text-[var(--text-muted)]">{sug.phone}</span>
                </button>
              {/each}
            </div>
          {/if}
        </div>

        <div>
          <label for="cust-name" class="mb-1 block text-xs font-semibold">Customer Name *</label>
          <input
            id="cust-name"
            type="text"
            required
            bind:value={cart.customerName}
            placeholder="Full name"
            class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm"
          />
        </div>

        <div class="grid grid-cols-2 gap-2">
          <input
            type="text"
            bind:value={cart.customerFirm}
            placeholder="Firm / School (opt)"
            class="tap-target rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm"
          />
          <input
            type="text"
            bind:value={cart.customerAddress}
            placeholder="Address (opt)"
            class="tap-target rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm"
          />
        </div>
      </section>

      <!-- Payment -->
      <section class="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 class="text-sm font-bold uppercase text-[var(--text-muted)]">Payment</h2>

        <div class="grid grid-cols-3 gap-2">
          {#each ['cash', 'upi', 'bank'] as mode}
            <button
              type="button"
              onclick={() => (paymentMode = mode as 'cash' | 'upi' | 'bank')}
              class="tap-target rounded-xl border py-2.5 text-xs font-bold uppercase transition {paymentMode ===
              mode
                ? 'border-[#E59E28] bg-[var(--accent-amber-soft)] text-[var(--accent-amber-text)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'}"
            >
              {mode}
            </button>
          {/each}
        </div>

        <div class="grid grid-cols-3 gap-2">
          {#each ['paid', 'partial', 'pending'] as st}
            <button
              type="button"
              onclick={() => (paymentStatus = st as 'paid' | 'partial' | 'pending')}
              class="tap-target rounded-xl border py-2.5 text-xs font-bold capitalize transition {paymentStatus ===
              st
                ? st === 'paid'
                  ? 'border-[#15803D] bg-[var(--status-success-soft)] text-[var(--status-success-text)]'
                  : 'border-[#E59E28] bg-[var(--accent-amber-soft)] text-[var(--accent-amber-text)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'}"
            >
              {st}
            </button>
          {/each}
        </div>

        {#if paymentStatus === 'partial'}
          <div>
            <label for="adv-amt" class="mb-1 block text-xs font-semibold">Advance Paid (₹)</label>
            <input
              id="adv-amt"
              type="number"
              step="0.01"
              min="0"
              required
              bind:value={advanceRupees}
              placeholder="Amount received now"
              class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-base font-bold"
            />
          </div>
        {/if}

        <input
          type="text"
          bind:value={paymentNote}
          placeholder="Payment note (optional)"
          class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm"
        />
      </section>

      <button
        type="submit"
        disabled={submitting || !onlineState.isOnline}
        class="tap-target flex w-full items-center justify-center gap-2 rounded-2xl bg-[#E59E28] py-4 text-base font-extrabold text-white shadow-lg transition hover:bg-[#D97706] active:scale-[0.99] disabled:opacity-60"
      >
        {#if submitting}
          <Loader2 class="h-5 w-5 animate-spin" />
          <span>Generating Bill...</span>
        {:else}
          <span class="tabular-nums">Generate PDF Invoice • {formatINR(cart.totals.grandTotal)}</span>
        {/if}
      </button>
    </form>
  {/if}
</main>
