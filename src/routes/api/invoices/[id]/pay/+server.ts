import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { createDb } from '$lib/server/db';
import { D1InvoicesRepository } from '$lib/server/repositories/invoices.repository';

const paySchema = z.object({
  mode: z.enum(['cash', 'upi', 'bank']),
  amount: z.number().int().positive('Payment amount must be greater than 0'),
  note: z.string().trim().max(200).optional()
});

export const POST: RequestHandler = async ({ params, request, platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return json({ error: 'Invalid invoice ID' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = paySchema.safeParse(body);
  if (!parsed.success) {
    return json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid payment' },
      { status: 400 }
    );
  }

  const repo = new D1InvoicesRepository(createDb(d1), d1);
  try {
    const updated = await repo.addPayment({
      invoiceId: id,
      mode: parsed.data.mode,
      amount: parsed.data.amount,
      note: parsed.data.note
    });
    return json(updated);
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'Failed to record payment' },
      { status: 400 }
    );
  }
};
