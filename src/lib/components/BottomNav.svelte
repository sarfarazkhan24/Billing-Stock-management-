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
  class="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[#1E293B] bg-[#0F172A] text-white"
>
  <div class="mx-auto grid max-w-2xl grid-cols-5">
    {#each navItems as item}
      {@const active = isActive(item.href, page.url.pathname)}
      <a
        href={item.href}
        class="tap-target relative flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-semibold transition-colors {active
          ? 'text-[#E59E28]'
          : 'text-[#94A3B8] hover:text-white'}"
      >
        {#if active}
          <span class="absolute top-0 h-0.5 w-8 rounded-b-full bg-[#E59E28]"></span>
        {/if}
        <item.icon class="h-5 w-5" strokeWidth={active ? 2.3 : 1.8} />
        <span>{item.label}</span>
      </a>
    {/each}
  </div>
</nav>
