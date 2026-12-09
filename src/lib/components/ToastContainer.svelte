<script lang="ts">
  import { toast } from '$lib/stores/toast.svelte';
  import { CheckCircle2, AlertCircle, Info, X } from 'lucide-svelte';
</script>

<div
  aria-live="polite"
  class="pointer-events-none fixed inset-x-0 top-3 z-50 mx-auto flex max-w-md flex-col gap-2 px-4"
>
  {#each toast.items as item (item.id)}
    <div
      class="pointer-events-auto flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg {item.type ===
      'success'
        ? 'bg-emerald-600'
        : item.type === 'error'
          ? 'bg-rose-600'
          : 'bg-slate-800'}"
    >
      {#if item.type === 'success'}
        <CheckCircle2 class="h-5 w-5 shrink-0" />
      {:else if item.type === 'error'}
        <AlertCircle class="h-5 w-5 shrink-0" />
      {:else}
        <Info class="h-5 w-5 shrink-0" />
      {/if}
      <span class="flex-1">{item.message}</span>
      <button
        type="button"
        aria-label="Dismiss notification"
        onclick={() => toast.dismiss(item.id)}
        class="rounded-lg p-1 hover:bg-white/20"
      >
        <X class="h-4 w-4" />
      </button>
    </div>
  {/each}
</div>
