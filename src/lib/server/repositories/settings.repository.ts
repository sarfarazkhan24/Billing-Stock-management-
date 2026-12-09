import type { AppDatabase } from '$lib/server/db';
import { settings } from '$lib/server/db/schema';

export class D1SettingsRepository {
  constructor(
    private readonly db: AppDatabase,
    private readonly d1: D1Database
  ) {}

  async getAll(): Promise<Record<string, string>> {
    const rows = await this.db.select().from(settings);
    const map: Record<string, string> = {};
    for (const r of rows) {
      map[r.key] = r.value;
    }
    return map;
  }

  async setMany(entries: Record<string, string>): Promise<void> {
    const stmts = Object.entries(entries).map(([k, v]) =>
      this.d1
        .prepare(
          'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
        )
        .bind(k, v)
    );
    if (stmts.length > 0) {
      await this.d1.batch(stmts);
    }
  }
}
