/*
# Add full-text search index for JARVIS memories

1. Plain-English summary
   Adds a generated search column to `jarvis_memories` so the memory engine
   can find relevant memories by keyword from the app, and unblocks the
   `.textSearch()` call used during memory retrieval.

2. Modified Tables
   - `jarvis_memories`: adds `content_tsv` (tsvector, auto-generated from
     `content` in English), with a GIN index for fast matching.

3. Security
   - No policy changes; the column is read-only (generated) and inherits the
     existing table policies. SELECT grant for anon/authenticated refreshed.

4. Notes
   - Idempotent via DO block guard; no destructive operations.
*/

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'jarvis_memories' AND column_name = 'content_tsv'
  ) THEN
    ALTER TABLE jarvis_memories
      ADD COLUMN content_tsv tsvector
      GENERATED ALWAYS AS (to_tsvector('english', content)) STORED;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_jarvis_memories_tsv
  ON jarvis_memories USING GIN (content_tsv);

GRANT SELECT ON jarvis_memories TO anon, authenticated;
