-- 024_uil_partners_introductions.sql
-- UIL: industry partners and startup introductions tables

CREATE TABLE IF NOT EXISTS industry_partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  sector VARCHAR(100) NOT NULL,
  contact_phone VARCHAR(50),
  email VARCHAR(200),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_industry_partners_status ON industry_partners(status);

CREATE TABLE IF NOT EXISTS startup_introductions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_id UUID REFERENCES startups(id) ON DELETE CASCADE,
  partner_id UUID REFERENCES industry_partners(id) ON DELETE CASCADE,
  status VARCHAR(30) NOT NULL DEFAULT 'proposed'
    CHECK (status IN ('proposed', 'meeting_scheduled', 'deal_in_progress', 'partnership_formed')),
  notes TEXT,
  introduced_at DATE NOT NULL DEFAULT CURRENT_DATE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_startup_introductions_startup ON startup_introductions(startup_id);
CREATE INDEX IF NOT EXISTS idx_startup_introductions_partner ON startup_introductions(partner_id);

-- ── Seed industry partners ───────────────────────────────────────────────────
INSERT INTO industry_partners (name, sector, contact_phone, email, status) VALUES
  ('TechCorp Ethiopia',      'Technology',    '+251911111111', 'partnerships@techcorp.et',  'active'),
  ('AgriGreen PLC',          'Agriculture',   '+251922222222', 'info@agrigreen.et',          'active'),
  ('EthioHealth Systems',    'Healthcare',    '+251933333333', 'contact@ethiohealth.et',     'active'),
  ('GreenEnergy Co',         'Energy',        '+251944444444', 'hello@greenenergy.et',       'active'),
  ('BuildRight Construction','Construction',  '+251955555555', 'sales@buildright.et',        'inactive')
ON CONFLICT DO NOTHING;

-- ── Seed introductions (keyed to real incubating startups) ───────────────────
DO $$
DECLARE
  v_aquawatch_id UUID;
  v_smartagri_id UUID;
  v_hello_id     UUID;
  v_sena_id      UUID;

  v_techcorp_id    UUID;
  v_agrigreen_id   UUID;
  v_ethiohealth_id UUID;
  v_greenenergy_id UUID;

  v_uil_id UUID;
BEGIN
  SELECT id INTO v_uil_id FROM users WHERE role = 'UIL' LIMIT 1;

  SELECT id INTO v_aquawatch_id FROM startups WHERE name = 'AquaWatch ET'                AND pipeline_status = 'incubating' LIMIT 1;
  SELECT id INTO v_smartagri_id FROM startups WHERE name = 'Smart Agriculture IoT System' AND pipeline_status = 'incubating' LIMIT 1;
  SELECT id INTO v_hello_id     FROM startups WHERE name = 'Hello'                        AND pipeline_status = 'incubating' LIMIT 1;
  SELECT id INTO v_sena_id      FROM startups WHERE name = 'Sena''s Epic touches'         AND pipeline_status = 'incubating' LIMIT 1;

  SELECT id INTO v_techcorp_id    FROM industry_partners WHERE name = 'TechCorp Ethiopia'   LIMIT 1;
  SELECT id INTO v_agrigreen_id   FROM industry_partners WHERE name = 'AgriGreen PLC'       LIMIT 1;
  SELECT id INTO v_ethiohealth_id FROM industry_partners WHERE name = 'EthioHealth Systems' LIMIT 1;
  SELECT id INTO v_greenenergy_id FROM industry_partners WHERE name = 'GreenEnergy Co'      LIMIT 1;

  IF v_aquawatch_id IS NOT NULL AND v_ethiohealth_id IS NOT NULL THEN
    INSERT INTO startup_introductions (startup_id, partner_id, status, notes, introduced_at, created_by)
    VALUES (v_aquawatch_id, v_ethiohealth_id, 'deal_in_progress',
      'Pilot agreement signed. Testing phase begins Q3 2025.',
      '2025-04-10', v_uil_id)
    ON CONFLICT DO NOTHING;
  END IF;

  IF v_aquawatch_id IS NOT NULL AND v_agrigreen_id IS NOT NULL THEN
    INSERT INTO startup_introductions (startup_id, partner_id, status, notes, introduced_at, created_by)
    VALUES (v_aquawatch_id, v_agrigreen_id, 'meeting_scheduled',
      'Initial meeting set. Exploring distribution partnership for water IoT sensors.',
      '2025-04-18', v_uil_id)
    ON CONFLICT DO NOTHING;
  END IF;

  IF v_smartagri_id IS NOT NULL AND v_greenenergy_id IS NOT NULL THEN
    INSERT INTO startup_introductions (startup_id, partner_id, status, notes, introduced_at, created_by)
    VALUES (v_smartagri_id, v_greenenergy_id, 'partnership_formed',
      'Formal partnership agreement signed. Joint development underway.',
      '2025-03-28', v_uil_id)
    ON CONFLICT DO NOTHING;
  END IF;

  IF v_hello_id IS NOT NULL AND v_techcorp_id IS NOT NULL THEN
    INSERT INTO startup_introductions (startup_id, partner_id, status, notes, introduced_at, created_by)
    VALUES (v_hello_id, v_techcorp_id, 'proposed',
      'Introduction email sent. Awaiting response.',
      '2025-04-22', v_uil_id)
    ON CONFLICT DO NOTHING;
  END IF;

  IF v_sena_id IS NOT NULL AND v_ethiohealth_id IS NOT NULL THEN
    INSERT INTO startup_introductions (startup_id, partner_id, status, notes, introduced_at, created_by)
    VALUES (v_sena_id, v_ethiohealth_id, 'deal_in_progress',
      'Pilot agreement signed. Testing phase begins Q3 2025.',
      '2025-04-10', v_uil_id)
    ON CONFLICT DO NOTHING;
  END IF;
END $$;
