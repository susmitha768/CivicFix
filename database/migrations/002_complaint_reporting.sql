-- PostgreSQL requires a newly-added enum value to be committed before it is used.
-- Apply this migration separately, then apply 003_complaint_reporting.sql.
ALTER TYPE complaint_status ADD VALUE IF NOT EXISTS 'submitted';
