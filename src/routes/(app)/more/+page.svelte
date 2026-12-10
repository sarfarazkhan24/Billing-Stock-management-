<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { toast } from '$lib/stores/toast.svelte';
  import {
    Users,
    History,
    BarChart3,
    Settings,
    LogOut,
    ChevronRight,
    Sun,
    Moon
  } from 'lucide-svelte';

  let loggingOut = $state(false);
  let isDark = $state(false);

  onMount(() => {
    const saved = localStorage.getItem('ellora-theme');
    if (saved === 'dark') isDark = true;
    else if (saved === 'light') isDark = false;
    else isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  function toggleTheme() {
    isDark = !isDark;
    if (isDark) {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
      localStorage.setItem('ellora-theme', 'dark');
    } else {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
      localStorage.setItem('ellora-theme', 'light');
    }
  }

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
  <title>More — SAIF ENTERPRISES</title>
</svelte:head>

<header class="bg-[#0F172A] px-4 py-4 text-white">
  <h1 class="text-base font-extrabold tracking-tight">More & Admin</h1>
  <p class="text-[11px] font-medium text-[#94A3B8]">SAIF ENTERPRISES</p>
</header>

<main class="space-y-3 p-4">
  <div class="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)]">
    {#each links as item}
      <a
        href={item.href}
        class="tap-target flex items-center gap-3 px-4 py-3.5 transition hover:bg-[var(--bg-surface-subtle)]"
      >
        <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-amber-soft)] text-[var(--accent-amber-text)]">
          <item.icon class="h-5 w-5" />
        </div>
        <div class="flex-1">
          <div class="text-sm font-bold">{item.label}</div>
          <div class="text-xs text-[var(--text-muted)]">{item.desc}</div>
        </div>
        <ChevronRight class="h-5 w-5 text-[var(--text-muted)]" />
      </a>
    {/each}
  </div>

  <!-- Theme Toggle -->
  <button
    type="button"
    onclick={toggleTheme}
    class="tap-target flex w-full items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3.5 text-left transition hover:border-[#E59E28]"
  >
    <div class="flex items-center gap-3">
      <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-surface-subtle)] text-[var(--text)]">
        {#if isDark}
          <Moon class="h-5 w-5 text-[#E59E28]" />
        {:else}
          <Sun class="h-5 w-5 text-[#E59E28]" />
        {/if}
      </div>
      <div>
        <div class="text-sm font-bold">Appearance</div>
        <div class="text-xs text-[var(--text-muted)]">{isDark ? 'Dark Mode' : 'Light Mode'}</div>
      </div>
    </div>
    <span class="rounded-full bg-[var(--bg-surface-subtle)] px-3 py-1 text-xs font-bold">
      Switch
    </span>
  </button>

  <button
    type="button"
    disabled={loggingOut}
    onclick={handleLogout}
    class="tap-target flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm font-bold text-rose-700 transition active:scale-[0.99] dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
  >
    <LogOut class="h-5 w-5" />
    <span>{loggingOut ? 'Signing out...' : 'Sign Out'}</span>
  </button>
</main>
