declare namespace App {
  interface Locals {
    /** Tài khoản admin đang đăng nhập (chỉ có trên /admin/* và /api/admin/*, do middleware gắn). */
    user?: import('./lib/server/users').SessionUser;
  }
}
