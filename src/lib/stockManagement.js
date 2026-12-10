export function normalizePackSize(value) {
  if (value === '' || value == null || Number(value) === 0) return 0;
  const size = Number(value);
  if (!Number.isFinite(size) || size < 1 || !Number.isInteger(size)) throw new Error('จำนวนต่อแพ็กต้องเป็นจำนวนเต็มตั้งแต่ 1 หรือเว้นว่างหากไม่มีแพ็ก');
  return size;
}

export function formatPackStock(quantity, packSize, unit = 'ชิ้น') {
  const stock = Number(quantity || 0);
  const size = Number(packSize || 0);
  const format = n => Number(n.toFixed(6)).toLocaleString('th-TH', { maximumFractionDigits: 6 });
  if (!(size > 0) || stock < 0) return `${format(stock)} ${unit}`;
  const packs = Math.floor(stock / size);
  const remainder = Number((stock - packs * size).toFixed(6));
  return `${format(packs)} แพ็ก${remainder ? ` + ${format(remainder)} ${unit}` : ''}`;
}

export function makeStockAdjustmentJob(ingredient, quantityDelta, reason, id = crypto.randomUUID()) {
  const delta = Number(quantityDelta);
  if (!ingredient?.centralItemId) throw new Error('วัตถุดิบนี้ยังไม่ผูกกับสต็อกกลาง กรุณาผูกข้อมูลก่อนปรับยอด');
  if (!Number.isFinite(delta) || delta === 0) throw new Error('จำนวนปรับสต็อกไม่ถูกต้อง');
  return {
    id: `CENTRAL-STOCK-${id}`, type: 'STOCK_ADJUST', sourceId: ingredient.id,
    description: `ปรับสต็อก ${ingredient.name} ${delta > 0 ? '+' : ''}${delta} ${ingredient.unit}`,
    movement: { id: `MOV-${id}`, ingredientId: ingredient.id, ingredientName: ingredient.name,
      type: 'ADJUSTMENT', sourceType: 'CENTRAL_ADJUSTMENT', sourceId: `stock-${id}`,
      quantityBefore: null, quantityDelta: delta, quantityAfter: null, unit: ingredient.unit,
      createdAt: new Date().toISOString(), reason: `${reason || 'ปรับสต็อก'} · ยอดก่อน/หลังดูประวัติฐานกลาง (${id})` },
    event: {
      event_type: 'STOCK_ADJUST', source_system: 'burger_pos', external_id: `stock-${id}`,
      occurred_at: new Date().toISOString(), app_version: '1.10', reason: reason || 'ปรับสต็อกจาก Burger POS',
      stock_deltas: [{ central_item_id: ingredient.centralItemId, legacy_ingredient_id: ingredient.id,
        name: ingredient.name, quantity_delta: delta }],
    },
  };
}

// Settings snapshots are not a stock ledger. Keep device stock until Central is read.
export function mergeIngredientSettings(incoming, current) {
  const byId = new Map(current.map(item => [item.id, item]));
  return incoming.map(item => {
    const local = byId.get(item.id);
    return { ...item, stock: Number(local?.stock || 0),
      ...(local?.centralItemId ? { centralItemId: local.centralItemId, centralItemName: local.centralItemName, centralSyncedAt: local.centralSyncedAt } : {}) };
  });
}
