<script lang="ts">
  import { enhance } from '$app/forms';
  import { toast } from '$lib/stores/toast.svelte';
  import { ShieldCheck, Eye, EyeOff } from 'lucide-svelte';

  let { form } = $props();
  let showPassword = $state(false);
  let loading = $state(false);
</script>

<svelte:head>
  <title>Sign In — Ellora Steel Furniture</title>
</svelte:head>

<main class="flex min-h-dvh flex-col items-center justify-center px-4 py-8">
  <div
    class="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm"
  >
    <div class="mb-6 flex flex-col items-center text-center">
      <div
        class="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-sky-400 shadow"
      >
        <ShieldCheck class="h-8 w-8" />
      </div>
      <h1 class="text-xl font-bold tracking-tight">Ellora Steel Furniture</h1>
      <p class="mt-1 text-sm text-[var(--text-muted)]">Admin Sign In</p>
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
          required
          class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 text-base outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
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
            required
            class="tap-target w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-3 pr-12 pl-3.5 text-base outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
            placeholder="••••••••"
          />
          <button
            type="button"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            onclick={() => (showPassword = !showPassword)}
            class="tap-target absolute top-1/2 right-1 -translate-y-1/2 flex items-center justify-center rounded-lg p-2 text-[var(--text-muted)]"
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
        class="tap-target w-full rounded-xl bg-slate-900 px-4 py-3.5 text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950"
      >
        {loading ? 'Signing in...' : 'Sign In'}
      </button>
    </form>
  </div>
</main>
