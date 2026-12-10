# Work Status

## 2026-12-10: Burger 1.10 stock adjustment and pack display

- Manual +/- stock changes now create durable `centralSyncJobs` of type `STOCK_ADJUST` and use the existing `public.pos_sync_event` API. No optimistic balance change; only Central's balance is shown. Lost responses retry the same external ID; a pending change blocks another adjustment of that ingredient. Unmapped items are rejected, not matched by name for a write. No live balances were changed during testing and no schema migration was needed.
- `pos_app_state` ingredient settings cannot overwrite device stock while Central is loading; forced refresh also refuses pending jobs and discards a response if a stock operation occurred during its fetch. Existing settings payload shape remains compatible with older apps.
- Staff can edit optional `unitsPerPack` in ingredient settings (blank = no packs). Quantities and recipes remain in base units. Product `trackStock=false` skips that product's base and modifier deductions without deleting recipes; this is a POS sale rule, not a change to the global master item's `track_stock`. New orders retain the original deduction requirements for voids.
- Central stock movements retain the deployed `canonical_stock_movement_mirror` trigger. Existing local Sheet/LINE audit queues are created only after Central confirms, with stable IDs on retries. They record the confirmed delta and Central reference; before/after are blank because concurrent devices make a client-side estimate unsafe. Exact balances remain in Central's stock movement ledger. Actual Sheet/LINE delivery was not verified in this task.
- Unit tests and isolated browser mocks cover pack/no-pack, adjustments, lost response/reload/deduplication, stale settings, pending/late stock fetch guards and 390 px layout. Actual tablet install is pending: no ADB device was connected. Do not clear app data or replay historical edits; count current stock and adjust deliberately after installation.
- Dependencies were installed from the existing npm lockfile (Capacitor 8.5.1). npm reported 17 existing audit findings; no automatic/force dependency upgrades were made. Do not describe the dependency audit as clean.

## 2026-11-15: Prepared Burger 1.9 partial purchase receiving

- Version 1.9/code 10 adds per-bill checkbox receiving, actual quantities, partial/final receipt and recent history. An uncertain network response persists the exact request ID/payload across reload; no automatic stock re-add on retry. Old sales, shifts, queues, recipes and photos are untouched.
- Uses `public.burger_purchase_receipts` and `public.burger_receive_purchase`, deployed in BOY Central migration `20261114231132_burger_partial_purchase_receipts`. These validate an active Burger device token and use the existing purchase receipts, balances and stock movements. The old full-bill receiver rejects partially received bills; finish those in the new POS until the web gets a line-level receiver.
- Vite build passed, `tests/receipt-submission.test.mjs` 3/3 passed, browser fixture passed partial/final receiving, lost response, reload retry, history and 390 px overflow. Backend SQL rollback tests cover invalid token, partial/final receipt, duplicate, stale conflict, excess, weighted-value rounding and legacy double-count guard. No tablet install or data clearing performed; APK/configuration/device verification still required when the Burger tablet is connected.
- Capacitor android/core/cli pinned to 8.5.1 for the native proxy security fix (GHSA-rvm3-566m-v7fv). Other npm audit findings remain in the toolchain; do not call the full dependency audit clean. Existing large-chunk/Browserslist build warnings remain.
- BOY legacy Tawana/BigC Central finance cutover is still OFF. Google consent completed, but activation awaits explicit approval for the two public boolean verifier/status wrappers; shared expense forms already have immediate/delivery request support. Do not enable `VITE_CENTRAL_FINANCE_V2` or install an unconfigured APK merely because this source is pushed.

## 2026-11-05: Prepared central shift-close v2 (disabled)

- เตรียม 1.8: สร้างคิว SHIFT_CLOSE ก่อนปิดกะในเครื่องและส่ง UUID กะ/ยอดตามช่องทางชำระไป `public.pos_record_shift_close` แบบ idempotent; คิว Sheet เดิมยังอยู่ ไม่ล้าง IndexedDB หรือประวัติ
- Feature flag `VITE_CENTRAL_FINANCE_V2=true` เปิดการส่งกะและอ่าน `pos_app_state_compact`; **ค่า default ปิด** เพราะ backend ใหม่ใน BOY Operation ยังไม่ apply/deploy ต้องเปิดหลังตรวจ mapping/หน่วย/สำเนาชีตครบเท่านั้น
- Vite production build ผ่านทั้ง default และ flag=true; ยังไม่ได้ cap sync/build APK หรือติดตั้งบนแท็บเล็ต การ push ไม่เท่ากับอัปเดตแอปขาย
- ข้อกั้นฝั่ง BOY: master สินค้าเปิดใช้ 318 รายการยังขาด runtime UUID 101 รายการ และ 17 รายการไม่มีหน่วยฐานที่จับได้ ต้องแก้ normalization โดยรหัส ไม่เดาชื่อ/หน่วย ก่อนย้าย finance ทั้งระบบจริง


## 2026-11-02: Network budget

- ตรวจรายการรอรับอัตโนมัติทุก 5 นาทีแทน 15 วินาที; กันคำขอซ้อนและ backoff สูงสุด 30 นาทีเมื่อผิดพลาด ปุ่มรีเฟรชเองยังทำงานทันที
- Vite production build ผ่าน; ต้องอัปเดตแอปที่ติดตั้งบน POS จึงจะได้โค้ดใหม่ การ push GitHub ไม่ได้อัปเดต APK ในเครื่องขาย
- ยังไม่มีค่า Egress รอบบิลจริง จึงยังไม่รับรองว่าจะใช้ Free ได้ตลอดเดือน ไม่เปลี่ยนแพ็กเกจหรือลบข้อมูล

Updated: 2026-09-05

## Important live-system context

- The mobile dashboard synchronization fix is merged into `main` and deployed through GitHub Pages.
- On 2026-07-16, the live Supabase `products` app-state row was restored from the real Google Sheet catalog after an old four-item test catalog appeared on phones. The restored catalog contained 22 entries when verified.
- Recovery snapshots are stored only in the local ignored `tmp/recovery-2026-07-16/` directory. They must not be committed or deleted automatically.
- Burger POS ใช้ BOY Central เป็นข้อมูลออร์เดอร์และสต็อกออนไลน์หลัก ส่วน `public.pos_app_state` เหลือเฉพาะข้อมูลตั้งค่าร่วมที่มีขนาดเล็ก โดย Google Sheets เป็นสำเนา/รายงาน
- รูปเมนูเก็บเฉพาะในเครื่อง POS และไม่ส่ง Base64 เข้า Supabase; ประวัติออร์เดอร์ รายจ่าย กะ และสต็อกเคลื่อนไหวในเครื่องไม่ส่งเป็น JSON ทั้งก้อนแล้ว
- เพิ่มคิว `centralSyncJobs` สำหรับส่งออเดอร์และการยกเลิกเข้า `boy_central` แบบ idempotent โดยหน้าร้านยังขายต่อได้เมื่อออฟไลน์
- POS ไม่มีหน้าล็อกอินและไม่ใช้บัญชีเจ้าของร้าน โดยจะสร้าง session ประจำเครื่องอัตโนมัติและส่งเฉพาะออเดอร์/สต็อกที่จำเป็น; การจัดการ Master ทำจาก BOY ฝั่งผู้ดูแล
- BOY Central เป็นแหล่งยอดสต็อกกลางแล้ว: POS ดึงยอดกลับเมื่อเปิดแอป/กลับมาออนไลน์/ทุก 15 วินาที และหลังส่งออเดอร์สำเร็จ โดยจะไม่ดึงยอดมาทับเมื่อยังมีคิวออฟไลน์ค้าง
- กู้ประวัติขายจาก Google Sheet และแท็บเล็ตได้ครบ 1,481 ออเดอร์ (ก.ค. 636, ส.ค. 748, ก.ย. 97; ยกเลิก 20) เข้า BOY Central แล้ว โดยไม่ตัดสต็อกย้อนหลังซ้ำ
- แท็บ `Sales` ใน Google Sheet ถูกจัดใหม่เป็นข้อมูลมาตรฐาน 2,434 แถว ครบ 1,481 ออเดอร์และไม่มีออร์เดอร์ซ้ำจากงานที่เคยส่งค้าง
- แอปเก็บประวัติออร์เดอร์ทั้งหมดใน IndexedDB แทน localStorage และเลิกจำกัด 200 ออเดอร์แล้ว; ตรวจบน Redmi Pad 2 พบ 1,481 ออเดอร์ คิว Sheet/Central ค้าง 0
- Apps Script deployment หลักอยู่ที่เวอร์ชัน 21 และเขียนข้อมูลเป็นชุดพร้อม lock เพื่อลด timeout และแถวซ้ำ
- เครื่อง Mac นี้มี Android build tools และสร้าง APK ใหม่ได้แล้ว; เอา Windows-only `org.gradle.java.home` ออกจากโปรเจกต์เพื่อให้ build สลับ PC/Mac ได้

## Pending work

- ติดตั้ง APK รุ่นล่าสุดบน Redmi Pad 2 แล้วโดยรักษาข้อมูลเดิมในเครื่องไว้; Wi-Fi เชื่อมต่อและ Dashboard แสดงยอดเดือนสิงหาคม 67,099 บาทตามประวัติที่กู้คืน
- งานรหัส/สิทธิ์ประจำเครื่องยังไม่ทำตามคำสั่งผู้ใช้; หากจะเปิดภายหลังจึงค่อยตั้งค่า Anonymous Sign-ins และอนุมัติ UUID ของ Redmi Pad 2 เป็น `staff` เฉพาะสาขา BURGER
- ยอดสต็อก POS เดิมถูกใช้เป็น opening balance ชั่วคราว 23 รายการแล้ว (รวมยอดติดลบเดิม); ต้องตรวจนับจริงและปรับยอดก่อนถือว่าเป็นสต็อกใช้งานจริง
- การแก้ Master ใน POS จะส่ง snapshot เพื่ออัปเดต mapping แต่ยังไม่เขียนทับ BOY Central Master โดยอัตโนมัติ
