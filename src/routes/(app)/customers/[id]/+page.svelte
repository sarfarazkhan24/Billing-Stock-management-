<script lang="ts">
  import { invalidateAll } from '$app/navigation';
  import { ArrowLeft, Phone, Building2, MapPin, IndianRupee } from 'lucide-svelte';
  import { formatINR, rupeesToPaise } from '$lib/utils/money';
  import { toast } from '$lib/stores/toast.svelte';

  let { data } = $props();
  let payingInvoiceId = $state<number | null>(null);
  let payAmountRupees = $state('');
  let payMode = $state<'cash' | 'upi' | 'bank'>('cash');
  let savingPay = $state(false);

  async function submitPayment(invoiceId: number) {
    const amount = rupeesToPaise(payAmountRupees || '0');
    if (amount <= 0) {
      toast.error('Enter valid payment amount');
      return;
    }
    savingPay = true;
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: payMode, amount })
      });
      if (!res.ok) {
        toast.error('Failed to record payment');
        return;
      }
      toast.success('Payment recorded');
      payingInvoiceId = null;
      payAmountRupees = '';
      await invalidateAll();
    } finally {
      savingPay = false;
    }
  }
</script>

<svelte:head>
  <title>{data.customer.name} — Customer</title>
</svelte:head>

<header class="sticky top-0 z-30 flex items-center gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
  <a href="/customers" aria-label="Back to customers" class="tap-target flex items-center justify-center rounded-xl p-2">
    <ArrowLeft class="h-5 w-5" />
  </a>
  <div>
    <h1 class="text-lg font-bold">{data.customer.name}</h1>
    <p class="text-xs text-[var(--text-muted)]">{data.customer.phone}</p>
  </div>
</header>

<main class="space-y-4 p-4">
  <section class="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">
    <div class="flex items-center gap-2">
      <Phone class="h-4 w-4 text-[var(--text-muted)]" />
      <span>{data.customer.phone}</span>
    </div>
    {#if data.customer.firm_name}
      <div class="flex items-center gap-2">
        <Building2 class="h-4 w-4 text-[var(--text-muted)]" />
        <span>{data.customer.firm_name}</span>
      </div>
    {/if}
    {#if data.customer.address}
      <div class="flex items-center gap-2">
        <MapPin class="h-4 w-4 text-[var(--text-muted)]" />
        <span>{data.customer.address}</span>
      </div>
    {/if}

    <div class="mt-3 grid grid-cols-3 gap-2 border-t border-[var(--border)] pt-3 text-center">
      <div>
        <div class="text-[11px] text-[var(--text-muted)]">Total Spend</div>
        <div class="text-sm font-extrabold">{formatINR(data.stats.total_spend)}</div>
      </div>
      <div>
        <div class="text-[11px] text-[var(--text-muted)]">Paid</div>
        <div class="text-sm font-extrabold text-emerald-600">{formatINR(data.stats.total_paid)}</div>
      </div>
      <div>
        <div class="text-[11px] text-[var(--text-muted)]">Outstanding</div>
        <div class="text-sm font-extrabold {data.stats.outstanding > 0 ? 'text-rose-600' : ''}">
          {formatINR(data.stats.outstanding)}
        </div>
      </div>
    </div>
  </section>

  <!-- Invoices -->
  <section class="space-y-2.5">
    <h2 class="text-sm font-bold uppercase text-[var(--text-muted)]">
      Invoices ({data.invoices.length})
    </h2>
    {#if data.invoices.length === 0}
      <p class="text-sm text-[var(--text-muted)]">No invoices yet.</p>
    {:else}
      {#each data.invoices as inv (inv.id)}
        {@const due = inv.grand_total - inv.amount_paid}
        <div class="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
          <div class="flex items-center justify-between">
            <div>
              <div class="font-bold">{inv.number}</div>
              <div class="text-xs text-[var(--text-muted)]">
                {new Date(inv.created_at).toLocaleDateString('en-IN')}
              </div>
            </div>
            <div class="text-right">
              <div class="font-extrabold">{formatINR(inv.grand_total)}</div>
              <span
                class="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase {inv.payment_status ===
                'paid'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'}"
              >
                {inv.payment_status}
              </span>
            </div>
          </div>

          {#if due > 0}
            <div class="mt-2 border-t border-[var(--border)] pt-2">
              {#if payingInvoiceId === inv.id}
                <div class="flex gap-2">
                  <input
                    type="number"
                    step="0.01"
                    bind:value={payAmountRupees}
                    placeholder={`Due ${formatINR(due)}`}
                    class="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm"
                  />
                  <select
                    bind:value={payMode}
                    class="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2 text-xs font-semibold"
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank">Bank</option>
                  </select>
                  <button
                    type="button"
                    disabled={savingPay}
                    onclick={() => submitPayment(inv.id)}
                    class="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white"
                  >
                    Save
                  </button>
                </div>
              {:else}
                <button
                  type="button"
                  onclick={() => {
                    payingInvoiceId = inv.id;
                    payAmountRupees = String(due / 100);
                  }}
                  class="flex items-center gap-1 text-xs font-bold text-sky-600"
                >
                  <IndianRupee class="h-3.5 w-3.5" />
                  Record Payment (Due {formatINR(due)})
                </button>
              {/if}
            </div>
          {/if}
        </div>
      {/each}
    {/if}
  </section>
</main>
