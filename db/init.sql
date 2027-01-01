CREATE TABLE IF NOT EXISTS projects (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  language TEXT NOT NULL,
  url TEXT,
  display_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL,
  message VARCHAR(5000) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  emailed_at TIMESTAMPTZ
);

ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS emailed_at TIMESTAMPTZ;

ALTER TABLE projects ALTER COLUMN url DROP NOT NULL;

INSERT INTO projects (slug, title, summary, language, url, display_order) VALUES
  ('aptly', 'APTLY', 'An AI-powered mock interview coach.', 'Python', 'https://github.com/Navanee45/APTLY', 1),
  ('pacepilot', 'PacePilot', 'Smart deadline collision detection and task planning.', 'Task planning', NULL, 2),
  ('upi-safety-coach', 'UPI Safety Coach', 'An interactive fraud awareness prototype.', 'Prototype', NULL, 3),
  ('solar-backpack-charger', 'Solar Backpack Charger', 'A portable solar charging concept.', 'Concept', NULL, 4)
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  summary = EXCLUDED.summary,
  language = EXCLUDED.language,
  url = EXCLUDED.url,
  display_order = EXCLUDED.display_order;

INSERT INTO projects (slug, title, summary, language, url, display_order) VALUES
  ('workloadiq', 'WorkloadIQ', 'A workload management platform with project tracking, employee availability, risk detection, and AI recommendations.', 'TypeScript', 'https://github.com/Navanee45/AI_Product', 5),
  ('carbonx', 'CarbonX', 'A carbon credit verification platform that combines document, geospatial, and satellite evidence into an explainable consistency score.', 'Python', 'https://github.com/Navanee45/carbonx', 6),
  ('hospital-management', 'Hospital Management System', 'An Oracle Database application with a Node.js and Express API, a JavaScript interface, and an interactive query console.', 'JavaScript', 'https://github.com/Navanee45/plsql', 7)
ON CONFLICT (slug) DO NOTHING;

UPDATE projects SET display_order = 5 WHERE slug = 'workloadiq';
UPDATE projects SET display_order = 6 WHERE slug = 'carbonx';
UPDATE projects SET display_order = 7 WHERE slug = 'hospital-management';
