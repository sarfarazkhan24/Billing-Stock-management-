import { desc, eq, like, or } from 'drizzle-orm';
import type { AppDatabase } from '$lib/server/db';
import { customers, invoices, quotations } from '$lib/server/db/schema';

export interface CustomerDTO {
  id: number;
  phone: string;
  name: string;
  firm_name: string | null;
  address: string | null;
  created_at: string;
}

export interface CustomerSummaryDTO extends CustomerDTO {
  total_spend: number;
  total_paid: number;
  outstanding: number;
  invoice_count: number;
  quotation_count: number;
}

export class D1CustomersRepository {
  constructor(
    private readonly db: AppDatabase,
    private readonly d1: D1Database
  ) {}

  async search(query: string, limit = 10): Promise<CustomerDTO[]> {
    const q = query.trim();
    if (!q) {
      return this.db.select().from(customers).orderBy(desc(customers.id)).limit(limit);
    }
    const pattern = `%${q}%`;
    return this.db
      .select()
      .from(customers)
      .where(or(like(customers.phone, pattern), like(customers.name, pattern), like(customers.firm_name, pattern)))
      .orderBy(desc(customers.id))
      .limit(limit);
  }

  async listWithStats(search?: string): Promise<CustomerSummaryDTO[]> {
    const q = search?.trim() ?? '';
    const whereClause = q
      ? `WHERE c.phone LIKE ?1 OR c.name LIKE ?1 OR COALESCE(c.firm_name, '') LIKE ?1`
      : '';
    const sql = `
      SELECT
        c.id, c.phone, c.name, c.firm_name, c.address, c.created_at,
        COALESCE(inv.total_spend, 0) AS total_spend,
        COALESCE(inv.total_paid, 0) AS total_paid,
        COALESCE(inv.total_spend, 0) - COALESCE(inv.total_paid, 0) AS outstanding,
        COALESCE(inv.invoice_count, 0) AS invoice_count,
        COALESCE(qt.quotation_count, 0) AS quotation_count
      FROM customers c
      LEFT JOIN (
        SELECT customer_id,
          SUM(grand_total) AS total_spend,
          SUM(amount_paid) AS total_paid,
          COUNT(*) AS invoice_count
        FROM invoices
        GROUP BY customer_id
      ) inv ON inv.customer_id = c.id
      LEFT JOIN (
        SELECT customer_id, COUNT(*) AS quotation_count
        FROM quotations
        GROUP BY customer_id
      ) qt ON qt.customer_id = c.id
      ${whereClause}
      ORDER BY c.id DESC
      LIMIT 100
    `;
    const stmt = q ? this.d1.prepare(sql).bind(`%${q}%`) : this.d1.prepare(sql);
    const res = await stmt.all<CustomerSummaryDTO>();
    return res.results ?? [];
  }

  async getDetail(id: number) {
    const custRows = await this.db
      .select()
      .from(customers)
      .where(eq(customers.id, id))
      .limit(1);
    const customer = custRows[0];
    if (!customer) return null;

    const [custInvoices, custQuotes] = await Promise.all([
      this.db
        .select()
        .from(invoices)
        .where(eq(invoices.customer_id, id))
        .orderBy(desc(invoices.created_at)),
      this.db
        .select()
        .from(quotations)
        .where(eq(quotations.customer_id, id))
        .orderBy(desc(quotations.created_at))
    ]);

    const total_spend = custInvoices.reduce((s, i) => s + i.grand_total, 0);
    const total_paid = custInvoices.reduce((s, i) => s + i.amount_paid, 0);

    return {
      customer,
      stats: {
        total_spend,
        total_paid,
        outstanding: total_spend - total_paid
      },
      invoices: custInvoices,
      quotations: custQuotes
    };
  }
}
