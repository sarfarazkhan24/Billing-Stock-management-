/// <reference types="@sveltejs/kit" />
/// <reference types="@cloudflare/workers-types" />
/// <reference types="vite-plugin-pwa/info" />

declare global {
  namespace App {
    interface Locals {
      admin: {
        id: number;
        username: string;
      } | null;
      sessionId: number | null;
    }

    interface Platform {
      env: {
        DB: D1Database;
        BUCKET?: R2Bucket;
      };
      context: {
        waitUntil(promise: Promise<unknown>): void;
      };
    }
  }
}

export {};
