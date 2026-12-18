"""
Dò toàn bộ trang người đọc trên máy LOCAL (nên chạy sau seed_test_data.py để có dữ liệu):
mã lỗi, thời gian tải, ảnh hỏng, link nội bộ hỏng, chữ lạ (undefined/NaN...), thẻ SEO, bài nháp bị lộ.
  Chạy:  python -X utf8 tests/crawl_site.py
"""
import html, re, sys, time, os, urllib.request, urllib.error, urllib.parse, xml.etree.ElementTree as ET
from collections import Counter

BASE = os.environ.get('TEST_BASE_URL', 'http://localhost:4321')
DRAFT_MARKERS = ['Draft: Unfinished Story', 'Draft Two']
issues, timings, cache = [], [], {}


def fetch(path):
    if path in cache:
        return cache[path]
    url = path if path.startswith('http') else BASE + urllib.parse.quote(path, safe="/?=&%:+#")
    t = time.time()
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'crawl-test'}))
        res = (r.status, r.read(), r.headers.get('Content-Type', ''))
    except urllib.error.HTTPError as e:
        res = (e.code, e.read(), e.headers.get('Content-Type', ''))
    except Exception as e:  # noqa
        res = (0, str(e).encode(), '')
    timings.append((time.time() - t, path))
    cache[path] = res
    return res


def issue(path, msg):
    issues.append((path, msg))


def visible_text(doc):
    doc = re.sub(r'(?s)<(script|style)[^>]*>.*?</\1>', ' ', doc)
    return html.unescape(re.sub(r'<[^>]+>', ' ', doc))


# 1) sitemap
st, body, ct = fetch('/sitemap.xml')
try:
    root = ET.fromstring(body)
    urls = [e.text for e in root.iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
except ET.ParseError as e:
    issue('/sitemap.xml', f'XML lỗi: {e}')
    urls = []
for u in urls:
    if re.search(r'[^\x21-\x7e]', u):
        issue('/sitemap.xml', f'URL chưa mã hoá ký tự đặc biệt: {u}')
pages = [urllib.parse.unquote(urllib.parse.urlparse(u).path) for u in urls]
print(f'Sitemap: {len(pages)} URL')

# 2) thêm trang phân trang, tìm kiếm, 404
extra = ['/search?q=love', '/search?q=' + 'の', '/search?q=%25', '/search?q=', '/trending?page=2', '/trending?page=abc', '/trending?page=-1']
for p404 in ['/trending?page=999', '/search?q=love&page=50', '/story/khong-ton-tai', '/khong-ton-tai']:
    if fetch(p404)[0] != 404:
        issue(p404, 'Phải trả 404')
queue = list(dict.fromkeys(pages + extra))
seen = set()
links, imgs = Counter(), Counter()
titles = {}
while queue:
    p = queue.pop(0)
    if p in seen:
        continue
    seen.add(p)
    st, body, ct = fetch(p)
    if st != 200:
        issue(p, f'HTTP {st}')
        continue
    if 'text/html' not in ct:
        continue
    doc = body.decode('utf-8', 'replace')
    txt = visible_text(doc)
    for bad in ['undefined', 'NaN', '[object Object]', 'Invalid Date', 'null']:
        if re.search(r'(?<![\w-])' + re.escape(bad) + r'(?![\w-])', txt):
            issue(p, f'Chữ lạ trên trang: "{bad}"')
    for d in DRAFT_MARKERS:
        if d in txt:
            issue(p, f'Bài nháp bị lộ: {d}')
    t = re.search(r'<title>([^<]*)</title>', doc)
    if not t or not t.group(1).strip():
        issue(p, 'Thiếu <title>')
    else:
        titles.setdefault(html.unescape(t.group(1)), []).append(p)
    if not re.search(r'<meta name="description" content="[^"]+', doc):
        issue(p, 'Thiếu meta description')
    if not re.search(r'<link rel="canonical"', doc):
        issue(p, 'Thiếu canonical')
    h1 = len(re.findall(r'<h1[\s>]', doc))
    if h1 != 1:
        issue(p, f'Có {h1} thẻ <h1> (nên có đúng 1)')
    for a in re.findall(r'<a [^>]*href="(/[^"#]*)"', doc):
        a = html.unescape(a)
        links[a] += 1
        # theo các trang phân trang của trang danh sách
        if re.search(r'[?&]page=\d+', a) and urllib.parse.urlparse(a).path in [urllib.parse.urlparse(x).path for x in pages + extra]:
            queue.append(urllib.parse.unquote(a))
    for i in re.findall(r'<img [^>]*src="([^"]+)"', doc):
        imgs[html.unescape(i)] += 1

print(f'Đã dò {len(seen)} trang')

# 3) link nội bộ + ảnh
for a in links:
    path = urllib.parse.unquote(a)
    if path.startswith('/admin') or path.startswith('/api'):
        issue(a, 'Trang đọc có link vào admin/api')
        continue
    st, _, _ = fetch(path)
    if st != 200:
        issue(a, f'Link nội bộ hỏng (HTTP {st}), xuất hiện {links[a]} lần')
for i in imgs:
    if i.startswith('data:'):
        continue
    st, b, ct = fetch(i if i.startswith('http') else urllib.parse.unquote(i))
    if st != 200 or not ct.startswith('image/'):
        issue(i, f'Ảnh hỏng (HTTP {st}, {ct})')

# 4) tiêu đề trùng
for t, ps in titles.items():
    real = [p for p in ps if 'page=' not in p and 'search' not in p]
    if len(real) > 1:
        issue(', '.join(real[:3]), f'Nhiều trang trùng <title>: "{t}"')

# 5) tốc độ
slow = sorted(timings, reverse=True)[:5]
print('\nChậm nhất (server dev, chưa có cache CDN):')
for s, p in slow:
    print(f'  {s * 1000:6.0f} ms  {p}')
avg = sum(s for s, _ in timings) / max(1, len(timings))
print(f'Trung bình: {avg * 1000:.0f} ms / {len(timings)} request')

print(f'\nVẤN ĐỀ: {len(issues)}')
for p, m in issues:
    print(f'  - {m}  [{p}]')
sys.exit(1 if issues else 0)
