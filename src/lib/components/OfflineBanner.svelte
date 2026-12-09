<script lang="ts">
  import { WifiOff } from 'lucide-svelte';
  import { onlineState } from '$lib/stores/online.svelte';
</script>

{#if !onlineState.isOnline}
  <div
    role="alert"
    class="sticky top-0 z-50 flex items-center justify-center gap-2 bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow"
  >
    <WifiOff class="h-4 w-4 shrink-0" />
    <span>You are offline. Viewing cached data — saving is disabled.</span>
  </div>
{/if}
