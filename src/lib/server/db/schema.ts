import { sql } from 'drizzle-orm';
import {
  sqliteTable,
  integer,
  text,
  primaryKey,
  index
} from 'drizzle-orm/sqlite-core';

export const admin = sqliteTable('admin', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull().unique(),
  password_hash: text('password_hash').notNull(),
  created_at: text('created_at')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
});

export const sessions = sqliteTable('sessions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  admin_id: integer('admin_id')
    .notNull()
    .references(() => admin.id, { onDelete: 'cascade' }),
  token_hash: text('token_hash').notNull().unique(),
  expires_at: text('expires_at').notNull()
});

export const categories = sqliteTable('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
  sort_order: integer('sort_order').notNull().default(0)
});

export const products = sqliteTable(
  'products',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    category_id: integer('category_id')
      .notNull()
      .references(() => categories.id),
    name: text('name').notNull(),
    base_price: integer('base_price').notNull(), // paise
    stock_qty: integer('stock_qty').notNull().default(0),
    low_stock_threshold: integer('low_stock_threshold').notNull().default(2),
    specs_json: text('specs_json').notNull().default('{}'),
    image_key: text('image_key'),
    thumb_key: text('thumb_key'),
    is_archived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
    created_at: text('created_at')
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    updated_at: text('updated_at')
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
  },
  (table) => [index('idx_products_cat_archived').on(table.category_id, table.is_archived)]
);

export const stock_movements = sqliteTable(
  'stock_movements',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    product_id: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    delta: integer('delta').notNull(),
    reason: text('reason', { enum: ['restock', 'adjustment', 'sale', 'return'] }).notNull(),
    invoice_id: integer('invoice_id'),
    note: text('note'),
    created_at: text('created_at')
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
  },
  (table) => [index('idx_stock_movements_prod_created').on(table.product_id, table.created_at)]
);

export const customers = sqliteTable(
  'customers',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    phone: text('phone').notNull().unique(),
    name: text('name').notNull(),
    firm_name: text('firm_name'),
    address: text('address'),
    created_at: text('created_at')
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
  },
  (table) => [index('idx_customers_phone').on(table.phone)]
);

export const quotations = sqliteTable('quotations', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  number: text('number').notNull().unique(),
  customer_id: integer('customer_id')
    .notNull()
    .references(() => customers.id),
  status: text('status', { enum: ['draft', 'sent', 'approved', 'converted'] })
    .notNull()
    .default('draft'),
  gst_enabled: integer('gst_enabled', { mode: 'boolean' }).notNull().default(true),
  gst_rate_bp: integer('gst_rate_bp').notNull().default(1800), // basis points, 1800 = 18.00%
  discount_total: integer('discount_total').notNull().default(0), // paise
  subtotal: integer('subtotal').notNull().default(0), // paise
  tax_total: integer('tax_total').notNull().default(0), // paise
  grand_total: integer('grand_total').notNull().default(0), // paise
  notes: text('notes'),
  valid_until: text('valid_until'),
  converted_invoice_id: integer('converted_invoice_id'),
  created_at: text('created_at')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
});

export const quotation_items = sqliteTable('quotation_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  quotation_id: integer('quotation_id')
    .notNull()
    .references(() => quotations.id, { onDelete: 'cascade' }),
  product_id: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
  description: text('description').notNull(),
  spec_text: text('spec_text').notNull().default(''),
  qty: integer('qty').notNull(),
  unit_price: integer('unit_price').notNull(), // paise
  discount: integer('discount').notNull().default(0), // paise
  line_total: integer('line_total').notNull() // paise
});

export const invoices = sqliteTable(
  'invoices',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    number: text('number').notNull().unique(),
    customer_id: integer('customer_id')
      .notNull()
      .references(() => customers.id),
    quotation_id: integer('quotation_id').references(() => quotations.id, {
      onDelete: 'set null'
    }),
    gst_enabled: integer('gst_enabled', { mode: 'boolean' }).notNull().default(true),
    gst_rate_bp: integer('gst_rate_bp').notNull().default(1800),
    subtotal: integer('subtotal').notNull(), // paise
    discount_total: integer('discount_total').notNull().default(0), // paise
    cgst: integer('cgst').notNull().default(0), // paise
    sgst: integer('sgst').notNull().default(0), // paise
    grand_total: integer('grand_total').notNull(), // paise
    amount_paid: integer('amount_paid').notNull().default(0), // paise
    payment_status: text('payment_status', { enum: ['paid', 'partial', 'pending'] })
      .notNull()
      .default('paid'),
    created_at: text('created_at')
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
  },
  (table) => [
    index('idx_invoices_created_at').on(table.created_at),
    index('idx_invoices_customer_id').on(table.customer_id)
  ]
);

export const invoice_items = sqliteTable('invoice_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  invoice_id: integer('invoice_id')
    .notNull()
    .references(() => invoices.id, { onDelete: 'cascade' }),
  product_id: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
  description: text('description').notNull(),
  spec_text: text('spec_text').notNull().default(''),
  qty: integer('qty').notNull(),
  unit_price: integer('unit_price').notNull(), // paise
  discount: integer('discount').notNull().default(0), // paise
  line_total: integer('line_total').notNull() // paise
});

export const payments = sqliteTable('payments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  invoice_id: integer('invoice_id')
    .notNull()
    .references(() => invoices.id, { onDelete: 'cascade' }),
  mode: text('mode', { enum: ['cash', 'upi', 'bank'] }).notNull(),
  amount: integer('amount').notNull(), // paise
  paid_at: text('paid_at')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  note: text('note')
});

export const doc_counters = sqliteTable(
  'doc_counters',
  {
    doc_type: text('doc_type').notNull(),
    fiscal_year: text('fiscal_year').notNull(),
    last_no: integer('last_no').notNull().default(0)
  },
  (table) => [primaryKey({ columns: [table.doc_type, table.fiscal_year] })]
);

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull()
});

export const media = sqliteTable('media', {
  key: text('key').primaryKey(),
  content_type: text('content_type').notNull(),
  data_base64: text('data_base64').notNull(),
  created_at: text('created_at')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
});
