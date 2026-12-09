import { eq } from 'drizzle-orm';
import type { AppDatabase } from '$lib/server/db';
import { customers, quotation_items, quotations } from '$lib/server/db/schema';
import { calculateDocumentTotals, calculateLineTotal } from '$lib/utils/billing';
import { getIndianFiscalYear } from '$lib/utils/fiscalYear';
import { D1SettingsRepository } from '$lib/server/repositories/settings.repository';

export interface CreateQuotationInput {
  customer: {
    phone: string;
    name: string;
    firm_name?: string;
    address?: string;
  };
  items: {
    product_id: number | null;
    description: string;
    spec_text: string;
    qty: number;
    unit_price: number;
    discount: number;
  }[];
  status: 'draft' | 'sent' | 'approved';
  gst_enabled: boolean;
  gst_rate_bp: number;
  discount_total: number;
  valid_until?: string;
  notes?: string;
}

export class D1QuotationsRepository {
  constructor(
    private readonly db: AppDatabase,
    private readonly d1: D1Database
  ) {}

  async list(params?: { status?: string; search?: string; limit?: number }) {
    const q = params?.search?.trim() ?? '';
    const status = params?.status?.trim() ?? '';
    const limit = params?.limit ?? 100;

    const conditions: string[] = [];
    const binds: string[] = [];
    if (status && status !== 'all') {
      conditions.push(`q.status = ?`);
      binds.push(status);
    }
    if (q) {
      conditions.push(
        `(q.number LIKE ? OR c.name LIKE ? OR c.phone LIKE ? OR COALESCE(c.firm_name, '') LIKE ?)`
      );
      const pat = `%${q}%`;
      binds.push(pat, pat, pat, pat);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT
        q.*,
        c.name AS customer_name,
        c.phone AS customer_phone,
        c.firm_name AS customer_firm_name
      FROM quotations q
      INNER JOIN customers c ON c.id = q.customer_id
      ${whereClause}
      ORDER BY q.created_at DESC, q.id DESC
      LIMIT ${limit}
    `;

    const res = await this.d1.prepare(sql).bind(...binds).all();
    return res.results ?? [];
  }

  async getById(id: number) {
    const rows = await this.db.select().from(quotations).where(eq(quotations.id, id)).limit(1);
    const quotation = rows[0];
    if (!quotation) return null;

    const [custRows, items] = await Promise.all([
      this.db.select().from(customers).where(eq(customers.id, quotation.customer_id)).limit(1),
      this.db.select().from(quotation_items).where(eq(quotation_items.quotation_id, id))
    ]);

    return {
      quotation,
      customer: custRows[0] ?? null,
      items
    };
  }

  async create(input: CreateQuotationInput) {
    const totals = calculateDocumentTotals({
      items: input.items.map((i) => ({
        qty: i.qty,
        unitPrice: i.unit_price,
        discount: i.discount
      })),
      overallDiscountPaise: input.discount_total,
      gstEnabled: input.gst_enabled,
      gstRateBp: input.gst_rate_bp
    });

    const settingsRepo = new D1SettingsRepository(this.db, this.d1);
    const allSettings = await settingsRepo.getAll();
    const qtPrefix = (allSettings.quotation_prefix || 'QT').trim();
    const fiscalYear = getIndianFiscalYear();
    const now = new Date().toISOString();

    const numberExpr = `(?1 || '/' || ?2 || '/' || printf('%04d', (SELECT last_no FROM doc_counters WHERE doc_type = 'QT' AND fiscal_year = ?2)))`;

    const stmts: D1PreparedStatement[] = [];

    stmts.push(
      this.d1
        .prepare(
          `INSERT INTO customers (phone, name, firm_name, address, created_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(phone) DO UPDATE SET
             name = excluded.name,
             firm_name = COALESCE(NULLIF(excluded.firm_name, ''), customers.firm_name),
             address = COALESCE(NULLIF(excluded.address, ''), customers.address)`
        )
        .bind(
          input.customer.phone.trim(),
          input.customer.name.trim(),
          input.customer.firm_name?.trim() || null,
          input.customer.address?.trim() || null,
          now
        )
    );

    stmts.push(
      this.d1
        .prepare(
          `INSERT INTO doc_counters (doc_type, fiscal_year, last_no)
           VALUES ('QT', ?, 1)
           ON CONFLICT(doc_type, fiscal_year) DO UPDATE SET last_no = last_no + 1`
        )
        .bind(fiscalYear)
    );

    stmts.push(
      this.d1
        .prepare(
          `INSERT INTO quotations (
             number, customer_id, status, gst_enabled, gst_rate_bp,
             discount_total, subtotal, tax_total, grand_total,
             notes, valid_until, created_at
           )
           VALUES (
             ${numberExpr},
             (SELECT id FROM customers WHERE phone = ?3),
             ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13
           )`
        )
        .bind(
          qtPrefix,
          fiscalYear,
          input.customer.phone.trim(),
          input.status,
          input.gst_enabled ? 1 : 0,
          input.gst_rate_bp,
          totals.discountTotal,
          totals.rawSubtotal,
          totals.taxTotal,
          totals.grandTotal,
          input.notes?.trim() || null,
          input.valid_until?.trim() || null,
          now
        )
    );

    for (const item of input.items) {
      const lineTotal = calculateLineTotal(item.qty, item.unit_price, item.discount);
      stmts.push(
        this.d1
          .prepare(
            `INSERT INTO quotation_items (
               quotation_id, product_id, description, spec_text, qty, unit_price, discount, line_total
             )
             VALUES (
               (SELECT id FROM quotations WHERE number = ${numberExpr}),
               ?3, ?4, ?5, ?6, ?7, ?8, ?9
             )`
          )
          .bind(
            qtPrefix,
            fiscalYear,
            item.product_id ?? null,
            item.description.trim(),
            item.spec_text.trim(),
            item.qty,
            item.unit_price,
            item.discount,
            lineTotal
          )
      );
    }

    await this.d1.batch(stmts);

    const latest = await this.d1
      .prepare(
        `SELECT id, number, grand_total, status FROM quotations WHERE number LIKE ? ORDER BY id DESC LIMIT 1`
      )
      .bind(`${qtPrefix}/${fiscalYear}/%`)
      .all<{ id: number; number: string; grand_total: number; status: string }>();

    const created = latest.results?.[0];
    if (!created) throw new Error('Quotation created but could not be retrieved');
    return created;
  }

  async updateStatus(id: number, status: 'draft' | 'sent' | 'approved') {
    const existing = await this.db
      .select({ id: quotations.id, status: quotations.status })
      .from(quotations)
      .where(eq(quotations.id, id))
      .limit(1);

    if (!existing[0]) throw new Error('Quotation not found');
    if (existing[0].status === 'converted') {
      throw new Error('Converted quotation cannot change status');
    }

    await this.db.update(quotations).set({ status }).where(eq(quotations.id, id));
    return this.getById(id);
  }
}
