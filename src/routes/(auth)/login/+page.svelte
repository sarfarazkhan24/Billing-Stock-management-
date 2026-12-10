<script lang="ts">
  import { enhance } from '$app/forms';
  import { toast } from '$lib/stores/toast.svelte';
  import { Box, Eye, EyeOff } from 'lucide-svelte';

  let { form } = $props();
  let showPassword = $state(false);
  let loading = $state(false);
  let username = $state('');
  let password = $state('');

  function fillDemoCredentials() {
    username = 'admin';
    password = 'ellora-admin-change-me';
  }
</script>

<svelte:head>
  <title>Sign In — SAIF ENTERPRISES</title>
</svelte:head>

<main class="flex min-h-dvh flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 py-8">
  <div
    class="w-full max-w-sm rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-sm"
  >
    <div class="mb-6 flex flex-col items-center text-center">
      <div
        class="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0F172A] text-[#E59E28] shadow"
      >
        <Box class="h-7 w-7" strokeWidth={2.2} />
      </div>
      <h1 class="text-xl font-extrabold tracking-tight">SAIF ENTERPRISES</h1>
      <p class="mt-0.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        Steel Furniture Admin
      </p>
    </div>

    {#if form?.error}
      <div
        role="alert"
        class="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
      >
        {form.error}
      </div>
    {/if}

    <form
      method="POST"
      use:enhance={() => {
        loading = true;
        return async ({ result, update }) => {
          loading = false;
          if (result.type === 'redirect') {
            toast.success('Welcome back!');
          }
          await update();
        };
      }}
      class="space-y-4"
    >
      <div>
        <label for="username" class="mb-1.5 block text-sm font-semibold">Username</label>
        <input
          id="username"
          name="username"
          type="text"
          autocomplete="username"
          bind:value={username}
          required
          class="tap-target h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 text-base outline-none focus:border-[#E59E28] focus:ring-2 focus:ring-[#E59E28]/25"
          placeholder="admin"
        />
      </div>

      <div>
        <label for="password" class="mb-1.5 block text-sm font-semibold">Password</label>
        <div class="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autocomplete="current-password"
            bind:value={password}
            required
            class="tap-target h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] pr-12 pl-3.5 text-base outline-none focus:border-[#E59E28] focus:ring-2 focus:ring-[#E59E28]/25"
            placeholder="••••••••"
          />
          <button
            type="button"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            onclick={() => (showPassword = !showPassword)}
            class="tap-target absolute top-1/2 right-1 flex -translate-y-1/2 items-center justify-center rounded-lg p-2 text-[var(--text-muted)]"
          >
            {#if showPassword}
              <EyeOff class="h-5 w-5" />
            {:else}
              <Eye class="h-5 w-5" />
            {/if}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        class="tap-target w-full rounded-xl bg-[#E59E28] px-4 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-[#D97706] active:scale-[0.99] disabled:opacity-60"
      >
        {loading ? 'Signing in...' : 'Sign In'}
      </button>

      <button
        type="button"
        onclick={fillDemoCredentials}
        class="tap-target w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-2.5 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)]"
      >
        Fill Demo Credentials
      </button>
    </form>
  </div>
</main>
