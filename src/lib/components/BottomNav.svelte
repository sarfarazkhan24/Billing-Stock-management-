<script lang="ts">
  import { page } from '$app/state';
  import { Home, Grid2x2, ReceiptIndianRupee, FileText, Menu } from 'lucide-svelte';

  const navItems = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/catalog', label: 'Catalog', icon: Grid2x2 },
    { href: '/bill', label: 'Bill', icon: ReceiptIndianRupee },
    { href: '/quotes', label: 'Quotes', icon: FileText },
    { href: '/more', label: 'More', icon: Menu }
  ];

  function isActive(href: string, pathname: string): boolean {
    if (href === '/') return pathname === '/';
    if (href === '/more') {
      return (
        pathname.startsWith('/more') ||
        pathname.startsWith('/customers') ||
        pathname.startsWith('/history') ||
        pathname.startsWith('/reports') ||
        pathname.startsWith('/settings')
      );
    }
    return pathname.startsWith(href);
  }
</script>

<nav
  aria-label="Primary Navigation"
  class="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur"
>
  <div class="mx-auto grid max-w-2xl grid-cols-5">
    {#each navItems as item}
      {@const active = isActive(item.href, page.url.pathname)}
      <a
        href={item.href}
        class="tap-target flex flex-col items-center justify-center gap-1 py-2 text-xs font-semibold transition-colors {active
          ? 'text-sky-600 dark:text-sky-400'
          : 'text-[var(--text-muted)] hover:text-[var(--text)]'}"
      >
        <item.icon class="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} />
        <span>{item.label}</span>
      </a>
    {/each}
  </div>
</nav>
