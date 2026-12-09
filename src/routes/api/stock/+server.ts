import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { createDb } from '$lib/server/db';
import { D1StockRepository } from '$lib/server/repositories/stock.repository';

const adjustSchema = z.object({
  product_id: z.number().int().positive(),
  delta: z.number().int().refine((n) => n !== 0, 'Quantity change cannot be 0'),
  reason: z.enum(['restock', 'adjustment', 'return']).default('restock'),
  note: z.string().trim().max(200).optional()
});

export const POST: RequestHandler = async ({ request, platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = adjustSchema.safeParse(body);
  if (!parsed.success) {
    return json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid stock adjustment' },
      { status: 400 }
    );
  }

  const repo = new D1StockRepository(createDb(d1), d1);
  try {
    const result = await repo.adjustStock({
      productId: parsed.data.product_id,
      delta: parsed.data.delta,
      reason: parsed.data.reason,
      note: parsed.data.note
    });
    return json({ ok: true, stock_qty: result.newQty });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Stock update failed';
    return json({ error: message }, { status: 400 });
  }
};
