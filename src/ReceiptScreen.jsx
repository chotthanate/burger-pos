import {useEffect,useRef,useState} from 'react';
import {Check,ClipboardList,Minus,Plus,RefreshCw} from 'lucide-react';
import {makeReceiptSubmission} from './lib/receiptSubmission.js';
import './receipt-screen.css';
const KEY='burger-pos.receipt-drafts.v1';
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}');}catch{return {};}};
export default function ReceiptScreen({error,loading,onReceive,onRefresh,receipts}){
 const [history,setHistory]=useState(false),[drafts,setDrafts]=useState(read),[busy,setBusy]=useState(''),[notice,setNotice]=useState('');
 const flight=useRef(false);
 useEffect(()=>{localStorage.setItem(KEY,JSON.stringify(drafts));},[drafts]);
 function edit(id,lineId,patch){setDrafts(current=>{
  const draft=current[id]||{};if(draft.submission)return current;
  return {...current,[id]:{...draft,lines:{...draft.lines,[lineId]:{...draft.lines?.[lineId],...patch}}}};
 });}
 async function submit(receipt){
  if(flight.current||busy)return;
  const draft=drafts[receipt.receipt_id]||{};
  try{
   const submission=draft.submission||makeReceiptSubmission(receipt,draft.lines||{},crypto.randomUUID());
   if(!draft.submission&&!window.confirm(`ยืนยันรับ ${submission.lines.length} รายการ? ส่วนที่เหลือจะค้างรอรับ`))return;
   const next={...drafts,[receipt.receipt_id]:{...draft,submission}};
   localStorage.setItem(KEY,JSON.stringify(next));setDrafts(next);setBusy(receipt.receipt_id);flight.current=true;
   const result=await onReceive(submission);
   setDrafts(current=>{const next={...current};delete next[receipt.receipt_id];localStorage.setItem(KEY,JSON.stringify(next));return next;});
   setNotice(result.status==='duplicate'?'รายการนี้บันทึกรับแล้ว':'บันทึกรับสินค้าแล้ว');
  }catch(e){
   if(e.definite)setDrafts(current=>{const next={...current,[receipt.receipt_id]:{...current[receipt.receipt_id],submission:null}};localStorage.setItem(KEY,JSON.stringify(next));return next;});
   setNotice(`ยังไม่ยืนยันการรับ: ${e.message}`);
  }finally{flight.current=false;setBusy('');}
 }
 const shown=receipts.filter(r=>history?r.status==='received':r.status==='pending'||drafts[r.receipt_id]?.submission);
 return <section className="content-section receipt-screen">
  <div className="panel-title"><ClipboardList size={24}/><h3>ตรวจรับสินค้า</h3><button className="ghost-button" disabled={loading||!!busy} onClick={onRefresh} type="button"><RefreshCw size={18}/> รีเฟรช</button></div>
  <div className="receipt-tabs"><button className={!history?'is-active':''} onClick={()=>setHistory(false)} type="button">รอรับ</button><button className={history?'is-active':''} onClick={()=>setHistory(true)} type="button">ประวัติ</button></div>
  {notice||error?<div className="sync-error" role="status">{notice||error}</div>:null}
  {!shown.length?<div className="empty-state">{loading?'กำลังโหลด…':history?'ยังไม่มีประวัติรับสินค้า':'ไม่มีสินค้ารอรับ'}</div>:null}
  {shown.map(receipt=>{
   const draft=drafts[receipt.receipt_id]||{},locked=!!draft.submission||!!busy;
   return <details className="receipt-bill" key={receipt.receipt_id}>
    <summary><span><strong>{receipt.transaction_no||'รายการซื้อ'}</strong><small>{receipt.supplier_name||'ไม่ระบุ Supplier'} · {receipt.transaction_date}</small></span><span>{receipt.status==='received'?'รับครบแล้ว':receipt.lines.some(l=>Number(l.quantity_received)>0)?'รับบางส่วน':'รอรับ'}</span></summary>
    <div className="receipt-bill-body">
     {draft.submission?<div className="sync-error">มีรายการรอยืนยัน กรุณาลองยืนยันอีกครั้งก่อนแก้จำนวน</div>:null}
     {receipt.lines.map(line=>{
      const remaining=Math.max(0,Number(line.quantity)-Number(line.quantity_received||0)),row=draft.lines?.[line.line_id]||{},quantity=row.quantity??remaining,done=remaining===0;
      return <div className="receipt-line" key={line.line_id}>
       <label className="receipt-check"><input type="checkbox" aria-label={`รับ ${line.item_name}`} checked={done||!!row.checked} disabled={done||locked} onChange={e=>edit(receipt.receipt_id,line.line_id,{checked:e.target.checked,quantity})}/><span><strong>{line.item_name}</strong><small>สั่ง {line.quantity} {line.unit} · รับแล้ว {line.quantity_received||0} {line.unit}</small></span></label>
       {!done&&receipt.status==='pending'?<div className="receipt-quantity"><small>รับครั้งนี้ ({line.unit})</small><div><button disabled={locked} type="button" onClick={()=>edit(receipt.receipt_id,line.line_id,{quantity:Math.max(0,Number(quantity)-1)})} aria-label={`ลด ${line.item_name}`}><Minus size={18}/></button><input type="number" inputMode="decimal" min="0" max={remaining} step="any" value={quantity} disabled={locked} aria-label={`จำนวนรับ ${line.item_name}`} onChange={e=>edit(receipt.receipt_id,line.line_id,{quantity:e.target.value})}/><button disabled={locked} type="button" onClick={()=>edit(receipt.receipt_id,line.line_id,{quantity:Math.min(remaining,Number(quantity)+1)})} aria-label={`เพิ่ม ${line.item_name}`}><Plus size={18}/></button></div></div>:<Check size={20}/>}
      </div>;
     })}
     {receipt.checks?.length?<div className="receipt-check-history"><strong>ประวัติรับแต่ละรอบ</strong>{receipt.checks.map(check=><div key={check.request_id}><small>{new Date(check.created_at).toLocaleString('th-TH')}</small><span>{check.lines.map(l=>`${l.item_name} ${l.quantity} ${l.unit||''}`).join(' · ')}</span></div>)}</div>:null}
     {(receipt.status==='pending'||draft.submission)&&!history?<button className="primary-button" type="button" disabled={!!busy||loading} onClick={()=>submit(receipt)}>{busy===receipt.receipt_id?'กำลังบันทึก…':draft.submission?'ลองยืนยันการรับอีกครั้ง':'บันทึกรับที่เลือก'}</button>:null}
    </div>
   </details>;
  })}
 </section>;
}
