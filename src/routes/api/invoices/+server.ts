import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { createDb } from '$lib/server/db';
import { D1InvoicesRepository } from '$lib/server/repositories/invoices.repository';
import { executeAtomicCheckout } from '$lib/server/services/checkout.service';

const checkoutSchema = z.object({
  idempotency_key: z.string().max(100).optional(),
  quotation_id: z.number().int().positive().nullable().optional(),
  customer: z.object({
    phone: z.string().trim().min(6, 'Valid phone number required').max(20),
    name: z.string().trim().min(1, 'Customer name is required').max(100),
    firm_name: z.string().trim().max(120).optional(),
    address: z.string().trim().max(250).optional()
  }),
  items: z
    .array(
      z.object({
        product_id: z.number().int().positive().nullable(),
        description: z.string().trim().min(1, 'Item description required').max(200),
        spec_text: z.string().trim().max(200).default(''),
        qty: z.number().int().min(1),
        unit_price: z.number().int().min(0),
        discount: z.number().int().min(0).default(0)
      })
    )
    .min(1, 'At least one item is required'),
  gst_enabled: z.boolean(),
  gst_rate_bp: z.number().int().min(0).max(5000).default(1800),
  discount_total: z.number().int().min(0).default(0),
  payment_mode: z.enum(['cash', 'upi', 'bank']),
  payment_status: z.enum(['paid', 'partial', 'pending']),
  amount_paid: z.number().int().min(0).default(0),
  payment_note: z.string().trim().max(200).optional()
});

export const GET: RequestHandler = async ({ platform, url }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  const repo = new D1InvoicesRepository(createDb(d1), d1);
  const invoices = await repo.list({
    search: url.searchParams.get('q') ?? undefined,
    limit: 50
  });
  return json({ invoices });
};

export const POST: RequestHandler = async ({ request, platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid checkout payload' },
      { status: 400 }
    );
  }

  try {
    const invoice = await executeAtomicCheckout(createDb(d1), d1, parsed.data);
    return json({ invoice }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Checkout failed';
    return json({ error: message }, { status: 400 });
  }
};
