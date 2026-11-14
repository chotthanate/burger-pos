import test from 'node:test';
import assert from 'node:assert/strict';
import {makeReceiptSubmission} from '../src/lib/receiptSubmission.js';
const receipt={receipt_id:'bill',lines:[{line_id:'a',quantity:10,quantity_received:3,item_name:'ขนมปัง'},{line_id:'b',quantity:2,quantity_received:0,item_name:'ชีส'}]};
test('only checked lines are received and prior quantity is included for conflict checks',()=>{
 const p=makeReceiptSubmission(receipt,{a:{checked:true,quantity:4},b:{checked:false,quantity:2}},'request');
 assert.deepEqual(p,{receipt_id:'bill',request_id:'request',lines:[{line_id:'a',quantity:4,expected_received:3}]});
});
test('empty, excessive, non-finite and zero receipts are rejected',()=>{
 assert.throws(()=>makeReceiptSubmission(receipt,{},'id'),/เลือก/);
 for(const quantity of [0,-1,8,Infinity,NaN])assert.throws(()=>makeReceiptSubmission(receipt,{a:{checked:true,quantity}},'id'),/จำนวน/);
});
test('partial receipt never alters the loaded expected quantity',()=>{
 makeReceiptSubmission(receipt,{a:{checked:true,quantity:1}},'id');assert.equal(receipt.lines[0].quantity,10);assert.equal(receipt.lines[0].quantity_received,3);
});
