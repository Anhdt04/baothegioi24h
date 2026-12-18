-- Danh mục mặc định theo ảnh mẫu
INSERT OR IGNORE INTO categories (slug, name, icon, sort_order) VALUES
  ('romance', 'Romance', 'heart', 1),
  ('drama', 'Drama', 'masks', 2),
  ('fantasy', 'Fantasy', 'sparkles', 3),
  ('historical', 'Historical', 'landmark', 4),
  ('comedy', 'Comedy', 'smile', 5),
  ('thriller', 'Thriller', 'flame', 6),
  ('family', 'Family', 'home', 7),
  ('rebirth', 'Rebirth', 'refresh', 8);

INSERT OR IGNORE INTO ad_slots (key, label) VALUES
  ('header', 'Dưới header'),
  ('article_top', 'Đầu bài'),
  ('article_middle', 'Giữa bài'),
  ('article_bottom', 'Cuối bài'),
  ('sidebar', 'Sidebar');
