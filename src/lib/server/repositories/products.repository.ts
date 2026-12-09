import { asc, desc, eq, and } from 'drizzle-orm';
import type { AppDatabase } from '$lib/server/db';
import { categories, products } from '$lib/server/db/schema';
import { parseSpecsJson, type ProductSpecs } from '$lib/utils/specs';

export interface CategoryDTO {
  id: number;
  name: string;
  sort_order: number;
}

export interface ProductDTO {
  id: number;
  category_id: number;
  category_name: string;
  name: string;
  base_price: number;
  stock_qty: number;
  low_stock_threshold: number;
  specs: ProductSpecs;
  specs_json: string;
  image_key: string | null;
  thumb_key: string | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductFilters {
  search?: string;
  categoryId?: number;
  stockStatus?: 'all' | 'in_stock' | 'low' | 'out';
  doors?: string;
  gauge?: string;
  mirror?: string;
  includeArchived?: boolean;
}

export interface CreateProductInput {
  category_id: number;
  name: string;
  base_price: number;
  stock_qty: number;
  low_stock_threshold: number;
  specs_json: string;
  image_key: string | null;
  thumb_key: string | null;
}

export interface UpdateProductInput {
  category_id?: number;
  name?: string;
  base_price?: number;
  low_stock_threshold?: number;
  specs_json?: string;
  image_key?: string | null;
  thumb_key?: string | null;
  is_archived?: boolean;
}

export interface ProductsRepository {
  listCategories(): Promise<CategoryDTO[]>;
  listProducts(filters?: ProductFilters): Promise<ProductDTO[]>;
  getProductById(id: number): Promise<ProductDTO | null>;
  createProduct(input: CreateProductInput): Promise<ProductDTO>;
  updateProduct(id: number, input: UpdateProductInput): Promise<ProductDTO | null>;
}

export class D1ProductsRepository implements ProductsRepository {
  constructor(private readonly db: AppDatabase) {}

  async listCategories(): Promise<CategoryDTO[]> {
    return this.db
      .select({
        id: categories.id,
        name: categories.name,
        sort_order: categories.sort_order
      })
      .from(categories)
      .orderBy(asc(categories.sort_order), asc(categories.id));
  }

  async listProducts(filters: ProductFilters = {}): Promise<ProductDTO[]> {
    const conditions = [];
    if (!filters.includeArchived) {
      conditions.push(eq(products.is_archived, false));
    }
    if (filters.categoryId) {
      conditions.push(eq(products.category_id, filters.categoryId));
    }

    const rows = await this.db
      .select({
        id: products.id,
        category_id: products.category_id,
        category_name: categories.name,
        name: products.name,
        base_price: products.base_price,
        stock_qty: products.stock_qty,
        low_stock_threshold: products.low_stock_threshold,
        specs_json: products.specs_json,
        image_key: products.image_key,
        thumb_key: products.thumb_key,
        is_archived: products.is_archived,
        created_at: products.created_at,
        updated_at: products.updated_at
      })
      .from(products)
      .innerJoin(categories, eq(products.category_id, categories.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(asc(categories.sort_order), desc(products.id));

    const searchLower = filters.search?.trim().toLowerCase() ?? '';

    return rows
      .map((r) => ({
        ...r,
        specs: parseSpecsJson(r.specs_json)
      }))
      .filter((p) => {
        if (searchLower) {
          const haystack = `${p.name} ${p.category_name} ${Object.values(p.specs).join(' ')}`.toLowerCase();
          if (!haystack.includes(searchLower)) return false;
        }
        if (filters.stockStatus && filters.stockStatus !== 'all') {
          if (filters.stockStatus === 'out' && p.stock_qty > 0) return false;
          if (
            filters.stockStatus === 'low' &&
            (p.stock_qty <= 0 || p.stock_qty > p.low_stock_threshold)
          ) {
            return false;
          }
          if (filters.stockStatus === 'in_stock' && p.stock_qty <= p.low_stock_threshold) {
            return false;
          }
        }
        if (filters.doors && p.specs.doors !== filters.doors) return false;
        if (filters.gauge && p.specs.gauge !== filters.gauge) return false;
        if (filters.mirror && p.specs.mirror !== filters.mirror) return false;
        return true;
      });
  }

  async getProductById(id: number): Promise<ProductDTO | null> {
    const rows = await this.db
      .select({
        id: products.id,
        category_id: products.category_id,
        category_name: categories.name,
        name: products.name,
        base_price: products.base_price,
        stock_qty: products.stock_qty,
        low_stock_threshold: products.low_stock_threshold,
        specs_json: products.specs_json,
        image_key: products.image_key,
        thumb_key: products.thumb_key,
        is_archived: products.is_archived,
        created_at: products.created_at,
        updated_at: products.updated_at
      })
      .from(products)
      .innerJoin(categories, eq(products.category_id, categories.id))
      .where(eq(products.id, id))
      .limit(1);

    const row = rows[0];
    if (!row) return null;
    return {
      ...row,
      specs: parseSpecsJson(row.specs_json)
    };
  }

  async createProduct(input: CreateProductInput): Promise<ProductDTO> {
    const now = new Date().toISOString();
    const inserted = await this.db
      .insert(products)
      .values({
        category_id: input.category_id,
        name: input.name,
        base_price: input.base_price,
        stock_qty: input.stock_qty,
        low_stock_threshold: input.low_stock_threshold,
        specs_json: input.specs_json,
        image_key: input.image_key,
        thumb_key: input.thumb_key,
        is_archived: false,
        created_at: now,
        updated_at: now
      })
      .returning({ id: products.id });

    const newId = inserted[0]?.id;
    if (!newId) throw new Error('Failed to insert product');
    const created = await this.getProductById(newId);
    if (!created) throw new Error('Failed to load created product');
    return created;
  }

  async updateProduct(id: number, input: UpdateProductInput): Promise<ProductDTO | null> {
    const now = new Date().toISOString();
    await this.db
      .update(products)
      .set({
        ...input,
        updated_at: now
      })
      .where(eq(products.id, id));

    return this.getProductById(id);
  }
}
