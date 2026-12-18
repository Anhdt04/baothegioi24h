# Test hệ thống (chạy trên máy local)

Hai bộ test kiểm tra lại toàn bộ chức năng sau mỗi lần sửa code. **Chỉ chạy với server local**: test tạo rồi xoá dữ liệu thử ngay trong D1 local.

| Lệnh | Kiểm tra gì |
|---|---|
| `pnpm test:api` | ~113 bước phía server: đăng nhập, chống CSRF, mục / thể loại / tag, upload ảnh, đăng–sửa–xoá bài, trang đọc, tìm kiếm, 404, sitemap, lượt xem, đăng ký nhận tin, quảng cáo, cài đặt |
| `pnpm test:browser` | ~29 bước bằng Chrome thật: trình soạn thảo, nén ảnh WebP, nút Đăng / Ctrl+S, cảnh báo rời trang, video YouTube, cỡ chữ, ô tìm kiếm, menu điện thoại, lỗi JS |
| `pnpm test` | Chạy cả hai |
| `pnpm seed:test` | Nạp ~62 bài thử qua form admin (7 mục, nhiều ngôn ngữ, bài dài/ngắn, tiêu đề rất dài, Nhật/Trung, emoji, 20 tag, link dài, video, bài nháp) |
| `pnpm seed:test:clear` | Xoá đúng các bài thử đã nạp (lưu ở `tests/output/test-data.json`), không đụng bài thật |
| `pnpm test:crawl` | Dò mọi trang trong sitemap + phân trang: mã lỗi, link/ảnh hỏng, chữ lạ (undefined/NaN), thẻ SEO, bài nháp bị lộ |
| `pnpm test:visual` | Mở ~27 trang bằng Chrome ở cỡ máy tính + điện thoại: tràn ngang, ảnh hỏng, lỗi JS; ảnh chụp ở `tests/output/visual/` |

## Cần có
- Dev server đang chạy: `astro dev --background` (http://localhost:4321)
- Python 3 + Pillow (`pip install pillow`), Node 22+, Google Chrome
  (Chrome ở chỗ khác thì đặt biến `CHROME_PATH`)
- Mật khẩu admin local trong biến `ADMIN_TEST_PASSWORD` (không ghi mật khẩu vào code)

## Chạy
Nên chạy `pnpm seed:test` trước `test:crawl` / `test:visual` để có dữ liệu. `test:crawl` và `test:visual` không cần mật khẩu.

```sh
# Git Bash
ADMIN_TEST_PASSWORD="mat-khau-admin-local" pnpm test

# PowerShell
$env:ADMIN_TEST_PASSWORD = "mat-khau-admin-local"; pnpm test
```
Kết quả cuối có dòng `TONG: ... | FAIL 0` là đạt. Lệnh trả mã lỗi 1 nếu có bước hỏng.
Ảnh chụp màn hình của test trình duyệt nằm ở `tests/output/` (không commit).

## Dữ liệu
- Bài, mục, thể loại, tag, email thử đều tự xoá khi test chạy xong.
- Cài đặt và quảng cáo được trả về như trước khi chạy (kể cả khi test dừng giữa chừng).
- Ảnh chèn trong bài thử vẫn nằm lại trong R2 local (ảnh trong bài chưa tự xoá theo bài), vô hại.
- Nếu test bị dừng ngang, có thể còn bài thử (“Bài Kiểm Tra Hệ Thống”, “Truyện Thử Trình Duyệt”…): xoá trong /admin.
