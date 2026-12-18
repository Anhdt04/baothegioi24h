import { defineMiddleware } from 'astro:middleware';
import { SESSION_COOKIE } from './lib/server/auth';
import { getSessionUser } from './lib/server/users';

/**
 * Production: web đọc ở baothegioi24h.com, trang quản trị ở admin.baothegioi24h.com (cùng 1 Worker).
 * - admin.*: "/" → /admin; trang công khai (/story/...) → chuyển về domain chính; gắn X-Robots-Tag noindex.
 * - domain chính: /admin/* → chuyển sang admin.*; /api/admin/* → 404.
 * Host khác (localhost, *.workers.dev) không bị ràng buộc gì, để dev/test như cũ.
 */
const SITE_HOST = new URL(import.meta.env.SITE).hostname; // baothegioi24h.com (astro.config.mjs → site)
const ADMIN_HOST = `admin.${SITE_HOST}`;

const redirectTo = (url: string, status = 302) => new Response(null, { status, headers: { Location: url } });

/** Chặn /admin/* và /api/admin/* nếu chưa đăng nhập (trừ trang login). Đã đăng nhập thì gắn tài khoản vào locals.user. */
export const onRequest = defineMiddleware(async (ctx, next) => {
  const { pathname, search, hostname } = ctx.url;
  const isAdmin = pathname.startsWith('/admin') || pathname.startsWith('/api/admin');

  if (hostname === ADMIN_HOST) {
    if (pathname === '/') return redirectTo('/admin');
    // /media/* để ảnh trong trình soạn thảo hiển thị được; còn lại là trang công khai → về domain chính
    if (!isAdmin && !pathname.startsWith('/media/')) return redirectTo(`https://${SITE_HOST}${pathname}${search}`, 301);
  } else if (hostname === SITE_HOST && isAdmin) {
    if (pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
    return redirectTo(`https://${ADMIN_HOST}${pathname}${search}`);
  }

  if (isAdmin && pathname !== '/admin/login') {
    const user = await getSessionUser(ctx.cookies.get(SESSION_COOKIE)?.value);
    if (!user) {
      return pathname.startsWith('/api/')
        ? new Response('Unauthorized', { status: 401 })
        : ctx.redirect('/admin/login');
    }
    ctx.locals.user = user;
  }

  const res = await next();
  if (hostname === ADMIN_HOST) {
    try { res.headers.set('X-Robots-Tag', 'noindex, nofollow'); } catch { /* header bất biến: bỏ qua */ }
  }
  return res;
});
