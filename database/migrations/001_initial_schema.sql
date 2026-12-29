-- CivicFix initial relational schema (PostgreSQL 13+)
-- Apply once to a new database; future schema changes belong in new migration files.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE user_role AS ENUM ('citizen', 'administrator', 'staff');
CREATE TYPE complaint_status AS ENUM ('pending', 'assigned', 'in_progress', 'resolved', 'rejected');

CREATE TABLE departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'citizen',
  department_id UUID REFERENCES departments(id) ON DELETE RESTRICT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT staff_must_belong_to_department
    CHECK (role <> 'staff' OR department_id IS NOT NULL),
  CONSTRAINT users_id_department_unique UNIQUE (id, department_id)
);

CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE complaints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_number VARCHAR(32) NOT NULL UNIQUE,
  citizen_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  address TEXT NOT NULL,
  latitude NUMERIC(9, 6),
  longitude NUMERIC(9, 6),
  current_status complaint_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT complaint_coordinates_pair CHECK (
    (latitude IS NULL AND longitude IS NULL) OR
    (latitude IS NOT NULL AND longitude IS NOT NULL AND
      latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
  )
);

CREATE TABLE assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE RESTRICT,
  department_id UUID NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  staff_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  assigned_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  CONSTRAINT assignment_end_after_start CHECK (ended_at IS NULL OR ended_at >= assigned_at),
  CONSTRAINT assignment_staff_department_match
    FOREIGN KEY (staff_id, department_id)
    REFERENCES users (id, department_id) ON DELETE RESTRICT
);

CREATE TABLE complaint_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE RESTRICT,
  actor_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  previous_status complaint_status,
  new_status complaint_status,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT complaint_updates_id_complaint_unique UNIQUE (id, complaint_id),
  CONSTRAINT update_has_status_or_note CHECK (
    new_status IS NOT NULL OR LENGTH(BTRIM(note)) > 0
  )
);

CREATE TABLE attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE RESTRICT,
  update_id UUID,
  uploaded_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  original_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  storage_key TEXT NOT NULL UNIQUE,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT attachment_update_same_complaint
    FOREIGN KEY (update_id, complaint_id)
    REFERENCES complaint_updates (id, complaint_id) ON DELETE RESTRICT
);

CREATE INDEX complaints_citizen_created_idx ON complaints (citizen_id, created_at DESC);
CREATE INDEX complaints_status_created_idx ON complaints (current_status, created_at DESC);
CREATE INDEX complaints_category_idx ON complaints (category_id);
CREATE INDEX assignments_active_department_idx ON assignments (department_id, assigned_at DESC) WHERE ended_at IS NULL;
CREATE INDEX assignments_active_staff_idx ON assignments (staff_id, assigned_at DESC) WHERE ended_at IS NULL;
CREATE INDEX complaint_updates_timeline_idx ON complaint_updates (complaint_id, created_at ASC);
CREATE INDEX attachments_complaint_idx ON attachments (complaint_id, created_at ASC);

-- Seed category definitions only; user/department data should be managed through application workflows.
INSERT INTO categories (name, description) VALUES
  ('Roads and potholes', 'Damaged roads, potholes, and unsafe road surfaces'),
  ('Garbage and sanitation', 'Overflowing bins and public cleanliness issues'),
  ('Streetlights', 'Broken or non-functioning public lighting'),
  ('Water leakage', 'Leaking pipes and water supply issues'),
  ('Drainage', 'Blocked drains and drainage problems');
