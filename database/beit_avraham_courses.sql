-- ============================================================================
-- Beit Avraham — Sprint 21 (N88): Cursos e Inscripciones con Aprobación
-- Migración idempotente. Ejecutar en Supabase SQL Editor.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS fsca;

-- 1. Tabla de inscripciones de alumnos a cursos (muchos a muchos)
CREATE TABLE IF NOT EXISTS fsca.course_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_name TEXT NOT NULL DEFAULT 'beit-avraham',
  user_id UUID NOT NULL,
  user_name TEXT NOT NULL DEFAULT '',
  user_email TEXT NOT NULL DEFAULT '',
  course_slug TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendiente'
    CHECK (status IN ('pendiente', 'activo', 'rechazado')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  note TEXT,
  UNIQUE (project_name, user_id, course_slug)
);

CREATE INDEX IF NOT EXISTS idx_course_enrollments_project_status
  ON fsca.course_enrollments (project_name, status);

CREATE INDEX IF NOT EXISTS idx_course_enrollments_user
  ON fsca.course_enrollments (project_name, user_id);

-- 2. Seguridad RLS: solo el servidor (service_role) opera esta tabla
ALTER TABLE fsca.course_enrollments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE fsca.course_enrollments FROM anon, authenticated;
GRANT ALL ON TABLE fsca.course_enrollments TO service_role;

-- 3. Vista privada en public para PostgREST cuando solo expone schema public
CREATE OR REPLACE VIEW public.private_course_enrollments
WITH (security_invoker = false) AS
SELECT
  id,
  project_name,
  user_id,
  user_name,
  user_email,
  course_slug,
  status,
  requested_at,
  reviewed_by,
  reviewed_at,
  note
FROM fsca.course_enrollments;

REVOKE ALL ON TABLE public.private_course_enrollments FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.private_course_enrollments TO service_role;
