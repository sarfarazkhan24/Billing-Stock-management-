import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { createDb } from '$lib/server/db';
import { D1ProductsRepository } from '$lib/server/repositories/products.repository';

const updateProductSchema = z.object({
  category_id: z.number().int().positive().optional(),
  name: z.string().trim().min(2).max(120).optional(),
  base_price: z.number().int().min(0).optional(),
  low_stock_threshold: z.number().int().min(0).optional(),
  specs: z.record(z.string(), z.string()).optional(),
  image_key: z.string().trim().max(200).nullable().optional(),
  thumb_key: z.string().trim().max(200).nullable().optional(),
  is_archived: z.boolean().optional()
});

export const GET: RequestHandler = async ({ params, platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return json({ error: 'Invalid product ID' }, { status: 400 });
  }

  const repo = new D1ProductsRepository(createDb(d1));
  const product = await repo.getProductById(id);
  if (!product) return json({ error: 'Product not found' }, { status: 404 });
  return json({ product });
};

export const PATCH: RequestHandler = async ({ params, request, platform }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return json({ error: 'Invalid product ID' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = updateProductSchema.safeParse(body);
  if (!parsed.success) {
    return json(
      { error: parsed.error.issues[0]?.message ?? 'Validation failed' },
      { status: 400 }
    );
  }

  const repo = new D1ProductsRepository(createDb(d1));
  const existing = await repo.getProductById(id);
  if (!existing) return json({ error: 'Product not found' }, { status: 404 });

  const updateData: Parameters<typeof repo.updateProduct>[1] = {};
  if (parsed.data.category_id !== undefined) updateData.category_id = parsed.data.category_id;
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.base_price !== undefined) updateData.base_price = parsed.data.base_price;
  if (parsed.data.low_stock_threshold !== undefined)
    updateData.low_stock_threshold = parsed.data.low_stock_threshold;
  if (parsed.data.image_key !== undefined) updateData.image_key = parsed.data.image_key;
  if (parsed.data.thumb_key !== undefined) updateData.thumb_key = parsed.data.thumb_key;
  if (parsed.data.is_archived !== undefined) updateData.is_archived = parsed.data.is_archived;

  if (parsed.data.specs !== undefined) {
    const cleanSpecs: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed.data.specs)) {
      const trimmed = v.trim();
      if (trimmed) cleanSpecs[k] = trimmed;
    }
    updateData.specs_json = JSON.stringify(cleanSpecs);
  }

  const updated = await repo.updateProduct(id, updateData);
  return json({ product: updated });
};
