# Yêu cầu dự án – Web truyện baothegioi24h.com

> Chép lại từ tài liệu yêu cầu ngày 15/12/2026. Ảnh mẫu StoryVerse và ảnh bìa truyện mẫu nằm trong file zip khách gửi.

## 1. Mục tiêu
- Web để người dùng vào đọc truyện; chủ web tự đăng thêm truyện qua trang quản trị.
- Kiếm tiền bằng quảng cáo (Google AdSense), nên web phải đủ điều kiện để Google duyệt.
- Khách muốn làm nhanh: làm bản demo trước với 1–3 truyện mẫu, sau đó hoàn thiện.

## 2. Giao diện người đọc
Theo ảnh mẫu "StoryVerse" (tông đỏ – trắng); chức năng tham khảo https://diembao24h.com/.
- Header: logo, menu (Home, Zhihu Stories, Short Drama, Categories, About), ô tìm kiếm, nút Login, chọn ngôn ngữ (EN), thanh "Hot Trends" với hashtag.
- Banner slider đầu trang, có tiêu đề và nút "Explore Now".
- Hàng danh mục có icon: Romance, Drama, Fantasy, Historical, Comedy, Thriller, More.
- Khối Zhihu Stories: thẻ truyện gồm ảnh bìa, tag thể loại, lượt xem, tên truyện, mô tả ngắn, link "View More".
- Khối Short Drama: thẻ có nút play và thời lượng (chưa chốt có cần đăng video hay không).
- Khối Trending Now: truyện xem nhiều.
- Ô "Stay Updated": đăng ký nhận tin bằng email.
- Trang chi tiết truyện: đọc nội dung, truyện liên quan.
- Trang danh mục / kết quả tìm kiếm có phân trang.
- Footer: About, Contact, Sitemap, mạng xã hội.
- Responsive, ưu tiên hiển thị tốt trên điện thoại.
- Chưa chốt: khách muốn "sửa lại mấy mục giao diện" so với theme mẫu nhưng chưa nói mục nào.

## 3. Trang quản trị
- Đăng nhập admin (1 tài khoản là đủ giai đoạn đầu).
- Thêm / sửa / xoá truyện: tên, ảnh bìa, thể loại, tag, mô tả ngắn, nội dung (trình soạn thảo có định dạng, chèn ảnh).
- Quản lý danh mục.
- Đánh dấu truyện nổi bật / đưa lên slider / Hot Trends.
- Upload ảnh tự nén (WebP) trước khi lưu.

## 4. Quảng cáo và SEO
- Chừa sẵn vị trí đặt quảng cáo AdSense (đầu/giữa/cuối bài, sidebar), bật/tắt được.
- Có các trang Google thường yêu cầu khi duyệt: About, Contact, Privacy Policy, Terms.
- sitemap.xml, robots.txt, title/meta description, Open Graph cho từng truyện, URL thân thiện (slug).
- Tốc độ tải nhanh (ảnh nén, lazy-load).
- Thời gian Google duyệt AdSense không đảm bảo (khách muốn 1 tuần nhưng phụ thuộc Google). Thu nhập phụ thuộc lưu lượng truy cập.

## 5. Kế hoạch deploy
**Nguyên tắc**
- Bắt đầu bằng gói free, nhưng chỉ dùng nền tảng free cho phép mục đích thương mại / chạy quảng cáo.
- Gói free không tự nâng cấp: vượt giới hạn thì bị tạm dừng hoặc giới hạn, phải nâng cấp tay. Cần theo dõi usage.
- Thiết kế để sau này chuyển sang VPS dễ dàng.

**Phương án A – Free: Cloudflare**

| Thành phần | Dịch vụ | Giới hạn free (cần kiểm tra lại khi triển khai) |
|---|---|---|
| Web + API | Cloudflare Pages / Workers | khoảng 100.000 request/ngày |
| Database | Cloudflare D1 (SQLite) | khoảng 5 GB lưu trữ, 5 triệu dòng đọc/ngày |
| Ảnh | Cloudflare R2 | 10 GB/tháng, 1 triệu ghi, 10 triệu đọc/tháng, băng thông ra miễn phí |
| DNS, SSL, CDN | Cloudflare Free | trỏ tên miền baothegioi24h.com |

**Phương án B – VPS:** VPS giá rẻ (khoảng 100–200k/tháng, cần báo giá thực tế), vẫn giữ Cloudflare (DNS + CDN) và R2 cho ảnh.

**Không dùng**
- Vercel Hobby: chỉ cho phép dùng cá nhân, phi thương mại; gắn AdSense không được phép.
- Supabase Free làm DB chính: project bị tạm dừng nếu ít hoạt động trong 1 tuần.

## 6. Tên miền và chi phí vận hành
- Tên miền baothegioi24h.com: khoảng 150–200k/năm, khách chi trả.
- Server: giai đoạn đầu free; lên gói trả phí / VPS thì khách chi trả.

## 7. Dữ liệu mẫu
- Khách gửi 1–3 truyện mẫu (ảnh bìa + nội dung) để dựng demo.
- Hiện có 1 ảnh bìa (file `Screenshot 2026-12-14 225936.png` trong zip); file text nội dung đang **trống**, cần khách gửi lại.

## 8. Chi phí và tiến độ
- Tổng: 1.200.000đ + tiền tên miền. Cọc 500.000đ; phần còn lại thanh toán khi bàn giao.
- Thứ tự: demo giao diện → admin → SEO/trang chính sách → deploy → đăng ký AdSense.

## 9. Việc cần chốt với khách
1. Các mục giao diện cụ thể muốn sửa so với theme mẫu.
2. Có cần đăng video cho mục Short Drama không.
3. Nội dung truyện mẫu.
4. Ngôn ngữ nội dung truyện và có cần đa ngôn ngữ không.
