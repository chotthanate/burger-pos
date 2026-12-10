import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base = process.env.QA_URL || 'http://127.0.0.1:4193/burger-pos/';
const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  let stock = 50, loseResponse = false, refuseRetry = false, stockCalls = 0;
  const received = new Set(), settingsRows = new Map();
  const centralId = '00000000-0000-4000-8000-000000000001';
  const ingredient = { id: 'qa-bread', name: 'QA ขนมปัง', unit: 'ชิ้น', stock: 50, minimumStock: 0, category: 'QA', centralItemId: centralId };
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(base).origin) return route.continue();
    const body = route.request().postDataJSON();
    const json = value => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(value) });
    if (url.pathname.endsWith('/pos_device_bootstrap')) return json({ inventory: [{ central_item_id: centralId, name: ingredient.name, quantity: stock, unit: 'ชิ้น' }] });
    if (url.pathname.endsWith('/burger_purchase_receipts')) return json([]);
    if (url.pathname.endsWith('/pos_sync_event')) {
      if (body.event.event_type !== 'STOCK_ADJUST') return json({ status: 'processed' });
      stockCalls++;
      if (refuseRetry) return route.abort();
      const id = body.event.external_id, duplicate = received.has(id);
      if (!duplicate) { stock += body.event.stock_deltas[0].quantity_delta; received.add(id); }
      if (loseResponse) { loseResponse = false; refuseRetry = true; return route.abort(); }
      return json({ status: duplicate ? 'duplicate' : 'processed' });
    }
    if (url.pathname.endsWith('/pos_save_recipe')) return json({ status: 'saved' });
    if (url.pathname.endsWith('/pos_app_state')) {
      if (route.request().method() === 'GET') return json([...settingsRows.values()]);
      for (const row of Array.isArray(body) ? body : [body]) if (row?.key) settingsRows.set(row.key, row);
      return json([]);
    }
    return route.abort();
  });
  await context.addInitScript(({ ingredient }) => {
    if (localStorage.getItem('qa-seeded')) return;
    localStorage.setItem('qa-seeded', 'true');
    localStorage.setItem('boy-burger-central-device-token', 'qa-only-not-real');
    const values = {
      ingredients: [ingredient], ingredientCategories: ['QA'], menuCategories: ['QA'],
      products: [{ id: 'qa-product', name: 'QA Burger', category: 'QA', price: 10, active: true }],
      recipes: [{ productId: 'qa-product', ingredientId: ingredient.id, quantity: 1 }],
      modifierRecipes: [], modifiers: [],
      settings: { testModeEnabled: false, defaultPrintOptions: { kitchen: false, receipt: false } },
    };
    for (const [key, value] of Object.entries(values)) localStorage.setItem(`burger-pos.${key}`, JSON.stringify(value));
  }, { ingredient });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  const inventory = async () => {
    const open = page.getByRole('button', { name: 'เปิดเมนูหลัก' });
    if (await open.isVisible()) await open.click();
    await page.locator('.nav-button').filter({ hasText: 'วัตถุดิบ' }).click();
  };
  await page.goto(base); await inventory();
  await page.locator('.inventory-card').filter({ hasText: ingredient.name }).click();
  await page.getByLabel('จำนวนต่อแพ็ก', { exact: true }).fill('10');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await page.getByText('5 แพ็ก', { exact: true }).waitFor();
  await page.locator('.inventory-card').click();
  await page.getByLabel('จำนวน', { exact: true }).fill('5');
  await page.getByRole('button', { name: 'บันทึกการปรับ', exact: true }).click();
  await page.getByText(/ฐานกลางยืนยันการปรับแล้ว/).waitFor();
  await page.locator('.inventory-card').getByText('5 แพ็ก + 5 ชิ้น', { exact: true }).waitFor();
  assert.equal(stock, 55); assert.equal(received.size, 1);
  // Simulate an old settings snapshot after a reload: it must not roll stock back.
  settingsRows.set('ingredients', { key: 'ingredients', payload: [{ ...ingredient, stock: 1, unitsPerPack: 10 }] });
  await page.reload(); await inventory();
  await page.getByText('5 แพ็ก + 5 ชิ้น', { exact: true }).waitFor();
  await page.locator('.inventory-card').click();
  loseResponse = true;
  await page.getByLabel('จำนวน', { exact: true }).fill('2');
  await page.getByRole('button', { name: 'บันทึกการปรับ', exact: true }).click();
  await page.getByText(/บันทึกคิวในเครื่องแล้ว/).waitFor();
  assert.equal(stock, 57); assert.equal(received.size, 2);
  assert.equal(await page.getByRole('button', { name: 'บันทึกการปรับ', exact: true }).isDisabled(), true);
  refuseRetry = false;
  await page.reload(); await inventory();
  await page.getByText('5 แพ็ก + 7 ชิ้น', { exact: true }).waitFor();
  assert.equal(stock, 57); assert.equal(received.size, 2); assert.ok(stockCalls >= 3);
  await page.locator('.inventory-card').click();
  await page.getByLabel('จำนวนต่อแพ็ก', { exact: true }).fill('');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await page.getByText('57 ชิ้น', { exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.screenshot({ path: '/private/tmp/burger-stock-390.png', fullPage: true });
  await page.getByRole('button', { name: 'เปิดเมนูหลัก' }).click();
  await page.locator('.nav-button').filter({ hasText: 'รายการสินค้า' }).click();
  await page.locator('.admin-product').first().click();
  await page.getByLabel('นับสต็อกเมื่อขายสินค้านี้', { exact: true }).uncheck();
  await page.getByRole('button', { name: 'บันทึกรายการสินค้า', exact: true }).click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('burger-pos.products'))[0].trackStock === false);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('burger-pos.recipes')).length), 1);
  assert.deepEqual(errors, []);
  console.log('PASS: pack/no-pack editing, Central adjustment, stale settings, lost response/reload retry without duplicate stock, 390px layout');
} finally { await browser.close(); }
