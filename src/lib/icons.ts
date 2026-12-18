/** Icon nét (SVG inline, không tải thư viện). Dùng qua component <Icon name="..." />. */
const IC = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6',
  heart: 'M12 20s-7-4.4-9.3-8.8A5 5 0 0 1 12 6a5 5 0 0 1 9.3 5.2C19 15.6 12 20 12 20z',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  star: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.7l-5.4 2.9 1.1-6-4.5-4.2 6.1-.8z',
  landmark: 'M3 21h18M4 10h16M12 3l9 5H3zM6 10v8M10 10v8M14 10v8M18 10v8',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01"/>',
  flame: 'M12 21c3.9 0 7-2.9 7-6.8 0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-3 3-5 5.2-5 8 0 3.9 3.1 6.8 7 6.8z',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  refresh: 'M3 12a9 9 0 0 1 15.4-6.4L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.4 6.4L3 16M3 21v-5h5',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  left: 'M15 18l-6-6 6-6',
  right: 'M9 18l6-6-6-6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  play: '<path d="M8 5l12 7-12 7z" fill="currentColor" stroke="none"/>',
  fb: '<path d="M14 8h3V4h-3c-2.8 0-4 1.8-4 4v2H7v4h3v8h4v-8h3l1-4h-4V8.5c0-.3.2-.5.5-.5z" fill="currentColor" stroke="none"/>',
  yt: '<path d="M10 8.5v7l6-3.5z" fill="currentColor" stroke="none"/>',
  clap: '<rect x="3" y="9" width="18" height="12" rx="1.5"/><path d="M3 9l1.5-5 16 0L19 9M8.5 4L7 9M13.5 4L12 9M18.5 4L17 9"/>',
  ad: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15l2.5-6 2.5 6M7.8 13h3.4M14 9v6h1.5a3 3 0 0 0 0-6z"/>',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 5v16M8 7h7',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
} as const;

export type IconName = keyof typeof IC;

export function icon(name: string, size = 20) {
  const d: string = IC[name as IconName] ?? IC.grid;
  const inner = d.startsWith('<') ? d : `<path d="${d}"/>`;
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}

/** Icon mặc định theo slug danh mục (cột categories.icon trong DB có thể ghi đè). */
export const CATEGORY_ICON: Record<string, IconName> = {
  romance: 'heart',
  drama: 'film',
  fantasy: 'star',
  historical: 'landmark',
  comedy: 'smile',
  thriller: 'flame',
  family: 'home',
  rebirth: 'refresh',
};
const DB_ICON: Record<string, IconName> = { masks: 'film', sparkles: 'star', smile: 'smile', heart: 'heart', landmark: 'landmark', flame: 'flame', home: 'home', refresh: 'refresh' };

/** Icon chọn được cho danh mục trong admin (giá trị lưu vào categories.icon). */
export const CATEGORY_ICON_CHOICES: { name: IconName; label: string }[] = [
  { name: 'heart', label: 'Trái tim' }, { name: 'film', label: 'Phim' }, { name: 'star', label: 'Ngôi sao' },
  { name: 'landmark', label: 'Cung điện' }, { name: 'smile', label: 'Mặt cười' }, { name: 'flame', label: 'Ngọn lửa' },
  { name: 'home', label: 'Ngôi nhà' }, { name: 'refresh', label: 'Tái sinh' }, { name: 'book', label: 'Sách' }, { name: 'grid', label: 'Ô lưới' },
];

export function categoryIcon(slug: string, dbIcon?: string | null): IconName {
  if (dbIcon && dbIcon in IC) return dbIcon as IconName;
  return (dbIcon && DB_ICON[dbIcon]) || CATEGORY_ICON[slug] || 'grid';
}
