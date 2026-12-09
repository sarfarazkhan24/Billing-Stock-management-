<script lang="ts">
  import BottomNav from '$lib/components/BottomNav.svelte';

  let { children } = $props();
</script>

<div class="mx-auto min-h-dvh max-w-2xl pb-24">
  {@render children()}
</div>

<BottomNav />
