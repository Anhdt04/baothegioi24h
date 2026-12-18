-- Mục theo ngôn ngữ / nước (menu chính), theo yêu cầu khách 15/12/2026
INSERT OR IGNORE INTO sections (slug, name, lang, sort_order) VALUES
  ('untold-stories', 'Untold Stories (English)', 'en', 1),
  ('unerzahlte-geschichten', 'Unerzählte Geschichten (Deutsch / German)', 'de', 2),
  ('histoires-incroyables', 'Histoires Incroyables (Français / French)', 'fr', 3),
  ('historias-increibles', 'Historias Increíbles (Español / Spanish)', 'es', 4),
  ('shinjirarenai-monogatari', '信じられない物語 (日本語 / Japanese)', 'ja', 5),
  ('cang-zai-xin-li-de-gu-shi', '藏在心裡的故事 (Traditional Chinese)', 'zh-Hant', 6),
  ('voices-of-today', 'Voices of Today', 'en', 7);
