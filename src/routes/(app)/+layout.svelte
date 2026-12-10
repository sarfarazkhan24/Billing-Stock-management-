<script lang="ts">
  import BottomNav from '$lib/components/BottomNav.svelte';

  let { children } = $props();
</script>

<div
  class="mx-auto min-h-dvh max-w-2xl bg-[var(--bg-canvas)] pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:border-x md:border-[var(--border-subtle)] md:shadow-sm"
>
  {@render children()}
</div>

<BottomNav />
