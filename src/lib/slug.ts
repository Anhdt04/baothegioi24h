/** Chữ Latin đặc biệt mà bỏ dấu (NFD) không tách ra được. */
const LATIN: Record<string, string> = { đ: 'd', ß: 'ss', œ: 'oe', æ: 'ae', ø: 'o', ł: 'l', þ: 'th', ð: 'd', ı: 'i' };
const MAX_LEN = 80;

/**
 * Tạo đường dẫn từ tiêu đề:
 *  "Người Vợ Của CEO" -> "nguoi-vo-cua-ceo", "Straße" -> "strasse", "Ma sœur" -> "ma-soeur"
 *  Chữ Nhật / Trung / Hàn... giữ nguyên: "忘れられた約束" -> "忘れられた約束" (trình duyệt hiện đúng chữ, Google đọc được).
 *  Dài quá 80 ký tự thì cắt ở ranh giới từ.
 */
export function slugify(input: string) {
  const slug = input
    .toLowerCase()
    .replace(/[đßœæøłþðı]/g, (c) => LATIN[c])
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // bỏ dấu tiếng Việt / châu Âu
    .normalize('NFC') // ghép lại chữ Nhật/Hàn bị tách khi NFD (が, 한...)
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length <= MAX_LEN) return slug;
  const cut = slug.slice(0, MAX_LEN);
  const dash = cut.lastIndexOf('-');
  return (dash > 40 ? cut.slice(0, dash) : cut).replace(/-+$/, '');
}
