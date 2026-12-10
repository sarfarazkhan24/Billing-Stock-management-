<script lang="ts">
  import { goto } from '$app/navigation';
  import { ArrowLeft, Download, LogOut, Loader2, Upload } from 'lucide-svelte';
  import { compressAndUploadProductImage } from '$lib/utils/imageUpload';
  import { onlineState } from '$lib/stores/online.svelte';
  import { toast } from '$lib/stores/toast.svelte';

  let { data } = $props();

  let firm_name = $state(data.settings.firm_name || 'Ellora Steel Furniture');
  let firm_gstin = $state(data.settings.firm_gstin || '');
  let firm_address = $state(data.settings.firm_address || '');
  let firm_phone = $state(data.settings.firm_phone || '');
  let firm_terms = $state(data.settings.firm_terms || '');
  let default_gst_rate_bp = $state(data.settings.default_gst_rate_bp || '1800');
  let low_stock_default = $state(data.settings.low_stock_default || '2');
  let invoice_prefix = $state(data.settings.invoice_prefix || 'INV');
  let quotation_prefix = $state(data.settings.quotation_prefix || 'QT');
  let logo_key = $state(data.settings.logo_key || '');
  let signature_key = $state(data.settings.signature_key || '');

  let saving = $state(false);
  let uploading = $state<'logo' | 'signature' | null>(null);

  async function handleImageUpload(kind: 'logo' | 'signature', e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    uploading = kind;
    try {
      const uploaded = await compressAndUploadProductImage(file);
      if (kind === 'logo') logo_key = uploaded.image_key;
      else signature_key = uploaded.image_key;
      toast.success(`${kind === 'logo' ? 'Logo' : 'Signature'} uploaded — tap Save Settings`);
    } catch {
      toast.error('Upload failed');
    } finally {
      uploading = null;
    }
  }

  async function saveSettings(e: SubmitEvent) {
    e.preventDefault();
    if (!onlineState.isOnline) {
      toast.error('Cannot save while offline');
      return;
    }
    saving = true;
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firm_name,
          firm_gstin,
          firm_address,
          firm_phone,
          firm_terms,
          default_gst_rate_bp,
          low_stock_default,
          invoice_prefix,
          quotation_prefix,
          logo_key,
          signature_key
        })
      });
      if (!res.ok) {
        toast.error('Failed to save settings');
        return;
      }
      toast.success('Settings saved');
    } finally {
      saving = false;
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    toast.info('Logged out');
    await goto('/login', { invalidateAll: true });
  }
</script>

<svelte:head>
  <title>Settings — SAIF ENTERPRISES</title>
</svelte:head>

<header class="sticky top-0 z-30 flex items-center gap-3 bg-[#0F172A] px-4 py-3 text-white">
  <a href="/more" aria-label="Back" class="tap-target flex items-center justify-center rounded-xl bg-[#1E293B] p-2">
    <ArrowLeft class="h-5 w-5" />
  </a>
  <h1 class="text-base font-extrabold">Settings & Backup</h1>
</header>

<main class="space-y-5 p-4">
  <form method="post" onsubmit={saveSettings} class="space-y-4">
    <section class="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <h2 class="text-sm font-bold uppercase text-[var(--text-muted)]">Firm Profile</h2>
      <div>
        <label for="s-name" class="mb-1 block text-xs font-semibold">Firm Name</label>
        <input id="s-name" type="text" required bind:value={firm_name} class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm" />
      </div>
      <div class="grid grid-cols-2 gap-2">
        <div>
          <label for="s-gstin" class="mb-1 block text-xs font-semibold">GSTIN</label>
          <input id="s-gstin" type="text" bind:value={firm_gstin} class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm" />
        </div>
        <div>
          <label for="s-phone" class="mb-1 block text-xs font-semibold">Phone</label>
          <input id="s-phone" type="tel" bind:value={firm_phone} class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm" />
        </div>
      </div>
      <div>
        <label for="s-addr" class="mb-1 block text-xs font-semibold">Address</label>
        <input id="s-addr" type="text" bind:value={firm_address} class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm" />
      </div>
      <div>
        <label for="s-terms" class="mb-1 block text-xs font-semibold">Terms & Conditions</label>
        <textarea id="s-terms" rows="3" bind:value={firm_terms} class="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm"></textarea>
      </div>

      <!-- Logo & Signature -->
      <div class="grid grid-cols-2 gap-3 pt-1">
        <label class="tap-target flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-xs font-bold">
          <Upload class="h-4 w-4" />
          <span>{uploading === 'logo' ? 'Uploading...' : logo_key ? 'Change Logo' : 'Upload Logo'}</span>
          <input type="file" accept="image/*" onchange={(e) => handleImageUpload('logo', e)} class="sr-only" />
        </label>
        <label class="tap-target flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-xs font-bold">
          <Upload class="h-4 w-4" />
          <span>{uploading === 'signature' ? 'Uploading...' : signature_key ? 'Change Sign' : 'Upload Sign'}</span>
          <input type="file" accept="image/*" onchange={(e) => handleImageUpload('signature', e)} class="sr-only" />
        </label>
      </div>
    </section>

    <section class="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <h2 class="text-sm font-bold uppercase text-[var(--text-muted)]">Billing Defaults</h2>
      <div class="grid grid-cols-2 gap-2">
        <div>
          <label for="s-gst" class="mb-1 block text-xs font-semibold">Default GST</label>
          <select id="s-gst" bind:value={default_gst_rate_bp} class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm">
            <option value="1800">18%</option>
            <option value="1200">12%</option>
            <option value="500">5%</option>
            <option value="0">0%</option>
          </select>
        </div>
        <div>
          <label for="s-low" class="mb-1 block text-xs font-semibold">Low Stock Default</label>
          <input id="s-low" type="number" min="0" bind:value={low_stock_default} class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm" />
        </div>
        <div>
          <label for="s-inv" class="mb-1 block text-xs font-semibold">Invoice Prefix</label>
          <input id="s-inv" type="text" required bind:value={invoice_prefix} class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm" />
        </div>
        <div>
          <label for="s-qt" class="mb-1 block text-xs font-semibold">Quotation Prefix</label>
          <input id="s-qt" type="text" required bind:value={quotation_prefix} class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm" />
        </div>
      </div>
    </section>

    <button
      type="submit"
      disabled={saving || !onlineState.isOnline}
      class="tap-target flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3.5 text-base font-bold text-white dark:bg-sky-500 dark:text-slate-950"
    >
      {#if saving}
        <Loader2 class="h-5 w-5 animate-spin" />
        <span>Saving...</span>
      {:else}
        <span>Save Settings</span>
      {/if}
    </button>
  </form>

  <!-- Backup & Logout -->
  <section class="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
    <h2 class="text-sm font-bold uppercase text-[var(--text-muted)]">Data & Account</h2>
    <a
      href="/api/settings/backup"
      download
      class="tap-target flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] py-3 text-sm font-bold"
    >
      <Download class="h-4 w-4" />
      <span>Download Database Backup (JSON)</span>
    </a>

    <button
      type="button"
      onclick={handleLogout}
      class="tap-target flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 py-3 text-sm font-bold text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
    >
      <LogOut class="h-4 w-4" />
      <span>Log Out</span>
    </button>
  </section>
</main>
