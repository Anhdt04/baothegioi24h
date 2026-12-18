// @ts-check
import { defineConfig } from 'astro/config';

import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  site: 'https://baothegioi24h.com',
  // SSR mặc định: truyện đọc từ DB, admin đăng là hiện ngay, không cần build lại.
  // Trang tĩnh (about, privacy...) đặt `export const prerender = true`.
  output: 'server',
  // 'compile': không dùng Cloudflare Images (tính phí). Ảnh truyện đã nén WebP lúc upload.
  adapter: cloudflare({ imageService: 'compile' }),
  trailingSlash: 'never',

  vite: {
    plugins: [tailwindcss()]
  }
});
