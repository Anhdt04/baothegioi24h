# baothegioi24h.com – Web đọc truyện

Web đọc truyện (giao diện đỏ–trắng theo mẫu "StoryVerse"), có trang quản trị để đăng truyện, sẵn sàng cho Google AdSense.
Yêu cầu gốc: [docs/YEU-CAU.md](docs/YEU-CAU.md) · Kiến trúc và lý do chọn công nghệ: [docs/KIEN-TRUC.md](docs/KIEN-TRUC.md)

## Công nghệ

| Phần | Công nghệ |
|---|---|
| Ngôn ngữ | TypeScript |
| Framework | Astro 7 (SSR) + Tailwind CSS 4 |
| Hosting | Cloudflare Workers (adapter `@astrojs/cloudflare`, cấu hình `cloudflare.config.ts`) |
| Database | Cloudflare D1 (SQLite) qua Drizzle ORM |
| Ảnh | Cloudflare R2 (binding `MEDIA`), phục vụ qua `/media/*` |

## Chạy local

```sh
pnpm install
cp .dev.vars.example .dev.vars
pnpm hash-password "mat-khau-khoi-tao"   # dán 2 dòng in ra vào .dev.vars
pnpm db:migrate:local                 # tạo bảng + danh mục + 7 mục ngôn ngữ trong D1 local
pnpm dev                              # http://localhost:4321  ·  admin: /admin
```

Lần đầu vào `/admin`: web chưa có tài khoản nên hiện form **tạo tài khoản quản trị đầu tiên**. Nhập mật khẩu khởi tạo (mật khẩu vừa đưa cho `hash-password`), rồi đặt tên đăng nhập + mật khẩu riêng. Tài khoản khác tạo trong admin → **Tài khoản**; đổi mật khẩu ở **👤 tên mình** trên menu.

## Lệnh

| Lệnh | Việc |
|---|---|
| `pnpm dev` | Dev server |
| `pnpm build` | Build production |
| `pnpm check` | Kiểm tra kiểu (TypeScript + .astro) |
| `pnpm db:generate` | Sửa `src/db/schema.ts` xong thì sinh file migration SQL mới |
| `pnpm db:migrate:local` / `:remote` | Áp migration lên D1 local / Cloudflare |
| `pnpm generate-types` | Sinh lại kiểu cho `env` sau khi sửa `cloudflare.config.ts` |

## Deploy lần đầu (Cloudflare)

1. `npx cf d1 create` (tên `baothegioi24h-db`), lấy ID và thay ID tạm trong `cloudflare.config.ts` và trong script `db:migrate:*` ở `package.json`.
2. `pnpm db:migrate:remote`
3. `pnpm hash-password "mat-khau-khoi-tao"`, đặt 2 giá trị in ra làm secret `ADMIN_PASSWORD_HASH` và `SESSION_SECRET` cho Worker.
4. `pnpm build`, rồi deploy bằng `npx cf` (tìm lệnh: `npx cf cli search "deploy worker"`).
5. Gắn custom domain `baothegioi24h.com` cho Worker.
6. Vào `/admin` ngay sau khi deploy, tạo tài khoản quản trị đầu tiên bằng mật khẩu khởi tạo.

## Tài khoản admin

- Không có trang đăng ký công khai. Tài khoản đầu tiên tạo ở trang login (cần mật khẩu khởi tạo = secret `ADMIN_PASSWORD_HASH`), các tài khoản sau tạo trong admin → **Tài khoản**. Mọi tài khoản có quyền như nhau.
- Sai mật khẩu 5 lần thì tài khoản khoá 15 phút. Đổi / đặt lại mật khẩu thì tài khoản đó bị đăng xuất khỏi mọi thiết bị khác.
- Quên mật khẩu: nhờ người khác đặt lại trong **Tài khoản**. Nếu không còn ai đăng nhập được: xoá hết tài khoản bằng `npx cf d1 query <ID-database> --sql "DELETE FROM users"`, rồi vào `/admin/login` tạo lại bằng mật khẩu khởi tạo (truyện không bị ảnh hưởng).
- Đổi `SESSION_SECRET` thì mọi người bị đăng xuất.
