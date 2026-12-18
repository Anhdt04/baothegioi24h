/** Chữ giao diện trang đọc truyện theo ngôn ngữ của mục (lang của section). */
const T = {
  en: { home: 'Home', views: 'views', min: 'min read', size: 'Text size', share: 'Share:', prev: 'Previous story', next: 'Next story', related: 'You may also like', popular: 'Popular this week' },
  de: { home: 'Startseite', views: 'Aufrufe', min: 'Min. Lesezeit', size: 'Schriftgröße', share: 'Teilen:', prev: 'Vorherige Geschichte', next: 'Nächste Geschichte', related: 'Das könnte dir auch gefallen', popular: 'Beliebt diese Woche' },
  fr: { home: 'Accueil', views: 'vues', min: 'min de lecture', size: 'Taille du texte', share: 'Partager :', prev: 'Histoire précédente', next: 'Histoire suivante', related: 'Vous aimerez aussi', popular: 'Populaires cette semaine' },
  es: { home: 'Inicio', views: 'vistas', min: 'min de lectura', size: 'Tamaño del texto', share: 'Compartir:', prev: 'Historia anterior', next: 'Historia siguiente', related: 'También te puede gustar', popular: 'Populares esta semana' },
  ja: { home: 'ホーム', views: '回閲覧', min: '分で読めます', size: '文字サイズ', share: '共有：', prev: '前の物語', next: '次の物語', related: 'おすすめの物語', popular: '今週の人気' },
  'zh-Hant': { home: '首頁', views: '次瀏覽', min: '分鐘閱讀', size: '字體大小', share: '分享：', prev: '上一篇', next: '下一篇', related: '你可能也喜歡', popular: '本週熱門' },
} as const;

export type UiKey = keyof (typeof T)['en'];
export function ui(lang: string | null | undefined) {
  return T[(lang ?? 'en') as keyof typeof T] ?? T.en;
}
