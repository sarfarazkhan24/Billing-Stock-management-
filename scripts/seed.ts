import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { hashPassword } from '../src/lib/server/auth/crypto';

function loadEnv() {
  const envPath = resolve(process.cwd(), '.env');
  try {
    const content = readFileSync(envPath, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx === -1) continue;
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore if .env does not exist
  }
}

function sqlStr(val: string | null): string {
  if (val === null) return 'NULL';
  return `'${val.replace(/'/g, "''")}'`;
}

async function main() {
  loadEnv();
  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'ellora-admin-change-me';
  const isRemote = process.argv.includes('--remote');

  const passwordHash = await hashPassword(password);

  const lines: string[] = [];

  // 1. Admin account
  lines.push(
    `INSERT INTO admin (username, password_hash) VALUES (${sqlStr(username)}, ${sqlStr(passwordHash)}) ON CONFLICT(username) DO UPDATE SET password_hash = excluded.password_hash;`
  );

  // 2. Categories
  const categories = [
    { name: 'Steel Almirah', sort: 1 },
    { name: 'Dual Desk', sort: 2 },
    { name: 'Table', sort: 3 },
    { name: 'Rack', sort: 4 },
    { name: 'Other', sort: 5 }
  ];
  for (const c of categories) {
    lines.push(
      `INSERT INTO categories (name, sort_order) VALUES (${sqlStr(c.name)}, ${c.sort}) ON CONFLICT(name) DO UPDATE SET sort_order = excluded.sort_order;`
    );
  }

  // 3. Default Settings
  const defaultSettings: Record<string, string> = {
    firm_name: 'Ellora Steel Furniture',
    firm_gstin: '',
    firm_address: 'Main Market Road, Steel Bazaar',
    firm_phone: '9876543210',
    firm_terms:
      '1. Goods once sold will not be taken back.\n2. Subject to local jurisdiction.\n3. Delivery & fitting charges extra unless specified.',
    default_gst_rate_bp: '1800',
    low_stock_default: '2',
    invoice_prefix: 'INV',
    quotation_prefix: 'QT',
    logo_key: '',
    signature_key: ''
  };

  for (const [k, v] of Object.entries(defaultSettings)) {
    lines.push(
      `INSERT INTO settings (key, value) VALUES (${sqlStr(k)}, ${sqlStr(v)}) ON CONFLICT(key) DO NOTHING;`
    );
  }

  // 4. Sample Products (12 Almirahs + Dual Desks, Tables, Racks)
  const sampleProducts = [
    // Steel Almirahs (12 models)
    {
      cat: 'Steel Almirah',
      name: 'Maharaja 2-Door Almirah 78x36"',
      price: 1650000,
      qty: 6,
      thresh: 2,
      specs: { doors: '2-Door', gauge: '20G', mirror: 'Yes', color: 'Teak Brown' }
    },
    {
      cat: 'Steel Almirah',
      name: 'Classic 2-Door Almirah 72x34"',
      price: 1280000,
      qty: 8,
      thresh: 2,
      specs: { doors: '2-Door', gauge: '22G', mirror: 'No', color: 'Grey' }
    },
    {
      cat: 'Steel Almirah',
      name: 'Royal 3-Door Wardrobe 78x54"',
      price: 2650000,
      qty: 3,
      thresh: 2,
      specs: { doors: '3-Door', gauge: '20G', mirror: 'Yes', color: 'Ivory' }
    },
    {
      cat: 'Steel Almirah',
      name: 'Heavy Duty 2-Door Locker Almirah',
      price: 2150000,
      qty: 4,
      thresh: 2,
      specs: { doors: '2-Door', gauge: '18G', mirror: 'Yes', color: 'Slate Blue' }
    },
    {
      cat: 'Steel Almirah',
      name: 'Compact Hostel Almirah 66x30"',
      price: 980000,
      qty: 11,
      thresh: 3,
      specs: { doors: '2-Door', gauge: '22G', mirror: 'No', color: 'Olive Grey' }
    },
    {
      cat: 'Steel Almirah',
      name: 'Bridal 3-Door Mirror Almirah',
      price: 2950000,
      qty: 2,
      thresh: 2,
      specs: { doors: '3-Door', gauge: '18G', mirror: 'Yes', color: 'Maroon' }
    },
    {
      cat: 'Steel Almirah',
      name: 'Office File Almirah 78x36"',
      price: 1420000,
      qty: 5,
      thresh: 2,
      specs: { doors: '2-Door', gauge: '20G', mirror: 'No', color: 'Light Grey' }
    },
    {
      cat: 'Steel Almirah',
      name: 'Glass Door Bookcase Almirah',
      price: 1580000,
      qty: 1,
      thresh: 2,
      specs: { doors: '2-Door', gauge: '20G', mirror: 'No', color: 'Dark Grey' }
    },
    {
      cat: 'Steel Almirah',
      name: '4-Door Family Jumbo Almirah',
      price: 3400000,
      qty: 2,
      thresh: 1,
      specs: { doors: '4-Door', gauge: '18G', mirror: 'Yes', color: 'Walnut' }
    },
    {
      cat: 'Steel Almirah',
      name: 'Powder Coated 2-Door Deluxe',
      price: 1790000,
      qty: 7,
      thresh: 2,
      specs: { doors: '2-Door', gauge: '20G', mirror: 'Yes', color: 'Cream' }
    },
    {
      cat: 'Steel Almirah',
      name: 'Single Door Slim Almirah 72x20"',
      price: 890000,
      qty: 4,
      thresh: 2,
      specs: { doors: '1-Door', gauge: '22G', mirror: 'No', color: 'Grey' }
    },
    {
      cat: 'Steel Almirah',
      name: 'Safe Vault Tijori Almirah 60x30"',
      price: 2450000,
      qty: 0,
      thresh: 1,
      specs: { doors: '2-Door', gauge: '16G', mirror: 'No', color: 'Charcoal' }
    },
    // Dual Desks
    {
      cat: 'Dual Desk',
      name: 'School Dual Desk (Standard)',
      price: 420000,
      qty: 18,
      thresh: 5,
      specs: { dimensions: '42x16x30 in', material: 'MS Square Pipe + Ply', seating_capacity: '2 Students' }
    },
    {
      cat: 'Dual Desk',
      name: 'Senior College Dual Desk',
      price: 495000,
      qty: 10,
      thresh: 4,
      specs: { dimensions: '48x18x30 in', material: '18G CR Pipe + Pre-lam', seating_capacity: '2 Students' }
    },
    // Tables & Racks
    {
      cat: 'Table',
      name: 'Executive Steel Office Table 4x2 ft',
      price: 680000,
      qty: 5,
      thresh: 2,
      specs: { dimensions: '48x24x30 in', material: 'CRCA Steel + Laminate Top', seating_capacity: '1' }
    },
    {
      cat: 'Rack',
      name: '5-Shelf Slotted Angle Rack 6ft',
      price: 380000,
      qty: 9,
      thresh: 3,
      specs: { dimensions: '72x36x15 in', material: '14G Angle + 20G Shelf', seating_capacity: 'N/A' }
    }
  ];

  // Only insert sample products if products table is currently empty
  for (const p of sampleProducts) {
    lines.push(
      `INSERT INTO products (category_id, name, base_price, stock_qty, low_stock_threshold, specs_json)
       SELECT c.id, ${sqlStr(p.name)}, ${p.price}, ${p.qty}, ${p.thresh}, ${sqlStr(JSON.stringify(p.specs))}
       FROM categories c
       WHERE c.name = ${sqlStr(p.cat)}
       AND NOT EXISTS (SELECT 1 FROM products WHERE name = ${sqlStr(p.name)});`
    );
  }

  const tmpFile = resolve(process.cwd(), '.seed-tmp.sql');
  writeFileSync(tmpFile, lines.join('\n'), 'utf8');

  try {
    const flag = isRemote ? '--remote' : '--local';
    execSync(`npx wrangler d1 execute ellora-db ${flag} --file="${tmpFile}"`, {
      stdio: 'inherit'
    });
    console.log(`Seeded ellora-db (${flag}) successfully. Admin user: ${username}`);
  } finally {
    try {
      unlinkSync(tmpFile);
    } catch {
      // ignore
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
