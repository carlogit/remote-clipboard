-- Enforce 200-character maximum on clip content at the database level
-- Idempotent: safe to re-run; validates existing rows before adding the constraint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'clips_content_max_length'
      AND conrelid = 'public.clips'::regclass
  ) THEN
    -- Refuse to apply if existing data would violate the constraint
    IF EXISTS (
      SELECT 1 FROM public.clips
      WHERE length(content) > 200
      LIMIT 1
    ) THEN
      RAISE EXCEPTION 'Existing clips exceed 200 characters; shorten or delete them before applying this migration';
    END IF;

    ALTER TABLE public.clips
      ADD CONSTRAINT clips_content_max_length CHECK (length(content) <= 200);
  END IF;
END $$;
