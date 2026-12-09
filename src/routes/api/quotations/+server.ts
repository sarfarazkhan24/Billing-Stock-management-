import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { createDb } from '$lib/server/db';
import { D1QuotationsRepository } from '$lib/server/repositories/quotations.repository';

const createQuotationSchema = z.object({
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
        description: z.string().trim().min(1).max(200),
        spec_text: z.string().trim().max(200).default(''),
        qty: z.number().int().min(1),
        unit_price: z.number().int().min(0),
        discount: z.number().int().min(0).default(0)
      })
    )
    .min(1, 'At least one item is required'),
  status: z.enum(['draft', 'sent', 'approved']).default('draft'),
  gst_enabled: z.boolean().default(true),
  gst_rate_bp: z.number().int().min(0).max(5000).default(1800),
  discount_total: z.number().int().min(0).default(0),
  valid_until: z.string().trim().max(30).optional(),
  notes: z.string().trim().max(500).optional()
});

export const GET: RequestHandler = async ({ platform, url }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  const repo = new D1QuotationsRepository(createDb(d1), d1);
  const quotations = await repo.list({
    status: url.searchParams.get('status') ?? undefined,
    search: url.searchParams.get('q') ?? undefined
  });

  return json({ quotations });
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

  const parsed = createQuotationSchema.safeParse(body);
  if (!parsed.success) {
    return json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid quotation payload' },
      { status: 400 }
    );
  }

  const repo = new D1QuotationsRepository(createDb(d1), d1);
  try {
    const quotation = await repo.create(parsed.data);
    return json({ quotation }, { status: 201 });
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'Failed to create quotation' },
      { status: 400 }
    );
  }
};
