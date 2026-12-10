<script lang="ts">
  import { toast } from '$lib/stores/toast.svelte';
  import { CheckCircle2, AlertCircle, Info, X } from 'lucide-svelte';
</script>

<div
  aria-live="polite"
  class="pointer-events-none fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md flex-col-reverse gap-2 px-4"
>
  {#each toast.items as item (item.id)}
    <div
      class="pointer-events-auto flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg {item.type ===
      'success'
        ? 'bg-[#16A34A]'
        : item.type === 'error'
          ? 'bg-[#DC2626]'
          : 'border border-[#1E293B] bg-[#0F172A]'}"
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
