<script lang="ts">
  import { ArrowLeft } from 'lucide-svelte';
  import ProductForm from '$lib/components/ProductForm.svelte';

  let { data } = $props();
</script>

<svelte:head>
  <title>Add Product — SAIF ENTERPRISES</title>
</svelte:head>

<header class="sticky top-0 z-30 flex items-center gap-3 bg-[#0F172A] px-4 py-3 text-white">
  <a href="/catalog" aria-label="Back to catalog" class="tap-target flex items-center justify-center rounded-xl bg-[#1E293B] p-2">
    <ArrowLeft class="h-5 w-5" />
  </a>
  <h1 class="text-base font-extrabold">Add Product</h1>
</header>

<main class="p-4">
  <ProductForm categories={data.categories} />
</main>
