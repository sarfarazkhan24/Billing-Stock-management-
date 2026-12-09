import { eq } from 'drizzle-orm';
import type { AppDatabase } from '$lib/server/db';
import { invoices, quotations } from '$lib/server/db/schema';
import { calculateDocumentTotals, calculateLineTotal } from '$lib/utils/billing';
import { getIndianFiscalYear } from '$lib/utils/fiscalYear';
import { D1SettingsRepository } from '$lib/server/repositories/settings.repository';

export interface CheckoutItemInput {
  product_id: number | null;
  description: string;
  spec_text: string;
  qty: number;
  unit_price: number;
  discount: number;
}

export interface CheckoutInput {
  idempotency_key?: string;
  quotation_id?: number | null;
  customer: {
    phone: string;
    name: string;
    firm_name?: string;
    address?: string;
  };
  items: CheckoutItemInput[];
  gst_enabled: boolean;
  gst_rate_bp: number;
  discount_total: number;
  payment_mode: 'cash' | 'upi' | 'bank';
  payment_status: 'paid' | 'partial' | 'pending';
  amount_paid: number;
  payment_note?: string;
}

// Short-lived in-memory idempotency cache (prevents double-tap duplicate bills)
const recentCheckouts = new Map<string, { invoiceId: number; number: string; expiresAt: number }>();

export async function executeAtomicCheckout(
  db: AppDatabase,
  d1: D1Database,
  input: CheckoutInput
): Promise<{ id: number; number: string; grand_total: number; payment_status: string }> {
  if (input.idempotency_key) {
    const cached = recentCheckouts.get(input.idempotency_key);
    if (cached && cached.expiresAt > Date.now()) {
      const existing = await db
        .select()
        .from(invoices)
        .where(eq(invoices.id, cached.invoiceId))
        .limit(1);
      if (existing[0]) {
        return {
          id: existing[0].id,
          number: existing[0].number,
          grand_total: existing[0].grand_total,
          payment_status: existing[0].payment_status
        };
      }
    }
  }

  if (input.quotation_id) {
    const qRows = await db
      .select({ id: quotations.id, status: quotations.status })
      .from(quotations)
      .where(eq(quotations.id, input.quotation_id))
      .limit(1);
    const quote = qRows[0];
    if (!quote) throw new Error('Quotation not found');
    if (quote.status === 'converted') {
      throw new Error('Quotation has already been converted to an invoice');
    }
  }

  // Recompute all totals on the server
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

  // Determine exact amount_paid & status
  let actualPaid = 0;
  let actualStatus: 'paid' | 'partial' | 'pending' = input.payment_status;
  if (actualStatus === 'paid') {
    actualPaid = totals.grandTotal;
  } else if (actualStatus === 'pending') {
    actualPaid = 0;
  } else {
    actualPaid = Math.min(totals.grandTotal, Math.max(0, Math.round(input.amount_paid)));
    if (actualPaid >= totals.grandTotal) actualStatus = 'paid';
    else if (actualPaid === 0) actualStatus = 'pending';
  }

  const settingsRepo = new D1SettingsRepository(db, d1);
  const allSettings = await settingsRepo.getAll();
  const invPrefix = (allSettings.invoice_prefix || 'INV').trim();
  const fiscalYear = getIndianFiscalYear();
  const now = new Date().toISOString();

  // Subquery expression for the allocated invoice number & id within the single batch
  const numberExpr = `(?1 || '/' || ?2 || '/' || printf('%04d', (SELECT last_no FROM doc_counters WHERE doc_type = 'INV' AND fiscal_year = ?2)))`;

  const stmts: D1PreparedStatement[] = [];

  // 1. Upsert customer
  stmts.push(
    d1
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

  // 2. Increment doc counter atomically
  stmts.push(
    d1
      .prepare(
        `INSERT INTO doc_counters (doc_type, fiscal_year, last_no)
         VALUES ('INV', ?, 1)
         ON CONFLICT(doc_type, fiscal_year) DO UPDATE SET last_no = last_no + 1`
      )
      .bind(fiscalYear)
  );

  // 3. Insert invoice
  stmts.push(
    d1
      .prepare(
        `INSERT INTO invoices (
           number, customer_id, quotation_id, gst_enabled, gst_rate_bp,
           subtotal, discount_total, cgst, sgst, grand_total,
           amount_paid, payment_status, created_at
         )
         VALUES (
           ${numberExpr},
           (SELECT id FROM customers WHERE phone = ?3),
           ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14
         )`
      )
      .bind(
        invPrefix,
        fiscalYear,
        input.customer.phone.trim(),
        input.quotation_id ?? null,
        input.gst_enabled ? 1 : 0,
        input.gst_rate_bp,
        totals.rawSubtotal,
        totals.discountTotal,
        totals.cgst,
        totals.sgst,
        totals.grandTotal,
        actualPaid,
        actualStatus,
        now
      )
  );

  // 4. Insert invoice items & stock decrements
  for (const item of input.items) {
    const lineTotal = calculateLineTotal(item.qty, item.unit_price, item.discount);
    stmts.push(
      d1
        .prepare(
          `INSERT INTO invoice_items (
             invoice_id, product_id, description, spec_text, qty, unit_price, discount, line_total
           )
           VALUES (
             (SELECT id FROM invoices WHERE number = ${numberExpr}),
             ?3, ?4, ?5, ?6, ?7, ?8, ?9
           )`
        )
        .bind(
          invPrefix,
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

    if (item.product_id) {
      stmts.push(
        d1
          .prepare(
            `UPDATE products
             SET stock_qty = MAX(0, stock_qty - ?), updated_at = ?
             WHERE id = ?`
          )
          .bind(item.qty, now, item.product_id)
      );

      stmts.push(
        d1
          .prepare(
            `INSERT INTO stock_movements (product_id, delta, reason, invoice_id, note, created_at)
             VALUES (
               ?3, ?4, 'sale',
               (SELECT id FROM invoices WHERE number = ${numberExpr}),
               ?5, ?6
             )`
          )
          .bind(
            invPrefix,
            fiscalYear,
            item.product_id,
            -item.qty,
            `Sale (${invPrefix}/${fiscalYear})`,
            now
          )
      );
    }
  }

  // 5. Insert initial payment if > 0
  if (actualPaid > 0) {
    stmts.push(
      d1
        .prepare(
          `INSERT INTO payments (invoice_id, mode, amount, paid_at, note)
           VALUES (
             (SELECT id FROM invoices WHERE number = ${numberExpr}),
             ?3, ?4, ?5, ?6
           )`
        )
        .bind(
          invPrefix,
          fiscalYear,
          input.payment_mode,
          actualPaid,
          now,
          input.payment_note?.trim() || null
        )
    );
  }

  // 6. Mark quotation converted if applicable
  if (input.quotation_id) {
    stmts.push(
      d1
        .prepare(
          `UPDATE quotations
           SET status = 'converted',
               converted_invoice_id = (SELECT id FROM invoices WHERE number = ${numberExpr})
           WHERE id = ?3`
        )
        .bind(invPrefix, fiscalYear, input.quotation_id)
    );
  }

  await d1.batch(stmts);

  // Read back the created invoice (latest invoice for this prefix+FY)
  const latestRows = await d1
    .prepare(
      `SELECT id, number, grand_total, payment_status
       FROM invoices
       WHERE number LIKE ?
       ORDER BY id DESC LIMIT 1`
    )
    .bind(`${invPrefix}/${fiscalYear}/%`)
    .all<{ id: number; number: string; grand_total: number; payment_status: string }>();

  const created = latestRows.results?.[0];
  if (!created) {
    throw new Error('Invoice created but could not be retrieved');
  }

  if (input.idempotency_key) {
    recentCheckouts.set(input.idempotency_key, {
      invoiceId: created.id,
      number: created.number,
      expiresAt: Date.now() + 60_000
    });
  }

  return created;
}
