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

/** Gộp xuống dòng / khoảng trắng thừa thành 1 dấu cách (tiêu đề dán từ Facebook hay có xuống dòng). */
export const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Mô tả cho thẻ meta: 1 dòng, tối đa `max` ký tự (Google cắt phần dài hơn). */
export function metaText(s: string, max = 160): string {
  const chars = Array.from(oneLine(s));
  return chars.length <= max ? chars.join('') : chars.slice(0, max - 1).join('').trimEnd() + '…';
}

/** Lấy chữ thuần từ HTML bài viết. */
export const htmlToText = (html: string) =>
  oneLine(html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
