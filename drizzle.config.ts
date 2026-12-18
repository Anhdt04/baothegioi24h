import { defineConfig } from 'drizzle-kit';

// Chỉ dùng để sinh file SQL migration từ schema.
// Áp dụng migration: `pnpm db:migrate:local` / `pnpm db:migrate:remote`.
// Khi chuyển VPS: đổi dialect/driver (SQLite file hoặc libSQL), schema giữ nguyên.
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/db/schema.ts',
  out: './migrations',
});
