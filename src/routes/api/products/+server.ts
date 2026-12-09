import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { createDb } from '$lib/server/db';
import { D1ProductsRepository } from '$lib/server/repositories/products.repository';

const createProductSchema = z.object({
  category_id: z.number().int().positive(),
  name: z.string().trim().min(2, 'Product name is required').max(120),
  base_price: z.number().int().min(0, 'Price must be non-negative'),
  stock_qty: z.number().int().min(0).default(0),
  low_stock_threshold: z.number().int().min(0).default(2),
  specs: z.record(z.string(), z.string()).default({}),
  image_key: z.string().trim().max(200).nullable().optional().default(null),
  thumb_key: z.string().trim().max(200).nullable().optional().default(null)
});

export const GET: RequestHandler = async ({ platform, url }) => {
  const d1 = platform?.env?.DB;
  if (!d1) return json({ error: 'Database unavailable' }, { status: 500 });

  const repo = new D1ProductsRepository(createDb(d1));
  const categoryIdParam = url.searchParams.get('categoryId');
  const stockStatus = url.searchParams.get('stockStatus') as
    | 'all'
    | 'in_stock'
    | 'low'
    | 'out'
    | null;

  const products = await repo.listProducts({
    search: url.searchParams.get('search') ?? undefined,
    categoryId: categoryIdParam ? Number(categoryIdParam) : undefined,
    stockStatus: stockStatus ?? 'all',
    doors: url.searchParams.get('doors') ?? undefined,
    gauge: url.searchParams.get('gauge') ?? undefined,
    mirror: url.searchParams.get('mirror') ?? undefined,
    includeArchived: url.searchParams.get('includeArchived') === 'true'
  });

  return json({ products });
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

  const parsed = createProductSchema.safeParse(body);
  if (!parsed.success) {
    return json(
      { error: parsed.error.issues[0]?.message ?? 'Validation failed' },
      { status: 400 }
    );
  }

  const repo = new D1ProductsRepository(createDb(d1));
  const cleanSpecs: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed.data.specs)) {
    const trimmed = v.trim();
    if (trimmed) cleanSpecs[k] = trimmed;
  }

  const product = await repo.createProduct({
    category_id: parsed.data.category_id,
    name: parsed.data.name,
    base_price: parsed.data.base_price,
    stock_qty: parsed.data.stock_qty,
    low_stock_threshold: parsed.data.low_stock_threshold,
    specs_json: JSON.stringify(cleanSpecs),
    image_key: parsed.data.image_key ?? null,
    thumb_key: parsed.data.thumb_key ?? null
  });

  return json({ product }, { status: 201 });
};
