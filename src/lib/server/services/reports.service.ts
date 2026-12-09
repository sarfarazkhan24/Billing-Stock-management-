export interface SalesReportFilters {
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
  paymentFilter?: 'all' | 'cash' | 'online';
  gstFilter?: 'all' | 'gst' | 'non_gst';
}

export interface SalesReportRow {
  id: number;
  number: string;
  created_at: string;
  customer_name: string;
  customer_phone: string;
  gst_enabled: number;
  cgst: number;
  sgst: number;
  grand_total: number;
  amount_paid: number;
  payment_status: string;
  primary_mode: string | null;
}

export async function getDashboardSummary(d1: D1Database) {
  const now = new Date();
  const todayPrefix = now.toISOString().slice(0, 10); // YYYY-MM-DD
  const monthPrefix = now.toISOString().slice(0, 7); // YYYY-MM

  const [todayRes, monthRes, stockRes, quoteRes, outstandingRes, lowStockRes] = await Promise.all([
    d1
      .prepare(
        `SELECT COALESCE(SUM(grand_total), 0) AS total, COUNT(*) AS cnt FROM invoices WHERE created_at LIKE ?`
      )
      .bind(`${todayPrefix}%`)
      .first<{ total: number; cnt: number }>(),
    d1
      .prepare(
        `SELECT COALESCE(SUM(grand_total), 0) AS total, COUNT(*) AS cnt FROM invoices WHERE created_at LIKE ?`
      )
      .bind(`${monthPrefix}%`)
      .first<{ total: number; cnt: number }>(),
    d1
      .prepare(
        `SELECT COALESCE(SUM(stock_qty), 0) AS total_items FROM products WHERE is_archived = 0`
      )
      .first<{ total_items: number }>(),
    d1
      .prepare(
        `SELECT COUNT(*) AS cnt FROM quotations WHERE status IN ('draft', 'sent', 'approved')`
      )
      .first<{ cnt: number }>(),
    d1
      .prepare(
        `SELECT COALESCE(SUM(grand_total - amount_paid), 0) AS due FROM invoices WHERE payment_status != 'paid'`
      )
      .first<{ due: number }>(),
    d1
      .prepare(
        `SELECT p.id, p.name, p.stock_qty, p.low_stock_threshold, c.name AS category_name
         FROM products p
         INNER JOIN categories c ON c.id = p.category_id
         WHERE p.is_archived = 0 AND p.stock_qty <= p.low_stock_threshold
         ORDER BY p.stock_qty ASC, p.id ASC
         LIMIT 20`
      )
      .all<{
        id: number;
        name: string;
        stock_qty: number;
        low_stock_threshold: number;
        category_name: string;
      }>()
  ]);

  return {
    todaySales: todayRes?.total ?? 0,
    todayCount: todayRes?.cnt ?? 0,
    monthSales: monthRes?.total ?? 0,
    monthCount: monthRes?.cnt ?? 0,
    totalStockItems: stockRes?.total_items ?? 0,
    pendingQuotations: quoteRes?.cnt ?? 0,
    outstandingPayments: outstandingRes?.due ?? 0,
    lowStockItems: lowStockRes.results ?? []
  };
}

export async function getSalesReport(d1: D1Database, filters: SalesReportFilters) {
  const conditions: string[] = [];
  const binds: (string | number)[] = [];

  if (filters.from) {
    conditions.push(`i.created_at >= ?`);
    binds.push(`${filters.from}T00:00:00.000Z`);
  }
  if (filters.to) {
    conditions.push(`i.created_at <= ?`);
    binds.push(`${filters.to}T23:59:59.999Z`);
  }
  if (filters.gstFilter === 'gst') {
    conditions.push(`i.gst_enabled = 1`);
  } else if (filters.gstFilter === 'non_gst') {
    conditions.push(`i.gst_enabled = 0`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT
      i.id, i.number, i.created_at, i.gst_enabled, i.cgst, i.sgst,
      i.grand_total, i.amount_paid, i.payment_status,
      c.name AS customer_name, c.phone AS customer_phone,
      (SELECT mode FROM payments p WHERE p.invoice_id = i.id ORDER BY p.id ASC LIMIT 1) AS primary_mode
    FROM invoices i
    INNER JOIN customers c ON c.id = i.customer_id
    ${whereClause}
    ORDER BY i.created_at DESC, i.id DESC
    LIMIT 500
  `;

  const res = await d1.prepare(sql).bind(...binds).all<SalesReportRow>();
  let rows = res.results ?? [];

  if (filters.paymentFilter === 'cash') {
    rows = rows.filter((r) => r.primary_mode === 'cash');
  } else if (filters.paymentFilter === 'online') {
    rows = rows.filter((r) => r.primary_mode === 'upi' || r.primary_mode === 'bank');
  }

  const totals = rows.reduce(
    (acc, r) => {
      acc.totalSales += r.grand_total;
      acc.totalPaid += r.amount_paid;
      acc.totalTax += r.cgst + r.sgst;
      return acc;
    },
    { totalSales: 0, totalPaid: 0, totalTax: 0 }
  );

  return {
    rows,
    totals: {
      ...totals,
      outstanding: totals.totalSales - totals.totalPaid,
      count: rows.length
    }
  };
}
