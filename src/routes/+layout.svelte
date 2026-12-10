<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { pwaInfo } from 'virtual:pwa-info';
  import OfflineBanner from '$lib/components/OfflineBanner.svelte';
  import ToastContainer from '$lib/components/ToastContainer.svelte';

  let { children } = $props();
  let webManifestLink = $derived(pwaInfo ? pwaInfo.webManifest.linkTag : '');

  onMount(() => {
    const saved = localStorage.getItem('ellora-theme');
    if (saved === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else if (saved === 'light') {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    }
  });
</script>

<svelte:head>
  {@html webManifestLink}
</svelte:head>

<OfflineBanner />
<ToastContainer />
{@render children()}
