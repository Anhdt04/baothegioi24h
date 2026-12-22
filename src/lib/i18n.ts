/** Chữ giao diện trang đọc truyện theo ngôn ngữ của mục (lang của section). */
const T = {
  en: { home: 'Home', views: 'views', min: 'min read', size: 'Text size', share: 'Share:', prev: 'Previous story', next: 'Next story', related: 'You may also like', popular: 'Popular this week', sectionDesc: 'Short stories in English about family, love and second chances. Read online for free.' },
  de: { home: 'Startseite', views: 'Aufrufe', min: 'Min. Lesezeit', size: 'Schriftgröße', share: 'Teilen:', prev: 'Vorherige Geschichte', next: 'Nächste Geschichte', related: 'Das könnte dir auch gefallen', popular: 'Beliebt diese Woche', sectionDesc: 'Kurzgeschichten auf Deutsch über Familie, Liebe und zweite Chancen. Kostenlos online lesen.' },
  fr: { home: 'Accueil', views: 'vues', min: 'min de lecture', size: 'Taille du texte', share: 'Partager :', prev: 'Histoire précédente', next: 'Histoire suivante', related: 'Vous aimerez aussi', popular: 'Populaires cette semaine', sectionDesc: 'Histoires courtes en français sur la famille, l’amour et les secondes chances. À lire gratuitement en ligne.' },
  es: { home: 'Inicio', views: 'vistas', min: 'min de lectura', size: 'Tamaño del texto', share: 'Compartir:', prev: 'Historia anterior', next: 'Historia siguiente', related: 'También te puede gustar', popular: 'Populares esta semana', sectionDesc: 'Historias cortas en español sobre familia, amor y segundas oportunidades. Lee gratis en línea.' },
  ja: { home: 'ホーム', views: '回閲覧', min: '分で読めます', size: '文字サイズ', share: '共有：', prev: '前の物語', next: '次の物語', related: 'おすすめの物語', popular: '今週の人気', sectionDesc: '家族、愛、そして人生のやり直しを描く日本語の短編物語。オンラインで無料で読めます。' },
  'zh-Hant': { home: '首頁', views: '次瀏覽', min: '分鐘閱讀', size: '字體大小', share: '分享：', prev: '上一篇', next: '下一篇', related: '你可能也喜歡', popular: '本週熱門', sectionDesc: '關於家庭、愛情與重新開始的繁體中文短篇故事，免費線上閱讀。' },
} as const;

export type UiKey = keyof (typeof T)['en'];
export function ui(lang: string | null | undefined) {
  return T[(lang ?? 'en') as keyof typeof T] ?? T.en;
}
