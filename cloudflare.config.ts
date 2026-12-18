import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from '@astrojs/cloudflare/entrypoints/server' with { type: 'cf-worker' };

export default defineConfig({
	worker: {
		name: 'baothegioi24h',
		compatibilityDate: '2026-12-08',
		compatibilityFlags: ['global_fetch_strictly_public'],
		entrypoint,
		// Web đọc + trang quản trị (cùng 1 Worker; src/middleware.ts tách theo host).
		// Cần zone baothegioi24h.com nằm trong tài khoản Cloudflare (đổi nameserver ở nhà đăng ký sang Cloudflare).
		domains: ['baothegioi24h.com', 'admin.baothegioi24h.com'],
		env: {
			ASSETS: bindings.assets(),
			// D1 (SQLite): truyện, danh mục, cấu hình quảng cáo, email đăng ký
			// id: database thật trên Cloudflare (local dev dùng bản mô phỏng trong .cloudflare/state).
			DB: bindings.d1({ name: 'baothegioi24h-db', id: 'b4f727be-db52-45e1-bb80-7ddcf30d62ba' }),
			// R2: ảnh bìa + ảnh trong nội dung truyện (đã nén WebP)
			MEDIA: bindings.r2({ name: 'baothegioi24h-images' }),
			// KV cho Astro sessions (adapter tự cần binding này; đã tạo ở lần deploy đầu)
			SESSION: bindings.kv({ id: '20dd9e5f803740db81e8268810d7f8bc' }),
			// Secret: đặt khi deploy; local đặt trong file .dev.vars (không commit)
			ADMIN_PASSWORD_HASH: bindings.secret(),
			SESSION_SECRET: bindings.secret(),
		},
		observability: {
			enabled: true,
		},
	},
});
