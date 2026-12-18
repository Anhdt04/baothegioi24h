/**
 * Test bằng trình duyệt thật (Chrome headless qua DevTools Protocol), trên máy LOCAL.
 * Cần: dev server đang chạy, Google Chrome, Node 22+.
 * Chạy:  ADMIN_TEST_USERNAME="tên-đăng-nhập" ADMIN_TEST_PASSWORD="mật-khẩu" pnpm test:browser  (tài khoản admin local)
 * Ảnh chụp màn hình lưu ở tests/output/. Test tự xoá bài + email thử khi xong.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(here, 'fixtures');
const outDir = path.join(here, 'output');
fs.mkdirSync(outDir, { recursive: true });
const B = process.env.TEST_BASE_URL || 'http://localhost:4321';
const USERNAME = process.env.ADMIN_TEST_USERNAME || 'admin';
const PASSWORD = process.env.ADMIN_TEST_PASSWORD;
if (!PASSWORD) { console.error('Thiếu biến môi trường ADMIN_TEST_PASSWORD (mật khẩu admin local).'); process.exit(2); }
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(B)) { console.error('Chỉ chạy với server local.'); process.exit(2); }
const CHROME = process.env.CHROME_PATH || (process.platform === 'win32'
  ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
  : process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const PORT = 9337;
const TEST_EMAIL = `test-browser-${Date.now()}@example.com`;
// Chặn treo: quá 3 phút thì dừng.
setTimeout(() => { console.error('Quá thời gian (3 phút), dừng test.'); try { chrome.kill(); } catch {} process.exit(1); }, 180_000).unref();
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  -> ' + JSON.stringify(detail))); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// login lấy cookie
const lr = await fetch(B + '/admin/login', { method: 'POST', redirect: 'manual', headers: { Origin: B, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'username=' + encodeURIComponent(USERNAME) + '&password=' + encodeURIComponent(PASSWORD) });
const token = (lr.headers.get('set-cookie') || '').match(/admin_session=([^;]+)/)?.[1];
if (!token) { console.error('Đăng nhập thất bại: kiểm tra ADMIN_TEST_USERNAME / ADMIN_TEST_PASSWORD.'); process.exit(2); }

const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`, `--user-data-dir=${path.join(outDir, 'chrome-profile')}`, '--window-size=1400,1000', '--autoplay-policy=no-user-gesture-required', 'about:blank']);
let ws;
for (let i = 0; i < 40; i++) { try { const t = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = t.find((x) => x.type === 'page'); if (p) { ws = new WebSocket(p.webSocketDebuggerUrl); break; } } catch {} await sleep(250); }
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pend = new Map(); let errors = []; const dialogs = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Page.javascriptDialogOpening') { dialogs.push(m.params.type); ws.send(JSON.stringify({ id: 99999 + dialogs.length, method: 'Page.handleJavaScriptDialog', params: { accept: true } })); }
  if (m.method === 'Runtime.exceptionThrown') errors.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error ' + m.params.args.map((a) => a.value ?? a.description).join(' '));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/youtube|googlevideo|doubleclick|ytimg|google/.test(m.params.entry.url || '')) errors.push('log ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
const nav = async (url, wait = 3000) => { await send('Page.navigate', { url }); await sleep(wait); };
const setFiles = async (selector, files) => {
  const doc = await send('DOM.getDocument', { depth: -1 });
  const q = await send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector });
  await send('DOM.setFileInputFiles', { nodeId: q.result.nodeId, files });
};
const shot = async (name) => { const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`${outDir}/${name}.png`, Buffer.from(s.result.data, 'base64')); };
await send('Runtime.enable'); await send('Page.enable'); await send('DOM.enable'); await send('Log.enable');
await send('Network.setCookie', { name: 'admin_session', value: token, url: B });

// ===== Soạn bài mới trong admin =====
await nav(B + '/admin/stories/new', 4500);
check('Trình soạn thảo TipTap tải được', await ev(`!!document.querySelector('[data-editor] .tiptap')`));
await ev(`document.querySelector('#title').focus()`);
await send('Input.insertText', { text: 'Truyện Thử Trình Duyệt' });
await sleep(300);
check('Tự tạo đường dẫn khi gõ tiêu đề', (await ev(`document.querySelector('[name=slug]').value`)) === 'truyen-thu-trinh-duyet', await ev(`document.querySelector('[name=slug]').value`));
await ev(`document.querySelector('[data-editor] .tiptap').focus()`);
await send('Input.insertText', { text: 'Đoạn mở đầu của truyện.' });
await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
await ev(`document.querySelector('[data-cmd=bold]').click()`);
await send('Input.insertText', { text: 'Chữ đậm' });
await ev(`document.querySelector('[data-cmd=bold]').click()`);
await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
await ev(`document.querySelector('[data-cmd=h2]').click()`);
await send('Input.insertText', { text: 'Chương hai' });
await sleep(300);
const html = await ev(`document.querySelector('[data-editor] .tiptap').innerHTML`);
check('Gõ nội dung, in đậm, tiêu đề H2', /<strong>Chữ đậm<\/strong>/.test(html) && /<h2>Chương hai<\/h2>/.test(html), html);
// chèn ảnh trong bài
await setFiles('[data-image-input]', [path.join(fixtures, 'inline.png')]);
await ev(`document.querySelector('[data-image-input]').dispatchEvent(new Event('change', {bubbles:true}))`);
await sleep(4000);
const imgSrc = await ev(`(document.querySelector('[data-editor] .tiptap img')||{}).src || ''`);
check('Chèn ảnh vào bài: nén WebP + upload', /\/media\/content\/.+\.webp$/.test(imgSrc), imgSrc);
// ảnh bìa
await setFiles('[data-cover-input]', [path.join(fixtures, 'cover-2400.jpg')]);
await ev(`document.querySelector('[data-cover-input]').dispatchEvent(new Event('change', {bubbles:true}))`);
await sleep(5000);
const coverKey = await ev(`document.querySelector('[name=coverKey]').value`);
const coverMsg = await ev(`document.querySelector('[data-cover-msg]').textContent`);
check('Ảnh bìa JPG 2400px được thu nhỏ, nén WebP rồi upload', /^covers\/.+\.webp$/.test(coverKey), { coverKey, coverMsg });
console.log('   thông báo nén ảnh:', coverMsg);
// chọn mục, thể loại, video
await ev(`(()=>{const s=document.querySelector('#sectionId'); s.value=[...s.options].find(o=>o.textContent.includes('Untold')).value; const c=document.querySelector('#categoryId'); c.value=c.options[1].value; document.querySelector('#videoUrl').value='https://youtu.be/dQw4w9WgXcQ'; document.querySelector('#tags').value='Revenge';})()`);
await ev(`document.querySelector('button[name=status][value=published]:not([aria-hidden])').click()`);
await sleep(4000);
const url = decodeURIComponent(await ev('location.href'));
check('Bấm Đăng: ở lại trang sửa + thông báo', /\/admin\/stories\/\d+\?ok=/.test(url), url);
check('Sau khi đăng có nút Cập nhật + Đường dẫn tĩnh', await ev(`document.body.innerText.includes('Cập nhật') && document.body.innerText.includes('Đường dẫn tĩnh')`));
await shot('bt-editor');
const sid = url.match(/stories\/(\d+)/)?.[1];

// Ctrl+S cập nhật
await ev(`document.querySelector('[data-editor] .tiptap').focus()`);
await send('Input.insertText', { text: ' Thêm.' });
await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 's', code: 'KeyS', modifiers: 2, windowsVirtualKeyCode: 83 });
await sleep(3500);
check('Ctrl+S = Cập nhật, vẫn là bài đã đăng', /ok=/.test(decodeURIComponent(await ev('location.href'))) && await ev(`document.body.innerText.includes('Chuyển về nháp')`));

// Cảnh báo rời trang khi chưa lưu
await ev(`document.querySelector('#title').focus()`);
await send('Input.insertText', { text: '!' });
const warned = await ev(`(()=>{const e=new Event('beforeunload',{cancelable:true}); window.dispatchEvent(e); return e.defaultPrevented;})()`);
check('Cảnh báo khi rời trang mà chưa lưu', warned === true, warned);
check('Admin: không có lỗi JS', errors.length === 0, errors); errors = [];
await nav(B + '/admin', 2500);
check('Rời trang chưa lưu: trình duyệt hỏi xác nhận', dialogs.includes('beforeunload'), dialogs);

// ===== Trang người đọc =====
await send('Network.deleteCookies', { name: 'admin_session', url: B });
await nav(B + '/story/truyen-thu-trinh-duyet', 3500);
check('Trang đọc hiện bài vừa đăng', await ev(`document.querySelector('h1').textContent.includes('Truyện Thử Trình Duyệt')`));
check('Trang đọc: ảnh trong bài hiện được', await ev(`(()=>{const i=document.querySelector('.story-content img'); return !!i && i.complete && i.naturalWidth>0})()`));
check('Trang đọc: ảnh bìa hiện được', await ev(`(()=>{const i=document.querySelector('.cov img'); return !!i && i.complete && i.naturalWidth>0})()`));
const fs0 = await ev(`getComputedStyle(document.querySelector('.story-content')).fontSize`);
await ev(`document.querySelector('[data-fs="1"]').click()`);
const fs1 = await ev(`getComputedStyle(document.querySelector('.story-content')).fontSize`);
check('Nút A+ phóng to chữ', parseFloat(fs1) > parseFloat(fs0), [fs0, fs1]);
await ev(`document.querySelector('[data-fs="-1"]').click()`);
await sleep(1500);
await ev(`document.querySelector('[data-yt]').click()`);
await sleep(2500);
check('Bấm ▶: video YouTube phát ngay trong trang', await ev(`!!document.querySelector('.cov iframe[src*="youtube-nocookie.com/embed/dQw4w9WgXcQ"]')`));
await shot('bt-story');
check('Trang đọc: không có lỗi JS', errors.length === 0, errors); errors = [];

// Lượt xem đếm 1 lần / phiên
await nav(B + '/story/truyen-thu-trinh-duyet', 2500);
await nav(B + '/story/truyen-thu-trinh-duyet', 2500);
const viewsText = await ev(`document.querySelector('.meta, .mt, article')?.innerText || document.body.innerText`);
check('Lượt xem chỉ đếm 1 lần mỗi phiên (mở 3 lần vẫn là 1)', /\b1 views\b/.test(viewsText), viewsText.match(/\d+ views/)?.[0]);

// Trang chủ + đăng ký nhận tin
await nav(B + '/', 3500);
check('Trang chủ hiện bài trong khối mục', await ev(`!!document.querySelector('a.card[href="/story/truyen-thu-trinh-duyet"]')`));
check('Thẻ truyện có nút ▶ (bài có video)', await ev(`!!document.querySelector('a.card[href="/story/truyen-thu-trinh-duyet"] .play')`));
await ev(`(()=>{const f=document.querySelector('[data-subscribe]'); f.querySelector('input[name=email]').value='${TEST_EMAIL}'; f.requestSubmit();})()`);
await sleep(2000);
check('Đăng ký nhận tin: hiện lời cảm ơn, không rời trang', await ev(`document.body.innerText.includes('Thanks!')`) && (await ev('location.pathname')) === '/');
check('Trang chủ: không có lỗi JS', errors.length === 0, errors); errors = [];

// Tìm kiếm từ ô search
await ev(`(()=>{const f=document.querySelector('form.sr'); f.q.value='thử trình'; f.requestSubmit();})()`);
await sleep(3000);
check('Ô tìm kiếm ở header tìm ra bài', (await ev('location.pathname')) === '/search' && await ev(`!!document.querySelector('a.card[href="/story/truyen-thu-trinh-duyet"]')`));

// Điện thoại: menu ☰
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await nav(B + '/', 3000);
check('Điện thoại: menu đang ẩn', await ev(`getComputedStyle(document.querySelector('nav.mn')).display === 'none'`));
await ev(`document.querySelector('[data-burger]').click()`);
await sleep(400);
check('Điện thoại: bấm ☰ mở menu 7 mục', await ev(`getComputedStyle(document.querySelector('nav.mn')).display !== 'none' && document.querySelectorAll('nav.mn a').length >= 8`));
check('Điện thoại: không bị tràn ngang', await ev(`document.documentElement.scrollWidth <= window.innerWidth`), await ev(`[document.documentElement.scrollWidth, window.innerWidth]`));
await shot('bt-mobile-menu');
await nav(B + '/story/truyen-thu-trinh-duyet', 3000);
check('Điện thoại: trang đọc không tràn ngang', await ev(`document.documentElement.scrollWidth <= window.innerWidth`), await ev(`[document.documentElement.scrollWidth, window.innerWidth]`));
await shot('bt-mobile-story');
check('Điện thoại: không có lỗi JS', errors.length === 0, errors);

// Admin trên điện thoại
await send('Network.setCookie', { name: 'admin_session', value: token, url: B });
await nav(B + '/admin', 3000);
check('Admin mở được trên điện thoại', await ev(`document.body.innerText.includes('Truyện')`));
await shot('bt-mobile-admin');

// Dọn dữ liệu thử
if (sid) await fetch(B + '/admin/stories/' + sid, { method: 'POST', redirect: 'manual', headers: { Origin: B, Cookie: 'admin_session=' + token, 'Content-Type': 'application/x-www-form-urlencoded' }, body: '_action=delete' });
try {
  const { DatabaseSync } = await import('node:sqlite');
  const dir = path.join(here, '..', '.cloudflare/state/v3/d1/miniflare-D1DatabaseObject');
  const file = fs.readdirSync(dir).find((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite');
  const db = new DatabaseSync(path.join(dir, file));
  db.prepare('delete from subscribers where email = ?').run(TEST_EMAIL);
  db.close();
} catch (e) { console.log('Không xoá được email thử:', e.message); }
ws.close(); chrome.kill();
const fails = results.filter((x) => !x).length;
console.log(`\nTONG: ${results.length} | PASS ${results.length - fails} | FAIL ${fails}`);
process.exit(fails ? 1 : 0);
