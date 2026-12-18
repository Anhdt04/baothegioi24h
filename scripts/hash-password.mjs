// Tạo secret cho Worker: pnpm hash-password "mat-khau-khoi-tao"
// ADMIN_PASSWORD_HASH = "mật khẩu khởi tạo", chỉ dùng để tạo tài khoản admin đầu tiên ở /admin/login khi chưa có tài khoản nào.
// Mật khẩu đăng nhập hằng ngày là của từng tài khoản (bảng users), đổi trong admin.
import { createHash, randomBytes } from 'node:crypto';

const pw = process.argv[2];
if (!pw) {
  console.error('Usage: pnpm hash-password "<password>"');
  process.exit(1);
}
console.log(`ADMIN_PASSWORD_HASH=${createHash('sha256').update(pw).digest('hex')}`);
console.log(`SESSION_SECRET=${randomBytes(32).toString('hex')}`);
