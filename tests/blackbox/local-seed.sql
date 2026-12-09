-- A local host's hidden achievement, for UC-72; never loaded anywhere else.
INSERT OR REPLACE INTO hidden_achievements (id, category, position, name, earned_by, tier, counts, threshold, shape_path, ink_path)
VALUES (
  'local-test-secret', 'stories', 0, 'Test secret', 'Start 3 Stories', 'rare', '["storiesStarted"]', 3,
  'M50 8L60.6 35.4L89.9 37L67.1 55.6L74.7 84L50 68L25.3 84L32.9 55.6L10.1 37L39.4 35.4Z',
  'M50 4L62.3 33L93.7 35.8L70 56.5L77 87.2L50 71L23 87.2L30 56.5L6.3 35.8L37.7 33ZM50 8L60.6 35.4L89.9 37L67.1 55.6L74.7 84L50 68L25.3 84L32.9 55.6L10.1 37L39.4 35.4Z'
);
