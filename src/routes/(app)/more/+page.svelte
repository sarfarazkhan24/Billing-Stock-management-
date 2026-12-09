<script lang="ts">
  import { goto } from '$app/navigation';
  import { toast } from '$lib/stores/toast.svelte';
  import { Users, History, BarChart3, Settings, LogOut, ChevronRight } from 'lucide-svelte';

  let loggingOut = $state(false);

  async function handleLogout() {
    loggingOut = true;
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      toast.info('Logged out');
      await goto('/login', { invalidateAll: true });
    } finally {
      loggingOut = false;
    }
  }

  const links = [
    { href: '/customers', label: 'Customers', desc: 'Directory, spend & balances', icon: Users },
    { href: '/history', label: 'Document History', desc: 'Invoices & quotations archive', icon: History },
    { href: '/reports', label: 'Sales Reports', desc: 'Date range, GST & CSV export', icon: BarChart3 },
    { href: '/settings', label: 'Settings & Backup', desc: 'Firm profile, GST & DB backup', icon: Settings }
  ];
</script>

<svelte:head>
  <title>More — Ellora</title>
</svelte:head>

<header class="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-4">
  <h1 class="text-lg font-bold">More</h1>
</header>

<main class="space-y-3 p-4">
  <div class="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
    {#each links as item}
      <a
        href={item.href}
        class="tap-target flex items-center gap-3 px-4 py-3.5 transition hover:bg-[var(--surface-muted)]"
      >
        <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-muted)]">
          <item.icon class="h-5 w-5 text-sky-600 dark:text-sky-400" />
        </div>
        <div class="flex-1">
          <div class="text-sm font-semibold">{item.label}</div>
          <div class="text-xs text-[var(--text-muted)]">{item.desc}</div>
        </div>
        <ChevronRight class="h-5 w-5 text-[var(--text-muted)]" />
      </a>
    {/each}
  </div>

  <button
    type="button"
    disabled={loggingOut}
    onclick={handleLogout}
    class="tap-target flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm font-bold text-rose-700 transition active:scale-[0.99] dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
  >
    <LogOut class="h-5 w-5" />
    <span>{loggingOut ? 'Logging out...' : 'Log Out'}</span>
  </button>
</main>
