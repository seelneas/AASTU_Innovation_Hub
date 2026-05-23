-- Advisor resource library: advisor uploads videos/docs for assigned startups
CREATE TABLE IF NOT EXISTS advisor_resources (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  advisor_id        UUID        NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
  startup_id        UUID        NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  title             VARCHAR(255) NOT NULL,
  description       TEXT,
  resource_type     VARCHAR(20) NOT NULL CHECK (resource_type IN ('video', 'document')),
  file_url          TEXT        NOT NULL,
  file_name         VARCHAR(255) NOT NULL,
  file_size_bytes   BIGINT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_advisor_resources_startup  ON advisor_resources (startup_id);
CREATE INDEX IF NOT EXISTS idx_advisor_resources_advisor  ON advisor_resources (advisor_id);

-- BD document review: innovator submits a document for advisor feedback
CREATE TABLE IF NOT EXISTS bd_document_reviews (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_id      UUID        NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  innovator_id    UUID        NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
  advisor_id      UUID        REFERENCES users(id)             ON DELETE SET NULL,
  title           VARCHAR(255) NOT NULL,
  description     TEXT,
  file_url        TEXT        NOT NULL,
  file_name       VARCHAR(255) NOT NULL,
  file_size_bytes BIGINT,
  status          VARCHAR(25) NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'in_review', 'reviewed', 'revision_requested')),
  submitted_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bd_reviews_startup   ON bd_document_reviews (startup_id);
CREATE INDEX IF NOT EXISTS idx_bd_reviews_advisor   ON bd_document_reviews (advisor_id);
CREATE INDEX IF NOT EXISTS idx_bd_reviews_innovator ON bd_document_reviews (innovator_id);

-- BD review comments: back-and-forth thread on each submission
CREATE TABLE IF NOT EXISTS bd_review_comments (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id   UUID        NOT NULL REFERENCES bd_document_reviews(id) ON DELETE CASCADE,
  author_id   UUID        NOT NULL REFERENCES users(id)               ON DELETE CASCADE,
  author_role VARCHAR(10) NOT NULL CHECK (author_role IN ('innovator', 'advisor')),
  comment     TEXT        NOT NULL,
  file_url    TEXT,
  file_name   VARCHAR(255),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bd_comments_review ON bd_review_comments (review_id);
