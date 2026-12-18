const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });

/** 2630000 -> "2.6M" */
export const formatViews = (n: number) => compact.format(n);

export const formatDate = (d: Date | null | undefined) => (d ? date.format(d) : '');

/** Số phút đọc ước tính (khoảng 200 từ/phút). */
export function readMinutes(html: string) {
  const words = html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export const SITE_NAME = 'BaoTheGioi24h';

/** ?page=3 -> 3 (mặc định 1, không âm). */
export function pageParam(url: URL) {
  return Math.max(1, Math.floor(Number(url.searchParams.get('page'))) || 1);
}
