const BACKUP_TABLES = [
  'categories',
  'products',
  'stock_movements',
  'customers',
  'quotations',
  'quotation_items',
  'invoices',
  'invoice_items',
  'payments',
  'doc_counters',
  'settings'
] as const;

export async function exportDatabaseSnapshot(d1: D1Database) {
  const data: Record<string, unknown[]> = {};
  for (const table of BACKUP_TABLES) {
    const res = await d1.prepare(`SELECT * FROM ${table}`).all();
    data[table] = res.results ?? [];
  }

  return {
    app: 'ellora',
    exported_at: new Date().toISOString(),
    tables: data
  };
}
