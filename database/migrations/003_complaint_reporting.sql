-- Phase 2 complaint reporting schema. Apply after 002_complaint_reporting.sql.

-- Accounts are not part of this phase, so reports may be submitted by guests.
ALTER TABLE complaints ALTER COLUMN citizen_id DROP NOT NULL;
ALTER TABLE attachments ALTER COLUMN uploaded_by DROP NOT NULL;
ALTER TABLE complaints ALTER COLUMN current_status SET DEFAULT 'submitted';

INSERT INTO categories (name, description) VALUES
  ('Road damage', 'Damaged roads, potholes, and unsafe road surfaces'),
  ('Garbage', 'Overflowing bins and public cleanliness issues'),
  ('Water leakage', 'Leaking pipes and water supply issues'),
  ('Streetlights', 'Broken or non-functioning public lighting'),
  ('Drainage', 'Blocked drains and drainage problems'),
  ('Other', 'Other public infrastructure issues')
ON CONFLICT (name) DO NOTHING;
