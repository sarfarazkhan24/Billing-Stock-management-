<script lang="ts">
  import '../app.css';
  import { pwaInfo } from 'virtual:pwa-info';
  import OfflineBanner from '$lib/components/OfflineBanner.svelte';
  import ToastContainer from '$lib/components/ToastContainer.svelte';

  let { children } = $props();
  let webManifestLink = $derived(pwaInfo ? pwaInfo.webManifest.linkTag : '');
</script>

<svelte:head>
  {@html webManifestLink}
</svelte:head>

<OfflineBanner />
<ToastContainer />
{@render children()}
