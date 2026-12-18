"""
Nạp DỮ LIỆU THỬ vào máy LOCAL qua đúng form admin (như người dùng thật đăng bài), để soi lỗi giao diện.
  Nạp:  ADMIN_TEST_USERNAME="..." ADMIN_TEST_PASSWORD="..." python -X utf8 tests/seed_test_data.py
  Xoá:  ADMIN_TEST_USERNAME="..." ADMIN_TEST_PASSWORD="..." python -X utf8 tests/seed_test_data.py --clear
Danh sách bài đã tạo lưu ở tests/output/test-data.json để xoá đúng những bài đó (bài thật không bị đụng).
Cần: dev server đang chạy, Python 3 + Pillow.
"""
import io, json, os, random, re, sqlite3, glob, sys, time, uuid, urllib.request, urllib.error, urllib.parse

BASE = os.environ.get('TEST_BASE_URL', 'http://localhost:4321')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATE = os.path.join(ROOT, 'tests', 'output', 'test-data.json')
USERNAME = os.environ.get("ADMIN_TEST_USERNAME", "admin")
PASSWORD = os.environ.get('ADMIN_TEST_PASSWORD') or sys.exit('Thiếu biến môi trường ADMIN_TEST_PASSWORD.')
if not re.match(r'^http://(localhost|127\.0\.0\.1)(:\d+)?$', BASE):
    sys.exit('Chỉ chạy với server local.')
random.seed(24)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


opener = urllib.request.build_opener(NoRedirect)
COOKIE = {}


def http(method, path, data=None, files=None):
    h = {'Origin': BASE}
    if COOKIE.get('v'):
        h['Cookie'] = 'admin_session=' + COOKIE['v']
    body = None
    if files:
        b = uuid.uuid4().hex
        parts = [f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in (data or {}).items()]
        for k, (fn, ct, content) in files.items():
            parts.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"; filename="{fn}"\r\nContent-Type: {ct}\r\n\r\n'.encode() + content + b'\r\n')
        parts.append(f'--{b}--\r\n'.encode())
        body = b''.join(parts)
        h['Content-Type'] = f'multipart/form-data; boundary={b}'
    elif data is not None:
        body = urllib.parse.urlencode(data, doseq=True).encode()
        h['Content-Type'] = 'application/x-www-form-urlencoded'
    try:
        r = opener.open(urllib.request.Request(BASE + path, data=body, headers=h, method=method))
    except urllib.error.HTTPError as e:
        r = e
    return r.status if hasattr(r, 'status') else r.code, r.headers, r.read().decode('utf-8', 'replace')


def login():
    s, h, _ = http('POST', '/admin/login', {'username': USERNAME, 'password': PASSWORD})
    m = re.search(r'admin_session=([^;]+)', h.get('Set-Cookie') or '')
    if not m:
        sys.exit('Đăng nhập thất bại: kiểm tra ADMIN_TEST_USERNAME / ADMIN_TEST_PASSWORD.')
    COOKIE['v'] = m.group(1)


def db():
    f = [x for x in glob.glob(ROOT + '/.cloudflare/state/v3/d1/miniflare-D1DatabaseObject/*.sqlite') if 'metadata' not in x][0]
    return sqlite3.connect(f)


# ---------------------------------------------------------------- xoá
if '--clear' in sys.argv:
    login()
    if not os.path.exists(STATE):
        sys.exit('Không có tests/output/test-data.json: chưa nạp dữ liệu thử.')
    st = json.load(open(STATE, encoding='utf-8'))
    for sid in st['stories']:
        http('POST', f'/admin/stories/{sid}', {'_action': 'delete'})
    c = db()
    for tid in st.get('hot_tags', []):
        c.execute('update tags set is_hot_trend=0 where id=?', (tid,))
    c.commit()
    os.remove(STATE)
    print(f'Đã xoá {len(st["stories"])} bài thử (kèm ảnh bìa, tag không còn dùng).')
    sys.exit(0)

# ---------------------------------------------------------------- nội dung
TEXT = {
    'en': ["The rain had not stopped for three days when the letter finally arrived.", "Nobody in the family wanted to be the first to open it.",
           "My mother set the table as if nothing had happened, but her hands were shaking.", "Ten years of silence can turn a house into a museum of things unsaid.",
           "I remembered the night my brother left, slamming the door so hard the photographs fell.", "That was the night everything we believed about our father started to crack.",
           "“You never asked me why,” she whispered, and I realised she was right.", "Some secrets are kept to protect us; others are kept to protect the people who lie."],
    'de': ["Dreißig Jahre lang lag der Brief ungeöffnet im Schrank meiner Mutter.", "Niemand in der Familie wagte es, ihn zu öffnen.",
           "Mein Vater schwieg beim Abendessen, wie er es immer tat, wenn etwas nicht stimmte.", "Draußen fiel der erste Schnee, und die Straßen wurden still.",
           "„Du musst es wissen“, sagte meine Großmutter und schob mir den Umschlag zu.", "Ich öffnete ihn erst, als alle schliefen."],
    'fr': ["Il pleuvait sur Paris le jour où j’ai retrouvé la lettre oubliée.", "Ma sœur m’avait toujours dit que notre père était parti sans un mot.",
           "Pourtant, l’écriture sur l’enveloppe était bien la sienne.", "« Pardonne-moi », disait la première ligne, et mon cœur s’est arrêté.",
           "Vingt ans de silence peuvent effacer beaucoup de choses, mais pas tout.", "Ce soir-là, j’ai compris pourquoi ma mère ne parlait jamais de lui."],
    'es': ["¿Quién guarda una carta durante cuarenta años sin abrirla?", "La casa de la abuela olía a café y a secretos.",
           "Cuando la vendimos, encontré una caja debajo del suelo de la cocina.", "¡Nunca imaginé lo que había dentro!",
           "Mi madre lloró en silencio, como siempre hacía cuando algo le dolía de verdad.", "Aquella noche, la familia entera cambió para siempre."],
    'ja': ["十年前の約束を、彼だけが覚えていた。", "雨の夜、私は駅のホームで彼を待っていた。",
           "母は何も言わずに、古い手紙を私に渡した。", "その手紙には、父の本当の名前が書かれていた。",
           "「ごめんね」と彼女は小さな声で言った。", "あの日から、私たちの家族は少しずつ変わっていった。"],
    'zh-Hant': ["整理遺物時，我在母親的抽屜裡發現了一張泛黃的舊照片。", "照片上的男人，我從來沒有見過。",
                "父親沉默了很久，最後只說了一句：「那是你的親生父親。」", "那一夜，我整夜沒有睡著。",
                "她回到了二十歲那年，這一次她不再忍讓。", "有些秘密，是為了保護我們而存在的。"],
}


def body(lang, paragraphs, rich=False):
    t = TEXT[lang]
    out = []
    for i in range(paragraphs):
        n = random.randint(3, 6)
        out.append('<p>' + ' '.join(random.choice(t) for _ in range(n)) + '</p>')
        if rich and i == 2:
            out.append('<h2>Chapter Two</h2>')
        if rich and i == 4:
            out.append('<blockquote><p>' + t[0] + '</p></blockquote>')
        if rich and i == 5:
            out.append('<ul><li><p>' + t[1] + '</p></li><li><p>' + t[2] + '</p></li></ul><ol><li><p>' + t[3] + '</p></li><li><p>' + t[4] + '</p></li></ol>')
        if rich and i == 6:
            out.append('<h3>Later that night</h3><p>Read more on <a href="https://example.com/story">our partner site</a>.</p><hr>')
    return ''.join(out)


def cover_image(label, hue):
    from PIL import Image, ImageDraw
    w, h = 1600, 1000
    im = Image.new('RGB', (w, h))
    d = ImageDraw.Draw(im)
    for y in range(h):
        d.line([(0, y), (w, y)], fill=((hue * 37 + y // 8) % 256, (hue * 91) % 160 + y // 12, (hue * 53) % 200))
    d.ellipse((w * 0.6, h * 0.15, w * 0.85, h * 0.55), fill=(250, 230, 200))
    d.rectangle((0, h * 0.72, w, h), fill=(20, 10, 15))
    d.text((60, 60), label, fill=(255, 255, 255))
    b = io.BytesIO()
    im.save(b, 'WEBP', quality=80)
    return b.getvalue()


# ---------------------------------------------------------------- dữ liệu
login()
SEC = dict(db().execute('select slug, id from sections').fetchall())
CAT = dict(db().execute('select slug, id from categories').fetchall())
cats = list(CAT)

EN_TITLES = ["The Last Family Dinner", "My Husband's Secret Phone", "The CEO's Contract Wife", "Reborn: A Second Life", "Silent Witness", "The Substitute Bride",
             "Divorce at Thirty", "My Mother-in-Law Moved In", "The Warmest Home", "Twist of Fate", "Hidden Love", "Royal Love", "The Immortal's Return",
             "Sweet Revenge", "The Stranger at My Wedding", "Ten Years Later", "The Will", "Twin Sisters", "Midnight Train", "The Unsent Letter",
             "Behind Closed Doors", "A Mother's Choice", "The Promise", "Coffee for Two"]
STORIES = []
for i, t in enumerate(EN_TITLES):
    STORIES.append(dict(title=t, lang='en', section='untold-stories', cat=cats[i % len(cats)], paras=random.randint(6, 14),
                        tags=random.sample(['Revenge', 'Love Story', 'Family Drama', 'CEO', 'Rebirth', 'Betrayal', 'Mystery', 'Wedding'], k=random.randint(1, 3)),
                        excerpt=random.choice(TEXT['en']), cover=i < 8, slider=i in (0, 2, 4), featured=i == 0, rich=i == 1,
                        video='https://www.youtube.com/watch?v=dQw4w9WgXcQ' if i in (3, 9) else ''))
LOCAL = {
    'de': ('unerzahlte-geschichten', ["Der Brief im Schrank", "Zweite Chance am Bahnhof", "Die Großmutter weiß alles", "Straße der Erinnerungen", "Ein Jahr ohne Vater"], ['Familie', 'Liebe', 'Geheimnis']),
    'fr': ('histoires-incroyables', ["La lettre oubliée", "Le mariage arrangé", "Ma sœur, mon cœur", "L’héritage", "Œuvre d’une vie"], ['Famille', 'Amour', 'Secret']),
    'es': ('historias-increibles', ["La casa de la abuela", "Amor por contrato", "¿Quién es mi padre?", "El niño del tren", "Señales"], ['Familia', 'Amor', 'Secreto']),
    'ja': ('shinjirarenai-monogatari', ["忘れられた約束", "母の最後の手紙", "雨の駅で待つ人", "二度目の結婚式", "父の本当の名前"], ['家族', '恋愛', '秘密']),
    'zh-Hant': ('cang-zai-xin-li-de-gu-shi', ["母親的秘密", "重生之後", "那一夜的照片", "契約婚姻", "回家的路"], ['家庭', '愛情', '重生']),
}
for lang, (sec, titles, tg) in LOCAL.items():
    for i, t in enumerate(titles):
        STORIES.append(dict(title=t, lang=lang, section=sec, cat=random.choice(cats), paras=random.randint(5, 10), tags=random.sample(tg, k=2),
                            excerpt=TEXT[lang][i % len(TEXT[lang])], cover=i == 0, slider=False, featured=False, rich=False, video=''))

# ---- ca khó (edge cases)
EDGE = [
    dict(title='When My Billionaire Ex-Husband Came Back Ten Years Later Asking For Forgiveness, I Showed Him The Daughter He Never Knew He Had And The Company I Built Alone',
         note='Tiêu đề rất dài (170 ký tự)'),
    dict(title='She Said Yes 💍 Then Vanished 😱', note='Tiêu đề có emoji'),
    dict(title='No Excerpt No Category No Tags', excerpt='', cat='', tags=[], note='Thiếu mô tả, thể loại, tag'),
    dict(title='Twenty Tags Story', tags=[f'Tag {n}' for n in range(1, 21)], note='20 tag'),
    dict(title='Overflow Test', content='<p>' + 'Supercalifragilisticexpialidocious' * 6 + '</p><p>Link: https://www.example.com/' + 'very-long-path-segment-' * 8 + 'end</p><p>' + TEXT['en'][0] + '</p>',
         note='Từ rất dài + link dài không xuống dòng'),
    dict(title='The Longest Night', paras=120, rich=True, note='Bài rất dài (~120 đoạn)'),
    dict(title='One Line', content='<p>Just one sentence.</p>', note='Bài chỉ 1 câu'),
    dict(title='Vimeo Video Story', video='https://vimeo.com/76979871', note='Video không phải YouTube'),
    dict(title='YouTube Shorts Story', video='https://youtube.com/shorts/dQw4w9WgXcQ', note='Link YouTube Shorts'),
    dict(title='Draft: Unfinished Story', status='draft', note='Bài nháp (không được hiện)'),
    dict(title='Draft Two', status='draft', note='Bài nháp'),
    dict(title='HTML <b>in</b> & "quotes" title', note='Ký tự HTML trong tiêu đề'),
    dict(title='これはとても長い日本語のタイトルでスペースがないので折り返しが正しく動作するかどうかを確認するためのテストです', lang='ja', section='shinjirarenai-monogatari',
         note='Tiêu đề tiếng Nhật dài, không dấu cách'),
]
for e in EDGE:
    s = dict(lang='en', section='untold-stories', cat=random.choice(cats), paras=6, tags=['Mystery'], excerpt=TEXT['en'][2], cover=False,
             slider=False, featured=False, rich=False, video='', status='published')
    s.update(e)
    STORIES.append(s)

# ---------------------------------------------------------------- nạp
created, problems = [], []
t0 = time.time()
for i, s in enumerate(STORIES):
    cover_key = ''
    if s.get('cover'):
        st, _, t = http('POST', '/api/admin/upload', {'folder': 'covers'}, files={'file': ('c.webp', 'image/webp', cover_image(s['title'][:30], i))})
        cover_key = json.loads(t)['key'] if st == 200 else ''
    form = {
        'title': s['title'], 'slug': '', 'excerpt': s.get('excerpt', ''),
        'contentHtml': s.get('content') or body(s['lang'], s['paras'], s.get('rich')),
        'coverKey': cover_key, 'categoryId': str(CAT.get(s['cat'], '')) if s.get('cat') else '',
        'sectionId': str(SEC[s['section']]), 'tags': ', '.join(s.get('tags', [])),
        'videoUrl': s.get('video', ''), 'duration': '', 'seoTitle': '', 'seoDescription': '',
        'status': s.get('status', 'published'),
    }
    if s.get('slider'):
        form['inSlider'] = 'on'
    if s.get('featured'):
        form['isFeatured'] = 'on'
    st, h, t = http('POST', '/admin/stories/new', form)
    m = re.search(r'/admin/stories/(\d+)', h.get('Location') or '')
    if st in (302, 303) and m:
        created.append(int(m.group(1)))
    else:
        problems.append((s['title'], st, re.findall(r'role="alert"[^>]*>([^<]+)', t)[:2] or t[:150]))
    os.makedirs(os.path.dirname(STATE), exist_ok=True)
    json.dump({'stories': created}, open(STATE, 'w', encoding='utf-8'))

# Rải ngày đăng trong 60 ngày qua + lượt xem giống thật (cái này form không nhập được).
c = db()
now = int(time.time())
for n, sid in enumerate(created):
    views = random.choice([0, 3, 87, 999, 1500, 12_400, 98_000, 450_000, 1_250_000, 3_100_000])
    c.execute("update stories set views=?, published_at=CASE WHEN published_at IS NULL THEN NULL ELSE ? END where id=?",
              (views, now - random.randint(0, 60 * 86400), sid))
# Bật Hot Trends cho 10 tag (header chỉ hiện tối đa 8).
hot = [r[0] for r in c.execute("select id from tags where is_hot_trend=0 and name in ('Revenge','Love Story','Family Drama','CEO','Rebirth','Betrayal','Mystery','Wedding','家族','Familie')").fetchall()]
room = max(0, 8 - c.execute('select count(*) from tags where is_hot_trend=1').fetchone()[0])  # admin giới hạn 8 tag
hot = hot[:room]
for tid in hot:
    c.execute('update tags set is_hot_trend=1 where id=?', (tid,))
c.commit()
json.dump({'stories': created, 'hot_tags': hot}, open(STATE, 'w', encoding='utf-8'))

print(f'Đã nạp {len(created)}/{len(STORIES)} bài trong {time.time() - t0:.1f}s. Bật Hot Trends cho {len(hot)} tag.')
for p in problems:
    print('  LỖI khi đăng:', p)
rows = c.execute(f"select id, slug, title from stories where id in ({','.join(map(str, created)) or '0'}) order by id").fetchall()
odd = [(i, sl, ti) for i, sl, ti in rows if re.fullmatch(r'story(-\d+)?', sl) or '--' in sl or sl.startswith('-') or sl.endswith('-')]
for i, sl, ti in odd:
    print(f'  Slug bất thường: #{i} "{ti[:40]}" -> /story/{sl}')
tags = c.execute("select id, slug, name from tags where slug = '' or slug like '%--%'").fetchall()
for t in tags:
    print('  Tag slug bất thường:', t)
