export function makeReceiptSubmission(receipt, draft, requestId) {
  const lines = receipt.lines.filter(line => draft[line.line_id]?.checked).map(line => {
    const quantity=Number(draft[line.line_id].quantity);
    const remaining=Number(line.quantity)-Number(line.quantity_received||0);
    if(!Number.isFinite(quantity)||quantity<=0||quantity>remaining)throw new Error(`จำนวนรับไม่ถูกต้อง: ${line.item_name}`);
    return {line_id:line.line_id,quantity,expected_received:Number(line.quantity_received||0)};
  });
  if(!lines.length)throw new Error('เลือกรายการที่ได้รับอย่างน้อย 1 รายการ');
  return {receipt_id:receipt.receipt_id,request_id:requestId,lines};
}
