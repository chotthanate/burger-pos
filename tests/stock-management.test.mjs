import test from 'node:test';
import assert from 'node:assert/strict';
import { formatPackStock, normalizePackSize, makeStockAdjustmentJob, mergeIngredientSettings } from '../src/lib/stockManagement.js';
import { getProductRequirements, getCartRequirements, getOrderRequirements } from '../src/lib/posLogic.js';
import fs from 'node:fs';
import vm from 'node:vm';

test('pack display preserves totals and supports no-pack, zero, fractions and negative balances', () => {
  assert.equal(formatPackStock(55, 10, 'ชิ้น'), '5 แพ็ก + 5 ชิ้น');
  assert.equal(formatPackStock(50, 10, 'ชิ้น'), '5 แพ็ก');
  assert.equal(formatPackStock(5, 10, 'ชิ้น'), '0 แพ็ก + 5 ชิ้น');
  assert.equal(formatPackStock(55, 0, 'ชิ้น'), '55 ชิ้น');
  assert.equal(formatPackStock(-5, 10, 'ชิ้น'), '-5 ชิ้น');
  assert.equal(formatPackStock(10.5, 10, 'กก.'), '1 แพ็ก + 0.5 กก.');
  assert.equal(normalizePackSize(''), 0);
  for (const value of [-1, 1.5, Infinity, 'invalid']) assert.throws(() => normalizePackSize(value));
});
test('stock adjustment requires explicit Central mapping and retains exact delta/id across retries', () => {
  assert.throws(() => makeStockAdjustmentJob({ id: 'a' }, 1, 'test', 'uuid'), /ไม่ผูก/);
  const ingredient = { id: 'a', centralItemId: 'central-a', name: 'bread', unit: 'ชิ้น' };
  for (const delta of [0, NaN, Infinity]) assert.throws(() => makeStockAdjustmentJob(ingredient, delta, '', 'uuid'));
  const job = makeStockAdjustmentJob(ingredient, -5, 'counted', 'uuid');
  assert.equal(job.event.stock_deltas[0].quantity_delta, -5);
  assert.equal(job.event.external_id, 'stock-uuid');
  assert.deepEqual(JSON.parse(JSON.stringify(job)), job);
});
test('old settings cannot overwrite live stock or remove Central mapping', () => {
  const merged = mergeIngredientSettings([{ id: 'a', stock: 10, unitsPerPack: 5 }], [{ id: 'a', stock: 55, centralItemId: 'central-a' }]);
  assert.equal(merged[0].stock, 55); assert.equal(merged[0].unitsPerPack, 5); assert.equal(merged[0].centralItemId, 'central-a');
});
test('stock tracking switch skips base and modifier deductions without deleting recipes', () => {
  const catalog = { products: [{ id: 'p', trackStock: false }], recipes: [{ productId: 'p', ingredientId: 'i', quantity: 1 }], modifierRecipes: [{ modifierId: 'm', ingredientId: 'i', quantity: 2 }] };
  assert.deepEqual(getProductRequirements('p', ['m'], catalog), []);
  assert.deepEqual(getCartRequirements([{ product: catalog.products[0], modifierIds: ['m'], quantity: 2 }], catalog), []);
  catalog.products[0].trackStock = true;
  assert.deepEqual(getProductRequirements('p', ['m'], catalog), [{ ingredientId: 'i', quantity: 3 }]);
});
test('void uses the original deduction even after recipes or tracking settings change', () => {
  const original = [{ ingredientId: 'i', quantity: 2 }];
  assert.deepEqual(getOrderRequirements({ stockRequirements: original }, { recipes: [] }), original);
  assert.deepEqual(getOrderRequirements({ stockRequirements: [], items: [{ productId: 'p', quantity: 1 }] }, { recipes: [{ productId: 'p', ingredientId: 'i', quantity: 8 }] }), []);
});

function stockPullHarness() {
  const source = fs.readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  let release, reads = 0, writes = 0;
  const context = vm.createContext({
    isTestMode: false, centralStockSyncingRef: { current: false }, stockMutationPendingRef: { current: false },
    stockRevisionRef: { current: 0 }, lastCentralStockPullAtRef: { current: 0 }, CENTRAL_STOCK_REFRESH_MIN_GAP_MS: 300000,
    jobs: [], listLocalJobs: async () => context.jobs,
    getBoyCentralSyncState: async () => { reads++; return new Promise(resolve => { release = resolve; }); },
    setIngredients: () => { writes++; }, setRecipes: () => {}, setModifierRecipes: () => {},
  });
  vm.runInContext(source.slice(source.indexOf('  async function pullCentralStock('), source.indexOf('  async function loadPendingReceipts(')), context);
  return { context, release: value => release(value), reads: () => reads, writes: () => writes };
}
test('even forced stock refresh cannot overwrite pending stock changes', async () => {
  const h = stockPullHarness(); h.context.jobs = [{ status: 'ERROR' }];
  const result = await h.context.pullCentralStock({ force: true });
  assert.equal(result.skipped, true); assert.equal(h.reads(), 0); assert.equal(h.writes(), 0);
});
test('late stock response is discarded when stock revision changes during fetch', async () => {
  const h = stockPullHarness(); const pending = h.context.pullCentralStock({ force: true });
  await new Promise(resolve => setImmediate(resolve));
  h.context.stockRevisionRef.current++; h.release({ stock: [] });
  assert.equal((await pending).reason, 'stock-changed'); assert.equal(h.writes(), 0);
});
