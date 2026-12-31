-- 151_documents_archive.sql
--
-- Documents archive (Iain, 2026-12-31): "a need to archive and have an
-- archived folder to keep things tidy". An archived document leaves the
-- everyday lists and sits in the Archived folder on Info > Documents and
-- Committee > Documents. Residents can still open it, find it by searching,
-- and follow links to it. That is different from active = false (Hidden),
-- which takes it away from residents altogether.
--
-- NULL = not archived. A date, not a yes/no, so we know when it was put away.
--
-- Additive. Safe to run before the code deploys, and safe to run again. No
-- new table, so no new grants; the existing read rule on documents covers it.

ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
COMMENT ON COLUMN public.documents.archived_at IS 'When an admin moved this document to the Archived folder. NULL = not archived. Archived documents are still readable by residents; hiding is active = false.';
