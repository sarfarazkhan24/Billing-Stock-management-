<script lang="ts">
  import { ArrowLeft } from 'lucide-svelte';
  import ProductForm from '$lib/components/ProductForm.svelte';

  let { data } = $props();
</script>

<svelte:head>
  <title>Add Product — Ellora</title>
</svelte:head>

<header class="sticky top-0 z-30 flex items-center gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
  <a href="/catalog" aria-label="Back to catalog" class="tap-target flex items-center justify-center rounded-xl p-2">
    <ArrowLeft class="h-5 w-5" />
  </a>
  <h1 class="text-lg font-bold">Add Product</h1>
</header>

<main class="p-4">
  <ProductForm categories={data.categories} />
</main>
