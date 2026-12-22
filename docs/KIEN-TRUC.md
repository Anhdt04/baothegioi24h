# Kiến trúc và lựa chọn công nghệ

## 1. Ngôn ngữ: TypeScript

- **Một ngôn ngữ cho cả giao diện, server và admin.** Dự án nhỏ (1,2 triệu), một người làm, nên không tách stack.
- **Chạy được trên Cloudflare Workers.** Workers chạy JavaScript/TypeScript là chính. PHP (WordPress), Python hay .NET không chạy trên gói free này.
- **Có kiểu dữ liệu.** Schema DB (Drizzle) sinh ra kiểu cho mọi truy vấn, nên sửa cột là lỗi hiện ngay lúc build, không đợi lên production.

## 2. Framework: Astro (SSR)

| Tiêu chí | Astro | Next.js | WordPress |
|---|---|---|---|
| SEO / AdSense (HTML render sẵn) | ✅ | ✅ | ✅ |
| Lượng JS gửi xuống trình duyệt | gần 0 (chỉ "island" khi cần) | nặng hơn (React runtime) | tuỳ theme/plugin |
| Chạy trên Cloudflare free | ✅ adapter chính thức | được, nhưng bundle lớn, dễ chạm giới hạn | ❌ cần hosting PHP + MySQL |
| Chuyển sang VPS | đổi sang adapter `@astrojs/node` | được | được |
| Phù hợp web đọc nội dung | rất hợp | hợp | hợp |

Vì sao không chọn WordPress: chạy nhanh lúc đầu, nhưng cần hosting trả phí ngay (trái nguyên tắc "bắt đầu free"), theme StoryVerse phải tự làm lại, và plugin làm web nặng, ảnh hưởng tốc độ và AdSense.

**SSR** (render trên server mỗi request, có cache CDN): admin đăng truyện là hiện ngay, không phải build lại. Trang chính sách (About, Privacy...) được **prerender** thành HTML tĩnh.

## 3. Hạ tầng (Phương án A: Cloudflare free)

```
Người đọc ──> Cloudflare CDN (cache HTML 60–300s, ảnh 1 năm)
                    │
                    ▼
             Worker (Astro SSR) ──> D1 (SQLite): truyện, danh mục, quảng cáo, email
                    │
                    └────────────> R2: ảnh bìa + ảnh trong truyện (WebP)
```

Cách giữ trong giới hạn free (khoảng 100k request/ngày):
- Header `Cache-Control: s-maxage` cho trang chủ / trang truyện, để CDN trả trang và Worker không phải chạy lại.
- Ảnh cache `immutable`. Khi traffic lớn, gắn custom domain cho bucket R2 để ảnh không đi qua Worker.
- Đếm lượt xem bằng beacon từ trình duyệt (`/api/view`), vì trang truyện được cache ở CDN nên server không thấy hết lượt đọc.

## 4. Không khoá vào Cloudflare (để chuyển VPS dễ)

Toàn bộ chỗ gắn với Cloudflare nằm trong **3 file**:

| File | Trên Cloudflare | Trên VPS |
|---|---|---|
| `src/lib/server/db.ts` | `drizzle-orm/d1` | `drizzle-orm/better-sqlite3` (vẫn SQLite, schema giữ nguyên) |
| `src/lib/server/storage.ts` | binding R2 | R2 qua API S3, hoặc lưu đĩa |
| `astro.config.mjs` | `@astrojs/cloudflare` | `@astrojs/node` |

Trang `.astro` không viết SQL trực tiếp mà gọi hàm trong `src/lib/server/*.ts`.

## 5. Cấu trúc thư mục

```
baothegioi24h/
├── cloudflare.config.ts      # binding: DB (D1), MEDIA (R2), secret admin
├── astro.config.mjs
├── drizzle.config.ts
├── migrations/               # SQL migration (sinh bằng drizzle-kit), 0001 = dữ liệu mặc định
├── scripts/hash-password.mjs # tạo mật khẩu admin
├── docs/                     # yêu cầu khách + tài liệu này
├── public/                   # favicon, ảnh tĩnh
└── src/
    ├── db/schema.ts          # bảng: stories, categories, tags, story_tags, ad_slots, settings, subscribers
    ├── lib/
    │   ├── slug.ts           # tiếng Việt -> slug
    │   ├── icons.ts          # icon SVG inline
    │   ├── cover-art.ts      # ảnh bìa minh hoạ SVG khi truyện chưa có ảnh
    │   ├── format.ts         # số lượt xem, ngày, phút đọc, ?page=
    │   └── server/           # chỉ chạy phía server
    │       ├── db.ts         # kết nối DB  (điểm gắn Cloudflare)
    │       ├── storage.ts    # lưu ảnh     (điểm gắn Cloudflare)
    │       ├── auth.ts       # hash mật khẩu (PBKDF2) + cookie phiên ký HMAC
    │       ├── users.ts      # tài khoản admin: tạo, đăng nhập, khoá khi sai nhiều, đổi mật khẩu
    │       ├── stories.ts    # truy vấn truyện cho trang người đọc (có phân trang, lọc danh mục/tag/tìm kiếm)
    │       ├── ads.ts        # cấu hình vị trí quảng cáo
    │       ├── admin.ts      # đọc/ghi cho trang quản trị: truyện, danh mục, tag, quảng cáo
    │       └── settings.ts   # cài đặt chung (AdSense client, GA4, email, mạng xã hội)
    ├── scripts/webp.ts       # nén ảnh WebP trên trình duyệt + upload (chỉ dùng ở admin)
    ├── middleware.ts         # chặn /admin, /api/admin khi chưa đăng nhập
    ├── layouts/              # BaseLayout (SEO/OG), StaticPage, AdminLayout
    ├── components/
    │   ├── common/           # Icon, Pagination
    │   ├── layout/           # Header (Hot Trends, menu), Footer
    │   ├── home/             # HeroSlider, CategoryBar, SectionHeader, ShortDramaBlock, StayUpdated
    │   ├── story/            # StoryCard, Cover, RankList, StoryListing, CategoryChips
    │   └── ads/              # AdSlot (khi chạy dev hiện khung nét đứt để thấy vị trí)
    ├── pages/
    │   ├── index.astro               # trang chủ
    │   ├── story/[slug].astro        # đọc truyện (+ JSON-LD Article, quảng cáo giữa bài, truyện liên quan)
    │   ├── zhihu-stories | short-drama | trending | categories .astro   # danh sách có phân trang
    │   ├── category/[slug].astro · tag/[slug].astro
    │   ├── search.astro              # tìm kiếm (noindex) · 404.astro
    │   ├── about | contact | privacy-policy | terms .astro   # trang AdSense yêu cầu (prerender)
    │   ├── sitemap.xml.ts · robots.txt.ts
    │   ├── media/[...key].ts         # phục vụ ảnh từ R2
    │   ├── admin/                    # login, danh sách truyện, stories/[id] (new = thêm), categories, ads, settings, users, account
    │   └── api/                      # subscribe, view (đếm lượt xem), admin/logout, admin/upload
    └── styles/global.css     # màu brand đỏ–trắng
```

## 6. Quyết định trong admin

- **Trình soạn thảo:** TipTap, tải dưới dạng island **chỉ ở trang admin**, nên người đọc không phải tải JS này.
- **Nén ảnh WebP ngay trên trình duyệt** (canvas `toBlob('image/webp')`) trước khi upload. Workers không chạy được `sharp`, còn Cloudflare Images thì tính phí.
- **Ảnh không còn dùng:** đổi/xoá ảnh bìa thì ảnh cũ bị xoá khỏi R2. Ảnh chèn trong nội dung, và ảnh đã upload nhưng không bấm Lưu, vẫn nằm lại trong R2 (dung lượng nhỏ, dọn sau nếu cần).
- **Chống CSRF:** Astro bật sẵn `security.checkOrigin`, form POST từ trang khác bị chặn.
- **Nhiều tài khoản admin, cùng quyền** (bảng `users`, migration `0005`). Không có trang đăng ký công khai: tài khoản đầu tiên tạo ở trang login khi bảng trống, phải nhập mật khẩu khởi tạo (secret `ADMIN_PASSWORD_HASH`) để người lạ không chiếm được web vừa deploy; các tài khoản sau tạo ở `/admin/users`.
  - Mật khẩu: PBKDF2-SHA256 50.000 vòng (gói free Workers chỉ cho ~10ms CPU/request; số vòng lưu trong hash nên tăng được sau).
  - Phiên: cookie `userId.sessionVersion.hếtHạn.chữKý` (HMAC). Middleware đối chiếu `sessionVersion` với DB, nên đổi mật khẩu / xoá tài khoản là phiên cũ hết hiệu lực ngay.
  - Sai mật khẩu 5 lần thì khoá 15 phút; tên đăng nhập không tồn tại vẫn chạy hash giả để không lộ tên nào có thật.

## 6b. Mục theo ngôn ngữ (sections)

Khách yêu cầu menu đỏ là 7 mục theo ngôn ngữ (Untold Stories, Unerzählte Geschichten, Histoires Incroyables, Historias Increíbles, 信じられない物語, 藏在心裡的故事, Voices of Today).

- **Bảng `sections`** gồm slug, name, lang, sort_order. Mỗi truyện có `stories.section_id`; xoá mục thì truyện về `NULL`, không bị mất.
  - Migration `0002` tạo bảng và cột, `0003` nạp 7 mục.
  - **Khi deploy phải chạy `pnpm db:migrate:remote`.**
- **Trang mục:** `src/pages/[section].astro` (vd `/untold-stories`). Route tĩnh được ưu tiên. Slug trùng tên trang có sẵn (about, admin, trending…) bị chặn ở `RESERVED` trong `lib/server/admin.ts`.
- **Ngôn ngữ trang truyện:** đặt `<html lang>`, `og:locale` và JSON-LD `inLanguage` theo `lang` của mục. Chữ giao diện (Home, views, Related…) dịch trong `src/lib/i18n.ts`.
- **Trang chủ:** sidebar là Trending Now (đã bỏ khối Short Drama). Phía dưới mỗi mục có một khối 4 truyện; mục chưa có truyện thì ẩn.
- **Admin:**
  - Bắt buộc chọn "Mục (ngôn ngữ)" thì mới đăng được.
  - Quản lý mục ở trang "Mục, Danh mục & Tag".
  - Hộp "Xuất bản" giống WordPress: đường dẫn tĩnh, nút Đăng / Cập nhật / Lưu nháp / Chuyển về nháp, Ctrl+S để lưu. Lưu xong vẫn ở lại trang sửa.

## 7. Thứ tự làm (theo hợp đồng)

1. ✅ Khung project, schema, layout, trang chủ, đọc truyện, SEO cơ bản, đăng nhập admin
2. ✅ Giao diện đầy đủ theo mẫu (slider, Trending, responsive). Phần demo (dữ liệu mẫu, bản HTML gửi khách) đã gỡ khi chuyển sang làm sản phẩm.
3. ✅ Admin: CRUD truyện + TipTap + upload ảnh WebP, danh mục, nổi bật/slider/Hot Trends, quảng cáo, cài đặt
4. Nội dung trang chính sách, sitemap, OG, kiểm tra tốc độ (Lighthouse)
5. Deploy Cloudflare + tên miền
6. Đăng ký AdSense

## 8. Còn chờ khách chốt

1. Các mục giao diện muốn sửa so với theme mẫu.
2. ✅ Đã bỏ Zhihu / Short Drama (trang, khối trang chủ, cột `kind` qua migration `0004`). Bài nào có link video thì tự hiện nút ▶. Video **không** nên lưu trên R2 free (10 GB), nên dùng link YouTube.
3. Nội dung truyện thật để đăng.
4. ✅ Đa ngôn ngữ: đã làm theo mục (xem 6b). Tên danh mục và Hot Trends vẫn dùng chung cho mọi ngôn ngữ.
