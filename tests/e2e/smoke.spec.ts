import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('login, add product, create bill, and generate PDF', async ({ page }) => {
  const uniqueName = `Smoke Almirah ${Date.now()}`;

  // 1. Login
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await page.fill('#username', process.env.ADMIN_USERNAME || 'admin');
  await page.fill('#password', process.env.ADMIN_PASSWORD || 'ellora-admin-change-me');
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL('http://localhost:5173/');

  // 2. Add product
  await page.click('a[href="/catalog"]');
  await page.waitForLoadState('networkidle');
  await page.click('a[href="/catalog/new"]');
  await page.waitForLoadState('networkidle');
  await page.fill('#prod-name', uniqueName);
  await page.fill('#base-price', '14500');
  await page.fill('#stock-qty', '4');
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/catalog$/);

  // 3. Add to bill in Bill Mode
  await page.waitForLoadState('networkidle');
  await page.click('button:has-text("Bill")');
  await page.locator('main button', { hasText: uniqueName }).first().click();
  await page.locator('a[href="/bill"]').first().click();
  await page.waitForLoadState('networkidle');

  // 4. Complete checkout
  await page.fill('#cust-phone', '9988776655');
  await page.fill('#cust-name', 'Smoke Test Customer');
  await page.click('button[type="submit"]');
  await expect(page.locator('h2:has-text("Bill Saved:")')).toBeVisible();

  // 5. Generate & download PDF
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.click('button:has-text("Download PDF")')
  ]);
  const path = await download.path();
  expect(path).toBeTruthy();
  const bytes = readFileSync(path!);
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
});
