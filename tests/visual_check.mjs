/**
 * Soi giao diện bằng Chrome thật trên máy LOCAL (nên chạy sau seed_test_data.py):
 * mỗi trang mở ở cỡ máy tính + điện thoại, tìm lỗi JS, tràn ngang, ảnh hỏng; chụp toàn trang vào tests/output/visual/.
 *   Chạy:  node tests/visual_check.mjs
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, 'output', 'visual');
fs.mkdirSync(outDir, { recursive: true });
const B = process.env.TEST_BASE_URL || 'http://localhost:4321';
const CHROME = process.env.CHROME_PATH || (process.platform === 'win32'
  ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
  : process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const PORT = 9338;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Trang cần soi: lấy vài bài "khó" theo tiêu đề từ trang tìm kiếm, cộng các trang cố định.
const PAGES = ['/', '/untold-stories', '/untold-stories?page=3', '/shinjirarenai-monogatari', '/cang-zai-xin-li-de-gu-shi', '/unerzahlte-geschichten',
  '/voices-of-today', '/trending', '/categories', '/search?q=love', '/search?q=zzzz', '/about', '/khong-ton-tai'];
const HARD = ['When My Billionaire', 'She Said Yes', 'Overflow Test', 'The Longest Night', 'One Line', 'Twenty Tags', 'これはとても長い', 'Vimeo Video',
  'No Excerpt', 'My Husband', '忘れられた約束', 'Straße der', 'HTML'];
for (const q of HARD) {
  const t = await (await fetch(B + '/search?q=' + encodeURIComponent(q))).text();
  const m = t.match(/class="card" href="(\/story\/[^"]+)"/);
  if (m) PAGES.push(decodeURIComponent(m[1]));
}
PAGES.push('/tag/tag-1');

const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`, `--user-data-dir=${path.join(here, 'output', 'chrome-visual')}`, 'about:blank']);
setTimeout(() => { console.error('Quá thời gian, dừng.'); chrome.kill(); process.exit(1); }, 300_000).unref();
let ws;
for (let i = 0; i < 40; i++) { try { const t = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = t.find((x) => x.type === 'page'); if (p) { ws = new WebSocket(p.webSocketDebuggerUrl); break; } } catch {} await sleep(250); }
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pend = new Map(); let errors = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/youtube|google|ytimg|doubleclick|404 \(Not Found\)/.test((m.params.entry.url || '') + m.params.entry.text)) errors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable');

const VIEWPORTS = { desktop: { width: 1366, height: 900, mobile: false }, mobile: { width: 390, height: 844, mobile: true } };
const problems = [];
const slug = (p) => (p === '/' ? 'home' : p.replace(/^\//, '').replace(/[/?=&]/g, '_')).slice(0, 60);

for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
  await send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.mobile });
  for (const p of PAGES) {
    errors = [];
    await send('Page.navigate', { url: B + encodeURI(p) });
    await sleep(1800);
    // cuộn hết trang để ảnh lazy tải
    await ev(`(async()=>{for(let y=0;y<document.body.scrollHeight;y+=600){scrollTo(0,y);await new Promise(r=>setTimeout(r,60));}scrollTo(0,0);})()`);
    await sleep(700);
    const r = await ev(`(()=>{
      const W = document.documentElement.clientWidth;
      const over = [];
      for (const el of document.querySelectorAll('body *')) {
        const b = el.getBoundingClientRect();
        if (b.width && b.right > W + 1 && getComputedStyle(el).position !== 'fixed') {
          // chỉ báo phần tử ngoài cùng bị tràn
          if (!el.parentElement || el.parentElement.getBoundingClientRect().right <= W + 1) over.push(el.tagName.toLowerCase() + (el.className && typeof el.className==='string' ? '.' + el.className.split(' ')[0] : '') + ' (' + Math.round(b.right - W) + 'px)');
        }
      }
      const broken = [...document.images].filter(i => i.complete && i.naturalWidth === 0 && i.src && !i.src.startsWith('data:')).map(i => i.src);
      return { scrollW: document.documentElement.scrollWidth, W, over: over.slice(0, 5), broken, h1: document.querySelector('h1')?.innerText.slice(0, 60) };
    })()`);
    const bad = [];
    if (r.scrollW > r.W + 1) bad.push(`tràn ngang ${r.scrollW - r.W}px: ${r.over.join(', ')}`);
    if (r.broken.length) bad.push(`ảnh hỏng: ${r.broken.join(', ')}`);
    if (errors.length) bad.push(`lỗi JS: ${errors.join(' | ')}`);
    if (bad.length) problems.push(`[${vpName}] ${p}: ${bad.join('; ')}`);
    console.log(`${bad.length ? 'FAIL' : 'ok  '} [${vpName}] ${p}${bad.length ? '  -> ' + bad.join('; ') : ''}`);
    const { result } = await send('Page.getLayoutMetrics');
    const h = Math.min(Math.ceil(result.cssContentSize.height), 6000);
    const s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 70, captureBeyondViewport: true, clip: { x: 0, y: 0, width: vp.width, height: h, scale: 1 } });
    fs.writeFileSync(path.join(outDir, `${vpName}-${slug(p)}.jpg`), Buffer.from(s.result.data, 'base64'));
  }
}
ws.close(); chrome.kill();
console.log(`\n${PAGES.length * 2} lượt xem trang, VẤN ĐỀ: ${problems.length}`);
for (const x of problems) console.log('  - ' + x);
console.log('Ảnh chụp: tests/output/visual/');
process.exit(problems.length ? 1 : 0);
