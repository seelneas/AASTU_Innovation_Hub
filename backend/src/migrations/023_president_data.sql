-- 023_president_data.sql
-- President dashboard: success stories, testimonials, quarterly snapshots, jobs tracking

-- Jobs created tracking on startups
ALTER TABLE startups ADD COLUMN IF NOT EXISTS jobs_created INTEGER NOT NULL DEFAULT 0;

-- Success stories (graduated startup highlights)
CREATE TABLE IF NOT EXISTS success_stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_name VARCHAR(200) NOT NULL,
  founder_name VARCHAR(200) NOT NULL,
  annual_revenue_etb NUMERIC(15,2) NOT NULL DEFAULT 0,
  description TEXT NOT NULL,
  image_url VARCHAR(500),
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Testimonials from innovators, mentors, and industry partners
CREATE TABLE IF NOT EXISTS president_testimonials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote TEXT NOT NULL,
  author_name VARCHAR(200) NOT NULL,
  author_role VARCHAR(200) NOT NULL,
  company VARCHAR(200) NOT NULL,
  avatar_url VARCHAR(500),
  type VARCHAR(20) NOT NULL CHECK (type IN ('innovator', 'mentor', 'industry')),
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Quarterly program performance snapshots (historical + current)
CREATE TABLE IF NOT EXISTS quarterly_program_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quarter VARCHAR(5) NOT NULL CHECK (quarter IN ('Q1', 'Q2', 'Q3', 'Q4')),
  year INTEGER NOT NULL CHECK (year >= 2020),
  startups_entered INTEGER NOT NULL DEFAULT 0,
  graduated INTEGER NOT NULL DEFAULT 0,
  profit_share_etb NUMERIC(15,2) NOT NULL DEFAULT 0,
  success_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(quarter, year)
);

CREATE INDEX IF NOT EXISTS idx_quarterly_snapshots_year ON quarterly_program_snapshots(year, quarter);

-- ── Seed quarterly performance snapshots ────────────────────────────────────
INSERT INTO quarterly_program_snapshots (quarter, year, startups_entered, graduated, profit_share_etb, success_rate) VALUES
  ('Q1', 2023,  8,  2, 15000, 65.00),
  ('Q2', 2023, 12,  3, 28000, 70.00),
  ('Q3', 2023, 10,  2, 22000, 68.00),
  ('Q4', 2023, 15,  5, 45000, 75.00),
  ('Q1', 2024, 14,  4, 38000, 72.00),
  ('Q2', 2024, 18,  6, 62000, 78.00),
  ('Q3', 2024, 16,  5, 55000, 80.00),
  ('Q4', 2024, 20,  8, 78000, 82.00),
  ('Q1', 2025, 22,  7, 85000, 85.00)
ON CONFLICT (quarter, year) DO NOTHING;

-- ── Seed success stories ─────────────────────────────────────────────────────
INSERT INTO success_stories (startup_name, founder_name, annual_revenue_etb, description, image_url, display_order) VALUES
  ('CraftHub',          'Meron Teshome',  1200000, 'Digital marketplace connecting Ethiopian artisans to global buyers. Started as a 4th year capstone project and reached 1,200+ registered artisans in 18 months.', '/success-2.jpg', 1),
  ('AgriTech Solutions','Abebe Tadesse',   850000, 'Smart irrigation systems deployed across 200+ farms in Oromia region, reducing water usage by 35% while increasing yields.',                                     '/success-1.jpg', 2),
  ('PowerGrid AI',      'Selam Alemu',    2100000, 'AI-powered grid optimization reducing energy losses by 15% for utility companies. Currently expanding to three East African countries.',                        '/success-3.jpg', 3)
ON CONFLICT DO NOTHING;

-- ── Seed testimonials ────────────────────────────────────────────────────────
INSERT INTO president_testimonials (quote, author_name, author_role, company, avatar_url, type, display_order) VALUES
  (
    'The mentorship I received transformed my thesis into a profitable agritech startup. The structured pipeline helped me focus on what matters most.',
    'Abebe Tadesse', 'Co-founder', 'AgriTech Solutions', '/success-1.jpg', 'innovator', 1
  ),
  (
    'Seeing innovators evolve from idea to revenue-generating business is incredibly rewarding. AASTU IIC has created a world-class ecosystem.',
    'Dr. Selam Kebede', 'Faculty Mentor', 'AASTU Computer Science', '/success-2.jpg', 'mentor', 2
  ),
  (
    'AASTU startups bring fresh innovation to the Ethiopian market. We have partnered with three graduates and look forward to many more.',
    'Kidus Mekonnen', 'Partnership Director', 'TechCorp Ethiopia', '/success-3.jpg', 'industry', 3
  )
ON CONFLICT DO NOTHING;

-- ── Seed historical graduated startups for meaningful impact metrics ─────────
DO $$
DECLARE
  v_seed_user_id UUID;
BEGIN
  -- Use the president user as the owner of historical stub records
  SELECT id INTO v_seed_user_id FROM users WHERE role = 'PRES' LIMIT 1;
  IF v_seed_user_id IS NULL THEN
    SELECT id INTO v_seed_user_id FROM users WHERE role = 'CRD' LIMIT 1;
  END IF;
  IF v_seed_user_id IS NULL THEN RETURN; END IF;

  INSERT INTO startups
    (user_id, name, founder_name, department, email,
     pipeline_stage, pipeline_status, jobs_created, profit_share_total, notes, created_at, updated_at)
  SELECT
    v_seed_user_id, s.sname, s.founder, s.dept, s.semail,
    7, 'graduated', s.jobs, s.profit_share, 'Historical graduate (seeded).', s.created_at, s.updated_at
  FROM (VALUES
    ('EthioMart',        'Hiwot Girma',       'Business Administration',     'ethiomart.hist@aastu.edu.et',       18, 45000,  '2023-03-15 00:00:00'::TIMESTAMP, '2023-09-20 00:00:00'::TIMESTAMP),
    ('MediConnect',      'Dawit Mekonnen',     'Biotechnology',               'mediconnect.hist@aastu.edu.et',     12, 110000, '2023-06-10 00:00:00'::TIMESTAMP, '2023-12-05 00:00:00'::TIMESTAMP),
    ('BuildSmart',       'Tigist Assefa',      'Architecture',                'buildsmart.hist@aastu.edu.et',       8, 32000,  '2023-08-22 00:00:00'::TIMESTAMP, '2024-02-14 00:00:00'::TIMESTAMP),
    ('LogiTrack',        'Bereket Alemayehu',  'Industrial Engineering',      'logitrack.hist@aastu.edu.et',       25, 88000,  '2023-11-01 00:00:00'::TIMESTAMP, '2024-05-10 00:00:00'::TIMESTAMP),
    ('SolarLink',        'Yonas Bekele',       'Electrical Engineering',      'solarlink.hist@aastu.edu.et',       15, 56000,  '2024-01-12 00:00:00'::TIMESTAMP, '2024-07-30 00:00:00'::TIMESTAMP),
    ('AgriFin',          'Meron Haile',        'Software Engineering',        'agrifin.hist@aastu.edu.et',         20, 75000,  '2024-04-05 00:00:00'::TIMESTAMP, '2024-10-18 00:00:00'::TIMESTAMP),
    ('EduPath',          'Abdi Lemma',         'Educational Technology',      'edupath.hist@aastu.edu.et',         10, 28000,  '2024-07-20 00:00:00'::TIMESTAMP, '2025-01-15 00:00:00'::TIMESTAMP),
    ('HealthBot',        'Lidya Tadesse',      'Biotechnology',               'healthbot.hist@aastu.edu.et',       14, 62000,  '2024-09-01 00:00:00'::TIMESTAMP, '2025-02-28 00:00:00'::TIMESTAMP),
    ('WasteZero',        'Fikadu Tesfaye',     'Civil Engineering',           'wastezero.hist@aastu.edu.et',       22, 48000,  '2024-11-10 00:00:00'::TIMESTAMP, '2025-03-20 00:00:00'::TIMESTAMP)
  ) AS s(sname, founder, dept, semail, jobs, profit_share, created_at, updated_at)
  WHERE NOT EXISTS (
    SELECT 1 FROM startups WHERE name = s.sname AND pipeline_status = 'graduated'
  );

  -- Give jobs_created values to the phase-3 seeded startups
  UPDATE startups SET jobs_created = 5 WHERE name = 'AgriSense'   AND jobs_created = 0;
  UPDATE startups SET jobs_created = 3 WHERE name = 'AquaWatch ET' AND jobs_created = 0;

END $$;

-- Seed profit_reports for some historical graduated startups (provides real profit-to-university data)
DO $$
DECLARE
  v_st_ethiomart   UUID;
  v_st_mediconnect UUID;
  v_st_logitrack   UUID;
  v_st_solarlink   UUID;
  v_st_agrifin     UUID;
BEGIN
  SELECT id INTO v_st_ethiomart   FROM startups WHERE name = 'EthioMart'   AND pipeline_status = 'graduated' LIMIT 1;
  SELECT id INTO v_st_mediconnect FROM startups WHERE name = 'MediConnect' AND pipeline_status = 'graduated' LIMIT 1;
  SELECT id INTO v_st_logitrack   FROM startups WHERE name = 'LogiTrack'   AND pipeline_status = 'graduated' LIMIT 1;
  SELECT id INTO v_st_solarlink   FROM startups WHERE name = 'SolarLink'   AND pipeline_status = 'graduated' LIMIT 1;
  SELECT id INTO v_st_agrifin     FROM startups WHERE name = 'AgriFin'     AND pipeline_status = 'graduated' LIMIT 1;

  -- EthioMart: 3 quarters of revenue
  IF v_st_ethiomart IS NOT NULL THEN
    INSERT INTO profit_reports (startup_id, quarter, year, revenue, profit, submitted_at)
    VALUES
      (v_st_ethiomart, 'Q3', 2023, 280000, 140000, '2023-10-05'),
      (v_st_ethiomart, 'Q4', 2023, 320000, 160000, '2024-01-08'),
      (v_st_ethiomart, 'Q1', 2024, 350000, 175000, '2024-04-10')
    ON CONFLICT (startup_id, quarter, year) DO NOTHING;
  END IF;

  -- MediConnect: 2 quarters
  IF v_st_mediconnect IS NOT NULL THEN
    INSERT INTO profit_reports (startup_id, quarter, year, revenue, profit, submitted_at)
    VALUES
      (v_st_mediconnect, 'Q1', 2024, 210000, 105000, '2024-04-12'),
      (v_st_mediconnect, 'Q2', 2024, 240000, 120000, '2024-07-09')
    ON CONFLICT (startup_id, quarter, year) DO NOTHING;
  END IF;

  -- LogiTrack: 1 quarter
  IF v_st_logitrack IS NOT NULL THEN
    INSERT INTO profit_reports (startup_id, quarter, year, revenue, profit, submitted_at)
    VALUES
      (v_st_logitrack, 'Q2', 2024, 180000, 90000, '2024-07-15')
    ON CONFLICT (startup_id, quarter, year) DO NOTHING;
  END IF;

  -- SolarLink: 2 quarters
  IF v_st_solarlink IS NOT NULL THEN
    INSERT INTO profit_reports (startup_id, quarter, year, revenue, profit, submitted_at)
    VALUES
      (v_st_solarlink, 'Q3', 2024, 160000, 80000, '2024-10-08'),
      (v_st_solarlink, 'Q4', 2024, 190000, 95000, '2025-01-10')
    ON CONFLICT (startup_id, quarter, year) DO NOTHING;
  END IF;

  -- AgriFin: 1 quarter
  IF v_st_agrifin IS NOT NULL THEN
    INSERT INTO profit_reports (startup_id, quarter, year, revenue, profit, submitted_at)
    VALUES
      (v_st_agrifin, 'Q1', 2025, 220000, 110000, '2025-04-07')
    ON CONFLICT (startup_id, quarter, year) DO NOTHING;
  END IF;

END $$;
