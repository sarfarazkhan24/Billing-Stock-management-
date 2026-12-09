import { desc, eq } from 'drizzle-orm';
import type { AppDatabase } from '$lib/server/db';
import { customers, invoice_items, invoices, payments } from '$lib/server/db/schema';

export class D1InvoicesRepository {
  constructor(
    private readonly db: AppDatabase,
    private readonly d1: D1Database
  ) {}

  async list(params?: { search?: string; limit?: number }) {
    const q = params?.search?.trim() ?? '';
    const limit = params?.limit ?? 50;
    const whereClause = q
      ? `WHERE i.number LIKE ?1 OR c.name LIKE ?1 OR c.phone LIKE ?1 OR COALESCE(c.firm_name, '') LIKE ?1`
      : '';
    const sql = `
      SELECT
        i.*,
        c.name AS customer_name,
        c.phone AS customer_phone,
        c.firm_name AS customer_firm_name
      FROM invoices i
      INNER JOIN customers c ON c.id = i.customer_id
      ${whereClause}
      ORDER BY i.created_at DESC, i.id DESC
      LIMIT ${limit}
    `;
    const stmt = q ? this.d1.prepare(sql).bind(`%${q}%`) : this.d1.prepare(sql);
    const res = await stmt.all();
    return res.results ?? [];
  }

  async getById(id: number) {
    const invRows = await this.db.select().from(invoices).where(eq(invoices.id, id)).limit(1);
    const invoice = invRows[0];
    if (!invoice) return null;

    const [custRows, items, paymentRows] = await Promise.all([
      this.db.select().from(customers).where(eq(customers.id, invoice.customer_id)).limit(1),
      this.db.select().from(invoice_items).where(eq(invoice_items.invoice_id, id)),
      this.db
        .select()
        .from(payments)
        .where(eq(payments.invoice_id, id))
        .orderBy(desc(payments.paid_at))
    ]);

    return {
      invoice,
      customer: custRows[0] ?? null,
      items,
      payments: paymentRows
    };
  }

  async addPayment(params: {
    invoiceId: number;
    mode: 'cash' | 'upi' | 'bank';
    amount: number;
    note?: string;
  }) {
    const invRows = await this.db
      .select()
      .from(invoices)
      .where(eq(invoices.id, params.invoiceId))
      .limit(1);
    const invoice = invRows[0];
    if (!invoice) throw new Error('Invoice not found');

    const nextPaid = invoice.amount_paid + params.amount;
    const nextStatus =
      nextPaid >= invoice.grand_total ? 'paid' : nextPaid > 0 ? 'partial' : 'pending';
    const now = new Date().toISOString();

    await this.d1.batch([
      this.d1
        .prepare(
          'INSERT INTO payments (invoice_id, mode, amount, paid_at, note) VALUES (?, ?, ?, ?, ?)'
        )
        .bind(params.invoiceId, params.mode, params.amount, now, params.note?.trim() || null),
      this.d1
        .prepare('UPDATE invoices SET amount_paid = ?, payment_status = ? WHERE id = ?')
        .bind(nextPaid, nextStatus, params.invoiceId)
    ]);

    return this.getById(params.invoiceId);
  }
}
