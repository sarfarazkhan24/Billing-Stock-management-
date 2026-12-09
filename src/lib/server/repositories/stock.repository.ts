import { desc, eq, sql } from 'drizzle-orm';
import type { AppDatabase } from '$lib/server/db';
import { products, stock_movements } from '$lib/server/db/schema';

export type StockReason = 'restock' | 'adjustment' | 'sale' | 'return';

export interface StockMovementDTO {
  id: number;
  product_id: number;
  delta: number;
  reason: StockReason;
  invoice_id: number | null;
  note: string | null;
  created_at: string;
}

export interface AdjustStockInput {
  productId: number;
  delta: number;
  reason: StockReason;
  note?: string | null;
}

export interface StockRepository {
  getProductMovements(productId: number, limit?: number): Promise<StockMovementDTO[]>;
  adjustStock(input: AdjustStockInput): Promise<{ newQty: number }>;
}

export class D1StockRepository implements StockRepository {
  constructor(
    private readonly db: AppDatabase,
    private readonly d1: D1Database
  ) {}

  async getProductMovements(productId: number, limit = 50): Promise<StockMovementDTO[]> {
    return this.db
      .select({
        id: stock_movements.id,
        product_id: stock_movements.product_id,
        delta: stock_movements.delta,
        reason: stock_movements.reason,
        invoice_id: stock_movements.invoice_id,
        note: stock_movements.note,
        created_at: stock_movements.created_at
      })
      .from(stock_movements)
      .where(eq(stock_movements.product_id, productId))
      .orderBy(desc(stock_movements.created_at), desc(stock_movements.id))
      .limit(limit);
  }

  async adjustStock(input: AdjustStockInput): Promise<{ newQty: number }> {
    const rows = await this.db
      .select({ id: products.id, stock_qty: products.stock_qty })
      .from(products)
      .where(eq(products.id, input.productId))
      .limit(1);

    const existing = rows[0];
    if (!existing) {
      throw new Error('Product not found');
    }

    const nextQty = existing.stock_qty + input.delta;
    if (nextQty < 0) {
      throw new Error(`Insufficient stock (current: ${existing.stock_qty})`);
    }

    const now = new Date().toISOString();
    const noteVal = input.note?.trim() || null;

    await this.d1.batch([
      this.d1
        .prepare('UPDATE products SET stock_qty = stock_qty + ?, updated_at = ? WHERE id = ?')
        .bind(input.delta, now, input.productId),
      this.d1
        .prepare(
          'INSERT INTO stock_movements (product_id, delta, reason, invoice_id, note, created_at) VALUES (?, ?, ?, NULL, ?, ?)'
        )
        .bind(input.productId, input.delta, input.reason, noteVal, now)
    ]);

    return { newQty: nextQty };
  }
}
