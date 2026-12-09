import { exportDatabaseSnapshot } from './lib/server/services/backup.service';

export interface Env {
  DB: D1Database;
  BUCKET: R2Bucket;
}

export default {
  async scheduled(_event: ScheduledEvent, env: Env, _ctx: ExecutionContext): Promise<void> {
    const snapshot = await exportDatabaseSnapshot(env.DB);
    const dateTag = new Date().toISOString().slice(0, 10);
    const key = `backups/ellora-${dateTag}.json`;

    await env.BUCKET.put(key, JSON.stringify(snapshot), {
      httpMetadata: { contentType: 'application/json' }
    });
  }
};
