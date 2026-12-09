import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { createDb } from '$lib/server/db';
import { D1SettingsRepository } from '$lib/server/repositories/settings.repository';

const settingsSchema = z.object({
  firm_name: z.string().trim().min(1).max(120),
  firm_gstin: z.string().trim().max(25).default(''),
  firm_address: z.string().trim().max(250).default(''),
  firm_phone: z.string().trim().max(30).default(''),
  firm_terms: z.string().trim().max(1000).default(''),
  default_gst_rate_bp: z.string().regex(/^\d+$/).default('1800'),
  low_stock_default: z.string().regex(/^\d+$/).default('2'),
  invoice_prefix: z.string().trim().min(1).max(15).default('INV'),
  quotation_prefix: z.string().trim().min(1).max(15).default('QT'),
  logo_key: z.string().trim().max(200).default(''),
  signature_key: z.string().trim().max(200).default('')
});

export const GET: RequestHandler = async ({ platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  const repo = new D1SettingsRepository(createDb(d1), d1);
  return json({ settings: await repo.getAll() });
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

  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid settings' },
      { status: 400 }
    );
  }

  const repo = new D1SettingsRepository(createDb(d1), d1);
  await repo.setMany(parsed.data);
  return json({ ok: true, settings: await repo.getAll() });
};
