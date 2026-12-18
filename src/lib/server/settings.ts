import { getDb } from './db';
import { settings } from '../../db/schema';

/** Cấu hình chung (bảng settings, sửa ở /admin/settings). */
export const SETTING_FIELDS = [
  { key: 'adsense_client', label: 'Google AdSense client ID', placeholder: 'ca-pub-0000000000000000', hint: 'Điền khi AdSense đã duyệt. Có giá trị thì script AdSense được chèn vào mọi trang.' },
  { key: 'contact_email', label: 'Email liên hệ', placeholder: 'contact@baothegioi24h.com', hint: 'Hiện ở trang Contact và About.' },
  { key: 'facebook_url', label: 'Facebook', placeholder: 'https://facebook.com/...', hint: '' },
  { key: 'youtube_url', label: 'YouTube', placeholder: 'https://youtube.com/@...', hint: '' },
  { key: 'tiktok_url', label: 'TikTok', placeholder: 'https://tiktok.com/@...', hint: '' },
] as const;

export type SettingKey = (typeof SETTING_FIELDS)[number]['key'];
export type Settings = Record<SettingKey, string>;

const DEFAULTS: Settings = {
  adsense_client: '',
  contact_email: 'contact@baothegioi24h.com',
  facebook_url: '',
  youtube_url: '',
  tiktok_url: '',
};

/** Không lỗi khi không có DB (lúc build trang prerender): trả về mặc định. */
export async function getSettings(): Promise<Settings> {
  try {
    const rows = await getDb().select().from(settings);
    const out = { ...DEFAULTS };
    for (const r of rows) if (r.key in out && r.value) out[r.key as SettingKey] = r.value;
    return out;
  } catch {
    return { ...DEFAULTS };
  }
}

export async function saveSettings(values: Partial<Settings>) {
  const db = getDb();
  for (const f of SETTING_FIELDS) {
    const value = (values[f.key] ?? '').trim();
    await db.insert(settings).values({ key: f.key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
  }
}
