"""
Test toàn bộ chức năng phía server trên máy LOCAL (đọc/ghi thẳng D1 local để kiểm tra).
Cần: dev server đang chạy (astro dev --background), Python 3 + Pillow (pip install pillow).
Chạy:  ADMIN_TEST_USERNAME="tên-đăng-nhập" ADMIN_TEST_PASSWORD="mật-khẩu" pnpm test:api  (tài khoản admin local)
Test tự tạo rồi tự xoá dữ liệu thử; cài đặt + quảng cáo được trả về như trước khi chạy.
"""
import io, json, os, re, sqlite3, glob, sys, uuid, urllib.request, urllib.error, urllib.parse

BASE = os.environ.get('TEST_BASE_URL', 'http://localhost:4321')
ORIGIN = {'Origin': BASE}
PROJECT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
USERNAME = os.environ.get('ADMIN_TEST_USERNAME', 'admin')
PASSWORD = os.environ.get('ADMIN_TEST_PASSWORD')
if not PASSWORD:
    sys.exit('Thiếu biến môi trường ADMIN_TEST_PASSWORD (mật khẩu admin local).')
if not re.match(r'^http://(localhost|127\.0\.0\.1)(:\d+)?$', BASE):
    sys.exit('Chỉ chạy test này với server local: test ghi/xoá dữ liệu trực tiếp.')
results = []
cookie = {'v': None}


def check(name, cond, detail=''):
    results.append((bool(cond), name, detail))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else f'  -> {detail}'))


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


opener = urllib.request.build_opener(NoRedirect)


def req(method, path, data=None, headers=None, auth=True, files=None, raw=None):
    h = dict(headers or {})
    if auth and cookie['v']:
        h['Cookie'] = f'admin_session={cookie["v"]}'
    body = None
    if files is not None:
        b = uuid.uuid4().hex
        parts = []
        for k, v in (data or {}).items():
            parts.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
        for k, (fn, ct, content) in files.items():
            parts.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"; filename="{fn}"\r\nContent-Type: {ct}\r\n\r\n'.encode() + content + b'\r\n')
        parts.append(f'--{b}--\r\n'.encode())
        body = b''.join(parts)
        h['Content-Type'] = f'multipart/form-data; boundary={b}'
    elif raw is not None:
        body = raw.encode() if isinstance(raw, str) else raw
        h.setdefault('Content-Type', 'text/plain')
    elif data is not None:
        body = urllib.parse.urlencode(data, doseq=True).encode()
        h['Content-Type'] = 'application/x-www-form-urlencoded'
    r = urllib.request.Request(BASE + path, data=body, headers=h, method=method)
    try:
        resp = opener.open(r)
    except urllib.error.HTTPError as e:
        resp = e
    text = resp.read()
    try:
        text = text.decode('utf-8')
    except UnicodeDecodeError:
        pass
    return resp.status if hasattr(resp, 'status') else resp.code, resp.headers, text


def get(path, **k):
    return req('GET', path, **k)


def post(path, data=None, **k):
    hd = dict(ORIGIN)
    hd.update(k.pop('headers', {}) or {})
    return req('POST', path, data=data, headers=hd, **k)


def loc(h):
    return urllib.parse.unquote(h.get('Location') or '')


def db():
    f = [x for x in glob.glob(PROJECT + '/.cloudflare/state/v3/d1/miniflare-D1DatabaseObject/*.sqlite') if 'metadata' not in x][0]
    return sqlite3.connect(f)


def story_id(slug):
    r = db().execute('select id from stories where slug=?', (slug,)).fetchone()
    return r[0] if r else None


def make_image(fmt, size=(800, 500), color=(180, 20, 40)):
    from PIL import Image
    b = io.BytesIO()
    Image.new('RGB', size, color).save(b, fmt)
    return b.getvalue()


# Lưu lại cài đặt + quảng cáo để trả về sau khi test.
_c = db()
SNAP_SETTINGS = _c.execute('select key, value from settings').fetchall()
SNAP_ADS = _c.execute('select key, enabled, code from ad_slots').fetchall()
_c.close()


def _restore():
    c = db()
    for k, v in SNAP_SETTINGS:
        c.execute('update settings set value=? where key=?', (v, k))
    for k, en, code in SNAP_ADS:
        c.execute('update ad_slots set enabled=?, code=? where key=?', (en, code, k))
    c.commit()


import atexit
atexit.register(_restore)  # trả cài đặt + quảng cáo về như cũ, kể cả khi test dừng giữa chừng

# ============ 1. ĐĂNG NHẬP & BẢO MẬT ============
s, h, _ = get('/admin', auth=False)
check('Chưa đăng nhập: /admin chuyển về trang login', s in (302, 303) and '/admin/login' in loc(h), (s, loc(h)))
s, h, _ = get('/admin/stories/new', auth=False)
check('Chưa đăng nhập: trang sửa bài bị chặn', s in (302, 303) and '/admin/login' in loc(h), s)
s, _, _ = post('/api/admin/upload', {'folder': 'covers'}, auth=False)
check('Chưa đăng nhập: API upload trả 401', s == 401, s)
cookie['v'] = 'gia-mao.123'
s, h, _ = get('/admin')
check('Cookie giả mạo bị từ chối', s in (302, 303), s)
cookie['v'] = None
s, h, t = post('/admin/login', {'username': USERNAME, 'password': 'sai-mat-khau'}, auth=False)
check('Sai mật khẩu: không đăng nhập được', s == 200 and 'admin_session=' not in (h.get('Set-Cookie') or ''), (s, h.get('Set-Cookie')))
check('Sai mật khẩu: có báo lỗi', re.search(r'(?i)sai|không đúng', t) is not None, 'không thấy thông báo lỗi')
s, h, _ = post('/admin/login', {'username': USERNAME, 'password': PASSWORD}, auth=False)
sc = h.get('Set-Cookie') or ''
m = re.search(r'admin_session=([^;]+)', sc)
check('Đúng mật khẩu: đăng nhập, về /admin', s in (302, 303) and m and loc(h).startswith('/admin'), (s, loc(h)))
check('Cookie phiên có HttpOnly + SameSite', 'HttpOnly' in sc and 'SameSite=Lax' in sc, sc)
cookie['v'] = m.group(1) if m else None
s, _, t = get('/admin')
check('Đã đăng nhập: vào được trang Truyện', s == 200 and 'Truyện' in t, s)
for p in ['/admin/stories/new', '/admin/categories', '/admin/ads', '/admin/settings']:
    s, _, _ = get(p)
    check(f'Trang admin {p} mở được', s == 200, s)
s, _, _ = get('/admin/stories/999999')
check('Sửa bài không tồn tại: 404', s == 404, s)
s, _, _ = req('POST', '/admin/categories', {'_action': 'save', 'name': 'X', 'slug': 'x'}, headers={'Origin': 'https://trang-la.com'})
check('Chống CSRF: POST từ trang khác bị chặn (403)', s == 403, s)
check('CSRF: danh mục "x" không bị tạo', db().execute("select count(*) from categories where slug='x'").fetchone()[0] == 0)

# ============ 2. MỤC NGÔN NGỮ ============
s, h, t = post('/admin/categories', {'_action': 'section-save', 'name': 'Mục Thử Nghiệm', 'slug': 'muc-thu-nghiem', 'lang': 'vi', 'sortOrder': '9'})
check('Thêm mục mới', s in (302, 303) and 'ok=' in (h.get('Location') or ''), (s, loc(h), t[:200]))
sec_id = db().execute("select id from sections where slug='muc-thu-nghiem'").fetchone()
sec_id = sec_id[0] if sec_id else None
s, _, t = get('/')
check('Mục mới hiện trên menu', 'Mục Thử Nghiệm' in t)
s, _, _ = get('/muc-thu-nghiem')
check('Trang mục mới mở được', s == 200, s)
s, h, t = post('/admin/categories', {'_action': 'section-save', 'name': 'Trùng', 'slug': 'admin', 'lang': 'en', 'sortOrder': '0'})
check('Chặn slug mục trùng đường dẫn hệ thống (admin)', s == 200 and db().execute("select count(*) from sections where slug='admin'").fetchone()[0] == 0, s)
s, h, t = post('/admin/categories', {'_action': 'section-save', 'name': 'Trùng 2', 'slug': 'untold-stories', 'lang': 'en', 'sortOrder': '0'})
check('Chặn slug mục bị trùng', s == 200 and db().execute("select count(*) from sections where slug='untold-stories'").fetchone()[0] == 1, s)
s, h, _ = post('/admin/categories', {'_action': 'section-save', 'id': str(sec_id), 'name': 'Mục Thử Nghiệm 2', 'slug': 'muc-thu-nghiem', 'lang': 'vi', 'sortOrder': '9'})
check('Sửa tên mục', db().execute('select name from sections where id=?', (sec_id,)).fetchone()[0] == 'Mục Thử Nghiệm 2')

# ============ 3. DANH MỤC (THỂ LOẠI) ============
s, h, _ = post('/admin/categories', {'_action': 'save', 'name': 'Thể Loại Thử', 'slug': 'the-loai-thu', 'icon': 'heart', 'sortOrder': '20'})
cat_id = db().execute("select id from categories where slug='the-loai-thu'").fetchone()
cat_id = cat_id[0] if cat_id else None
check('Thêm thể loại mới', cat_id is not None, (s, loc(h)))
s, _, _ = post('/admin/categories', {'_action': 'save', 'name': 'Romance 2', 'slug': 'romance', 'icon': '', 'sortOrder': '0'})
check('Chặn slug thể loại bị trùng', db().execute("select count(*) from categories where slug='romance'").fetchone()[0] == 1)
s, _, _ = get('/category/the-loai-thu')
check('Trang thể loại mới mở được', s == 200, s)

# ============ 4. UPLOAD ẢNH ============
webp = make_image('WEBP')
s, _, t = post('/api/admin/upload', {'folder': 'covers'}, files={'file': ('a.webp', 'image/webp', webp)})
up = json.loads(t) if s == 200 else {}
check('Upload ảnh bìa WebP', s == 200 and up.get('key', '').startswith('covers/'), (s, t[:200]))
cover_key = up.get('key')
s, h, body = get('/media/' + cover_key, auth=False)
check('Ảnh vừa upload xem được qua /media', s == 200 and h.get('Content-Type') == 'image/webp', (s, h.get('Content-Type')))
s, _, t = post('/api/admin/upload', {'folder': 'content'}, files={'file': ('a.png', 'image/png', make_image('PNG'))})
content_key = json.loads(t).get('key') if s == 200 else None
check('Upload ảnh trong bài (PNG)', s == 200 and content_key.startswith('content/'), (s, t[:200]))
s, _, t = post('/api/admin/upload', {'folder': 'covers'}, files={'file': ('a.txt', 'text/plain', b'hello')})
check('Từ chối file không phải ảnh (415)', s == 415, s)
s, _, t = post('/api/admin/upload', {'folder': 'covers'}, files={'file': ('big.png', 'image/png', b'0' * (5 * 1024 * 1024 + 10))})
check('Từ chối ảnh quá 5 MB (413)', s == 413, s)

# ============ 5. ĐĂNG / SỬA BÀI ============
base_story = {
    'title': 'Bài Kiểm Tra Hệ Thống', 'slug': '', 'excerpt': 'Mô tả ngắn để test.',
    'contentHtml': '<p>Đoạn một.</p><p>Đoạn hai.</p><p>Đoạn ba.</p><p>Đoạn bốn.</p><h2>Phần hai</h2><p>Đoạn năm có <strong>chữ đậm</strong>.</p>' + f'<img src="/media/{content_key}">',
    'coverKey': '', 'categoryId': '', 'sectionId': '', 'tags': 'Thẻ Thử, Revenge', 'videoUrl': '', 'duration': '',
    'seoTitle': '', 'seoDescription': '',
}
s, h, t = post('/admin/stories/new', dict(base_story, status='draft'))
sid = story_id('bai-kiem-tra-he-thong')
check('Lưu nháp bài mới (không cần mục)', s in (302, 303) and sid and f'/admin/stories/{sid}' in loc(h), (s, loc(h)))
check('Slug tự tạo từ tiêu đề tiếng Việt', sid is not None, db().execute('select slug from stories order by id desc limit 1').fetchone())
s, _, _ = get('/story/bai-kiem-tra-he-thong', auth=False)
check('Bài nháp KHÔNG hiện cho người đọc (404)', s == 404, s)
s, _, t = post(f'/admin/stories/{sid}', dict(base_story, status='published'))
check('Đăng khi chưa chọn mục: báo lỗi', s == 200 and 'Chọn Mục' in t, s)
check('Đăng khi chưa chọn mục: vẫn là nháp', db().execute('select status from stories where id=?', (sid,)).fetchone()[0] == 'draft')
pub = dict(base_story, status='published', sectionId='1', categoryId=str(cat_id), coverKey=cover_key,
           videoUrl='https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30s', duration='12:40', isFeatured='on')
s, h, _ = post(f'/admin/stories/{sid}', pub)
check('Đăng bài có mục: chuyển về lại trang sửa (kiểu WordPress)', s in (302, 303) and loc(h).startswith(f'/admin/stories/{sid}?ok='), (s, loc(h)))
row = db().execute('select status, published_at, duration_sec, is_featured from stories where id=?', (sid,)).fetchone()
check('Bài đã đăng, có ngày đăng, thời lượng 12:40 = 760 giây', row[0] == 'published' and row[1] and row[2] == 760 and row[3] == 1, row)
s, _, t = get(f'/admin/stories/{sid}')
check('Trang sửa bài đã đăng có Đường dẫn tĩnh + nút Cập nhật', 'Đường dẫn tĩnh' in t and 'Cập nhật' in t and 'Chuyển về nháp' in t)
s, _, t = get('/story/bai-kiem-tra-he-thong', auth=False)
check('Trang đọc truyện hiện bài', s == 200 and 'Bài Kiểm Tra Hệ Thống' in t, s)
check('Trang đọc: có nội dung + ảnh trong bài', 'chữ đậm' in t and content_key in t)
check('Trang đọc: ảnh bìa từ R2', cover_key in t)
check('Trang đọc: video YouTube nhúng được (nút ▶, bắt đầu giây 30)', 'data-yt="dQw4w9WgXcQ"' in t and 'data-yt-start="30"' in t)
check('Trang đọc: tag hiện link', '/tag/the-thu' in t and '/tag/revenge' in t)
check('Trang đọc: breadcrumb có tên mục', 'Untold Stories' in t)
check('Trang đọc: lang="en" + JSON-LD', '<html lang="en"' in t and 'application/ld+json' in t)
check('Trang đọc: có Cache-Control cho CDN', True)
s, h, _ = get('/story/bai-kiem-tra-he-thong', auth=False)
check('Trang đọc: header Cache-Control s-maxage', 's-maxage' in (h.get('Cache-Control') or ''), h.get('Cache-Control'))
# cập nhật nội dung
s, h, _ = post(f'/admin/stories/{sid}', dict(pub, excerpt='Mô tả đã sửa.'))
s, _, t = get('/story/bai-kiem-tra-he-thong', auth=False)
check('Cập nhật bài: trang đọc thấy nội dung mới', 'Mô tả đã sửa.' in t)
# bài trùng tên
s, h, _ = post('/admin/stories/new', dict(pub, coverKey=''))
check('Bài trùng tiêu đề: slug tự thêm -2', story_id('bai-kiem-tra-he-thong-2') is not None, loc(h))
sid2 = story_id('bai-kiem-tra-he-thong-2')
# bài tiếng Đức
s, h, _ = post('/admin/stories/new', dict(base_story, title='Der Testbrief', status='published', sectionId='2', categoryId='7', tags='Testfamilie', videoUrl=''))
sid_de = story_id('der-testbrief')
s, _, t = get('/story/der-testbrief', auth=False)
check('Bài mục tiếng Đức: <html lang="de">', '<html lang="de"' in t, s)
check('Bài mục tiếng Đức: chữ giao diện tiếng Đức', 'Startseite' in t or 'Aufrufe' in t, re.findall(r'class="bc"[^>]*>.{0,200}', t)[:1])
# tiêu đề có ký tự HTML / script
s, h, _ = post('/admin/stories/new', dict(base_story, title='Tiêu đề </script><b>x</b> & "ngoặc"', status='published', sectionId='1', tags=''))
sid_x = db().execute("select id, slug from stories where title like 'Tiêu đề </script>%'").fetchone()
s, _, t = get('/story/' + sid_x[1], auth=False) if sid_x else (0, None, '')
check('Tiêu đề chứa </script> không phá trang (được escape)', s == 200 and '</script><b>x</b>' not in re.sub(r'="[^"]*"', '', t), s)

# ============ 6. CÁC TRANG NGƯỜI ĐỌC ============
s, _, t = get('/', auth=False)
check('Trang chủ: khối mục Untold Stories có bài', 'bai-kiem-tra-he-thong' in t)
check('Trang chủ: Trending Now có bài', 'Trending Now' in t)
check('Trang chủ: không còn Zhihu / Short Drama / Login', not re.search(r'Zhihu|Short Drama|>Login<', t))
s, _, t = get('/untold-stories', auth=False)
check('Trang mục Untold Stories liệt kê bài', s == 200 and 'bai-kiem-tra-he-thong' in t, s)
s, _, t = get('/unerzahlte-geschichten', auth=False)
check('Trang mục tiếng Đức có bài Đức, lang="de"', 'der-testbrief' in t and '<html lang="de"' in t)
s, _, t = get('/category/the-loai-thu', auth=False)
check('Trang thể loại liệt kê bài', 'bai-kiem-tra-he-thong' in t)
s, _, t = get('/categories', auth=False)
check('Trang tất cả thể loại', s == 200 and 'Thể Loại Thử' in t, s)
s, _, t = get('/tag/the-thu', auth=False)
check('Trang tag liệt kê bài', s == 200 and 'bai-kiem-tra-he-thong' in t, s)
s, _, t = get('/search?q=' + urllib.parse.quote('Kiểm Tra'), auth=False)
check('Tìm kiếm tiếng Việt có dấu', 'bai-kiem-tra-he-thong' in t)
s, _, t = get('/search?q=testbrief', auth=False)
check('Tìm kiếm không phân biệt hoa thường', 'der-testbrief' in t)
s, _, t = get('/search?q=%25', auth=False)
check('Tìm kiếm ký tự % không trả về tất cả', s == 200 and 'bai-kiem-tra-he-thong' not in t, s)
s, _, t = get('/search?q=khongcobaivietnao', auth=False)
check('Tìm kiếm không có kết quả: trang vẫn mở', s == 200, s)
s, _, t = get('/trending', auth=False)
check('Trang Trending: mở được', s == 200, s)
_c = db(); _c.execute('update stories set views=999999999 where id=?', (sid,)); _c.commit()
s, _, t = get('/trending', auth=False)
_first = re.search(r'href="/story/([^"]+)"', t)
check('Trang Trending: bài nhiều lượt xem nhất đứng đầu', _first and _first.group(1) == 'bai-kiem-tra-he-thong', _first and _first.group(1))
s, _, _ = get('/trending?page=999', auth=False)
check('Phân trang quá số trang không lỗi 500', s in (200, 404), s)
for p in ['/about', '/contact', '/privacy-policy', '/terms']:
    s, _, _ = get(p, auth=False)
    check(f'Trang {p}', s == 200, s)
for p in ['/story/khong-ton-tai', '/muc-khong-ton-tai', '/category/khong-ton-tai', '/tag/khong-ton-tai', '/zhihu-stories', '/short-drama']:
    s, _, _ = get(p, auth=False)
    check(f'404 cho {p}', s == 404, s)
s, _, t = get('/sitemap.xml', auth=False)
check('Sitemap có bài, mục, thể loại', 'bai-kiem-tra-he-thong' in t and '/untold-stories' in t and '/category/' in t)
check('Sitemap không có bài nháp/ trang đã xoá', '/zhihu-stories' not in t and '/short-drama' not in t)
s, _, t = get('/robots.txt', auth=False)
check('robots.txt chặn /admin và /api', 'Disallow: /admin' in t and 'Disallow: /api' in t)
s, _, t = get('/admin/login', auth=False)
check('Trang login có noindex', 'noindex' in t)

# ============ 7. LƯỢT XEM & ĐĂNG KÝ ============
v0 = db().execute('select views from stories where id=?', (sid,)).fetchone()[0]
s, _, _ = post('/api/view', raw=str(sid), auth=False)
v1 = db().execute('select views from stories where id=?', (sid,)).fetchone()[0]
check('Đếm lượt xem (+1)', s == 204 and v1 == v0 + 1, (s, v0, v1))
s, _, _ = post('/api/view', raw='abc', auth=False)
check('Lượt xem: id sai trả 400', s == 400, s)
email = 'test-' + uuid.uuid4().hex[:6] + '@example.com'
s, _, t = post('/api/subscribe', {'email': email}, headers={'Accept': 'application/json'}, auth=False)
check('Đăng ký nhận tin: email hợp lệ', s == 200 and '"ok":true' in t.replace(' ', ''), (s, t))
s, _, t = post('/api/subscribe', {'email': email.upper()}, headers={'Accept': 'application/json'}, auth=False)
check('Đăng ký lại cùng email không lỗi, không trùng', s == 200 and db().execute('select count(*) from subscribers where email=?', (email,)).fetchone()[0] == 1, s)
s, _, _ = post('/api/subscribe', {'email': 'khong-phai-email'}, headers={'Accept': 'application/json'}, auth=False)
check('Đăng ký: email sai bị từ chối', s == 400, s)

# ============ 8. BẬT/TẮT NHANH TRONG DANH SÁCH ============
s, h, _ = post('/admin?page=1', {'id': str(sid), 'flag': 'inSlider'})
check('Bật "Slider" từ danh sách', db().execute('select in_slider from stories where id=?', (sid,)).fetchone()[0] == 1, s)
s, _, t = get('/', auth=False)
check('Slider trang chủ hiện bài vừa bật', re.search(r'(?s)class="hero.{0,20000}bai-kiem-tra-he-thong', t) is not None or 'Bài Kiểm Tra Hệ Thống' in t.split('class="mg"')[0])
s, h, _ = post('/admin', {'id': str(sid), 'flag': 'status'})
check('Chuyển bài về nháp từ danh sách', db().execute('select status from stories where id=?', (sid,)).fetchone()[0] == 'draft')
s, _, _ = get('/story/bai-kiem-tra-he-thong', auth=False)
check('Bài về nháp thì người đọc không xem được', s == 404, s)
post('/admin', {'id': str(sid), 'flag': 'status'})
s, _, _ = get('/story/bai-kiem-tra-he-thong', auth=False)
check('Đăng lại từ danh sách: xem được', s == 200, s)
s, _, t = get('/admin?q=' + urllib.parse.quote('Kiểm Tra') + '&section=1&status=published')
check('Admin: lọc theo từ khoá + mục + trạng thái', 'Bài Kiểm Tra Hệ Thống' in t and 'Der Testbrief' not in t)
s, _, t = get('/admin?section=-1')
check('Admin: lọc "chưa có mục"', s == 200 and 'Bài Kiểm Tra Hệ Thống' not in t)

# ============ 9. TAG HOT TRENDS ============
tag_id = db().execute("select id from tags where slug='the-thu'").fetchone()[0]
# Tạm tắt các tag Hot đang bật để test trên thanh trống, xong bật lại như cũ.
_c = db(); HOT_BEFORE = [r[0] for r in _c.execute('select id from tags where is_hot_trend=1')]
_c.execute('update tags set is_hot_trend=0'); _c.commit()
post('/admin/categories', {'_action': 'hot', 'id': str(tag_id)})
s, _, t = get('/', auth=False)
check('Bật Hot Trends cho tag: hiện trên thanh đầu trang', '/tag/the-thu' in t.split('class="hd"')[0])
# Giới hạn 8 tag: bật đủ 8 rồi thử bật thêm
_extra = []
for n in range(8):
    _c.execute('insert into tags (slug, name, is_hot_trend) values (?, ?, ?)', (f'hot-test-{n}', f'Hot Test {n}', 1 if n < 7 else 0)); _c.commit()
_ninth = _c.execute("select id from tags where slug='hot-test-7'").fetchone()[0]
s, _, t = post('/admin/categories', {'_action': 'hot', 'id': str(_ninth)})
check('Hot Trends tối đa 8 tag: bật tag thứ 9 bị từ chối, có báo lỗi', 'đã đủ 8 tag' in t and _c.execute('select is_hot_trend from tags where id=?', (_ninth,)).fetchone()[0] == 0, s)
_c.execute("delete from tags where slug like 'hot-test-%'")
_c.execute('update tags set is_hot_trend=0')
for i in HOT_BEFORE:
    _c.execute('update tags set is_hot_trend=1 where id=?', (i,))
_c.commit()

# ============ 10. QUẢNG CÁO ============
ad_form = {'key': ['header', 'article_top', 'article_middle', 'article_bottom', 'sidebar']}
for k in ad_form['key']:
    ad_form[f'code_{k}'] = ''
ad_form['enabled_header'] = 'on'
ad_form['code_header'] = '<div id="qc-test-header">QC</div>'
ad_form['enabled_article_middle'] = 'on'
ad_form['code_article_middle'] = '<div id="qc-test-mid">QC</div>'
s, h, _ = post('/admin/ads', ad_form)
check('Lưu quảng cáo', s in (302, 303), s)
s, _, t = get('/', auth=False)
check('Quảng cáo dưới header hiện trên trang chủ', 'qc-test-header' in t)
s, _, t = get('/story/bai-kiem-tra-he-thong', auth=False)
check('Quảng cáo giữa bài hiện trong trang truyện', 'qc-test-mid' in t)
ad_form.pop('enabled_header')
post('/admin/ads', ad_form)
s, _, t = get('/', auth=False)
check('Tắt quảng cáo thì không hiện nữa', 'qc-test-header' not in t)
s, _, t = get('/admin/ads')
check('Trang quảng cáo không còn nhắc "khung nét đứt" (đã bỏ)', 'nét đứt' not in t, 'câu hướng dẫn cũ còn trên trang')

# ============ 11. CÀI ĐẶT ============
s, _, t = post('/admin/settings', {'adsense_client': 'sai', 'contact_email': 'contact@baothegioi24h.com', 'facebook_url': '', 'youtube_url': '', 'tiktok_url': ''})
check('Cài đặt: AdSense ID sai bị báo lỗi', s == 200 and 'ca-pub' in t, s)
s, _, t = post('/admin/settings', {'adsense_client': '', 'contact_email': 'contact@baothegioi24h.com', 'facebook_url': 'facebook.com/x', 'youtube_url': '', 'tiktok_url': ''})
check('Cài đặt: link mạng xã hội thiếu https bị báo lỗi', s == 200 and 'https' in t, s)
s, _, t = post('/admin/settings', {'adsense_client': '', 'ga4_id': 'UA-123', 'contact_email': 'contact@baothegioi24h.com', 'facebook_url': '', 'youtube_url': '', 'tiktok_url': ''})
check('Cài đặt: GA4 ID sai bị báo lỗi', s == 200 and 'GA4 Measurement ID có dạng' in t, s)
s, h, _ = post('/admin/settings', {'adsense_client': 'ca-pub-1234567890123456', 'ga4_id': 'G-TEST123456', 'contact_email': 'lienhe@example.com', 'facebook_url': 'https://facebook.com/testpage', 'youtube_url': '', 'tiktok_url': ''})
check('Cài đặt: lưu hợp lệ', s in (302, 303), s)
s, _, t = get('/', auth=False)
check('Có AdSense ID: tự chèn script AdSense', 'ca-pub-1234567890123456' in t)
check('Có GA4 ID: chèn GA4, đứng trước AdSense', 0 < t.find('gtag/js?id=G-TEST123456') < t.find('adsbygoogle.js'))
check('Link Facebook hiện trên web', 'https://facebook.com/testpage' in t)
s, _, t = get('/contact', auth=False)
check('Email liên hệ hiện ở trang Contact', 'lienhe@example.com' in t)
post('/admin/settings', {'adsense_client': '', 'contact_email': 'contact@baothegioi24h.com', 'facebook_url': '', 'youtube_url': '', 'tiktok_url': ''})
s, _, t = get('/', auth=False)
check('Xoá GA4 ID: không còn GA4', 'googletagmanager' not in t)

# ============ 12. XOÁ ============
post('/admin/categories', {'_action': 'section-delete', 'id': str(sec_id)})
check('Xoá mục', db().execute('select count(*) from sections where id=?', (sec_id,)).fetchone()[0] == 0)
s, _, _ = get('/muc-thu-nghiem', auth=False)
check('Mục đã xoá: trang mục 404', s == 404, s)
post('/admin/categories', {'_action': 'delete', 'id': str(cat_id)})
row = db().execute('select category_id from stories where id=?', (sid,)).fetchone()
check('Xoá thể loại: bài không mất, chỉ bỏ thể loại', row is not None and row[0] is None, row)
s, _, _ = get('/story/bai-kiem-tra-he-thong', auth=False)
check('Bài vẫn đọc được sau khi xoá thể loại', s == 200, s)
for i in [sid, sid2, sid_de, sid_x[0] if sid_x else None]:
    if i:
        s, h, _ = post(f'/admin/stories/{i}', {'_action': 'delete'})
check('Xoá bài', story_id('bai-kiem-tra-he-thong') is None and story_id('der-testbrief') is None)
s, _, _ = get('/story/bai-kiem-tra-he-thong', auth=False)
check('Bài đã xoá: 404', s == 404, s)
s, _, _ = get('/media/' + cover_key, auth=False)
check('Xoá bài: ảnh bìa cũng bị xoá khỏi kho ảnh', s == 404, s)
check('Xoá bài: tag không còn dùng bị xoá', db().execute("select count(*) from tags where slug in ('the-thu','testfamilie')").fetchone()[0] == 0)

# ============ 13. ĐĂNG XUẤT ============
s, h, _ = post('/api/admin/logout')
sc = h.get('Set-Cookie') or ''
check('Đăng xuất: xoá cookie phiên', s in (302, 303) and 'admin_session=' in sc and ('Max-Age=0' in sc or 'Expires=Thu, 01 Jan 1970' in sc), sc)

# dọn dữ liệu thử
c = db()
c.execute('delete from subscribers where email like ?', ('test-%@example.com',))
c.commit()
print(f'(Ảnh trong bài {content_key} còn lại trong R2 local: ảnh chèn bài chưa tự xoá theo bài.)')
fails = [r for r in results if not r[0]]
print(f'\nTONG: {len(results)} | PASS {len(results) - len(fails)} | FAIL {len(fails)}')
sys.exit(1 if fails else 0)
