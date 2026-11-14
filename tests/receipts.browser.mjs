import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try{
 const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:4178/')?r.continue():r.abort());
 await page.goto('http://127.0.0.1:4178/burger-pos/tests/receipt-fixture.html');
 await page.locator('.receipt-bill summary').click();
 await page.getByLabel('รับ ขนมปัง',{exact:true}).check();await page.getByLabel('จำนวนรับ ขนมปัง',{exact:true}).fill('6');
 await page.getByRole('button',{name:'บันทึกรับที่เลือก'}).click();
 await page.getByRole('button',{name:'ลองยืนยันการรับอีกครั้ง'}).waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('qa-received')),'6');
 await page.reload();await page.locator('.receipt-bill summary').click();
 await page.getByRole('button',{name:'ลองยืนยันการรับอีกครั้ง'}).click();
 await page.getByRole('button',{name:'บันทึกรับที่เลือก'}).waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('qa-received')),'6');
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.screenshot({path:'/private/tmp/burger-receipts-390.png',fullPage:true});
 await page.getByLabel('รับ ขนมปัง',{exact:true}).check();
 await page.getByRole('button',{name:'บันทึกรับที่เลือก'}).click();await page.getByText('ไม่มีสินค้ารอรับ',{exact:true}).waitFor();
 await page.getByRole('button',{name:'ประวัติ',exact:true}).click();await page.getByText('รับครบแล้ว',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('qa-received')),'10');assert.deepEqual(errors,[]);
 console.log('PASS: partial/final receiving, lost response, reload retry without duplication, history, 390px layout');
}finally{await browser.close();}
