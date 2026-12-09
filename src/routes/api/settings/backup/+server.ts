import type { RequestHandler } from './$types';
import { exportDatabaseSnapshot } from '$lib/server/services/backup.service';

export const GET: RequestHandler = async ({ platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) {
    return new Response('Database unavailable', { status: 500 });
  }

  const snapshot = await exportDatabaseSnapshot(d1);
  const dateTag = new Date().toISOString().slice(0, 10);

  return new Response(JSON.stringify(snapshot, null, 2), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="ellora-backup-${dateTag}.json"`
    }
  });
};
