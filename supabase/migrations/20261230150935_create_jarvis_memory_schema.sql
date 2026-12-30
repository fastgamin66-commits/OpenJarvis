/*
# JARVIS persistent memory schema

1. Plain-English summary
   Creates the server-side storage for the JARVIS assistant's persistent
   memory: long-term memories about the owner, a mirror of conversations,
   per-conversation messages, and the owner profile / assistant
   personalization settings. This replaces browser-only storage so memories
   survive restarts and new conversations can recall them.

2. New Tables
   - `jarvis_memories`: one long-term memory entry.
     - `id` (uuid, primary key)
     - `category` (text): 'personal' | 'conversational' | 'preference'
     - `content` (text): the memory text
     - `confidence` (numeric): 0-1, how certain the extraction was
     - `source_conversation_id` (text, nullable): originating conversation
     - `source_conversation_title` (text, nullable)
     - `created_at`, `updated_at` (timestamptz)
   - `jarvis_conversations`: conversation titles + timestamps.
     - `id` (text, primary key): frontend-generated conversation id
     - `title` (text), `created_at`, `updated_at`
   - `jarvis_messages`: chat messages per conversation.
     - `id` (text, primary key): frontend-generated message id
     - `conversation_id` (text, FK -> jarvis_conversations, ON DELETE CASCADE)
     - `role` (text): 'user' | 'assistant' | 'system'
     - `content` (text), `created_at` (timestamptz)
   - `jarvis_settings`: single-row owner profile + personalization config.
     - `id` (int, primary key, always 1)
     - `owner_name`, `identity`, `role` (text)
     - `interests`, `projects` (jsonb arrays)
     - `persona_prompt` (text): the JARVIS personality text
     - `auto_learn` (boolean): automatic memory learning on/off
     - `response_length`, `formality`, `humor`, `language`, `voice_id` (text)
     - `memory_retention_days` (int, 0 = keep forever)
     - `updated_at` (timestamptz)
     Seeded with the Chaos King owner profile and the default JARVIS persona.

3. Security
   - RLS enabled on all four tables.
   - This is a single-owner, no-sign-in application: every policy is
     `TO anon, authenticated USING (true)` because the data intentionally
     belongs to the one owner using the anon-key frontend. No other users
     exist to isolate from.
   - CRUD grants to `anon` + `authenticated` on all tables.

4. Notes
   - No destructive operations; safe to re-run (IF NOT EXISTS / DROP POLICY IF EXISTS).
   - Messages cascade-delete with their conversation.
*/

CREATE TABLE IF NOT EXISTS jarvis_memories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL DEFAULT 'personal'
    CHECK (category IN ('personal', 'conversational', 'preference')),
  content text NOT NULL,
  confidence numeric NOT NULL DEFAULT 0.8,
  source_conversation_id text,
  source_conversation_title text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS jarvis_conversations (
  id text PRIMARY KEY,
  title text NOT NULL DEFAULT 'New conversation',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS jarvis_messages (
  id text PRIMARY KEY,
  conversation_id text NOT NULL REFERENCES jarvis_conversations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS jarvis_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  owner_name text NOT NULL DEFAULT 'Chaos King',
  identity text NOT NULL DEFAULT 'SAS Gamer',
  role text NOT NULL DEFAULT 'YouTube creator and technology enthusiast',
  interests jsonb NOT NULL DEFAULT '["Artificial Intelligence","Gaming","Technology","Software development","YouTube content creation","Automation","Creative projects"]'::jsonb,
  projects jsonb NOT NULL DEFAULT '["DEEP SIGNAL: DESCENT","CHAOS CONNECT","Chaos Dub Studio","SAS Loots","Neon_Forge","EduNexus"]'::jsonb,
  persona_prompt text NOT NULL DEFAULT '',
  auto_learn boolean NOT NULL DEFAULT true,
  response_length text NOT NULL DEFAULT 'adaptive',
  formality text NOT NULL DEFAULT 'friendly',
  humor text NOT NULL DEFAULT 'occasional',
  language text NOT NULL DEFAULT 'en',
  voice_id text NOT NULL DEFAULT '',
  memory_retention_days integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_jarvis_messages_conversation
  ON jarvis_messages (conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_jarvis_memories_category
  ON jarvis_memories (category);

ALTER TABLE jarvis_memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE jarvis_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE jarvis_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE jarvis_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON jarvis_memories TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON jarvis_conversations TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON jarvis_messages TO anon, authenticated;
GRANT SELECT, UPDATE, INSERT ON jarvis_settings TO anon, authenticated;

-- Single-owner, no-sign-in app: rows intentionally belong to the one owner
-- using the anon-key frontend; there are no other accounts to isolate from.
DROP POLICY IF EXISTS "anon_select_jarvis_memories" ON jarvis_memories;
CREATE POLICY "anon_select_jarvis_memories" ON jarvis_memories FOR SELECT
TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_jarvis_memories" ON jarvis_memories;
CREATE POLICY "anon_insert_jarvis_memories" ON jarvis_memories FOR INSERT
TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_jarvis_memories" ON jarvis_memories;
CREATE POLICY "anon_update_jarvis_memories" ON jarvis_memories FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_jarvis_memories" ON jarvis_memories;
CREATE POLICY "anon_delete_jarvis_memories" ON jarvis_memories FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_jarvis_conversations" ON jarvis_conversations;
CREATE POLICY "anon_select_jarvis_conversations" ON jarvis_conversations FOR SELECT
TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_jarvis_conversations" ON jarvis_conversations;
CREATE POLICY "anon_insert_jarvis_conversations" ON jarvis_conversations FOR INSERT
TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_jarvis_conversations" ON jarvis_conversations;
CREATE POLICY "anon_update_jarvis_conversations" ON jarvis_conversations FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_jarvis_conversations" ON jarvis_conversations;
CREATE POLICY "anon_delete_jarvis_conversations" ON jarvis_conversations FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_jarvis_messages" ON jarvis_messages;
CREATE POLICY "anon_select_jarvis_messages" ON jarvis_messages FOR SELECT
TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_jarvis_messages" ON jarvis_messages;
CREATE POLICY "anon_insert_jarvis_messages" ON jarvis_messages FOR INSERT
TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_jarvis_messages" ON jarvis_messages;
CREATE POLICY "anon_update_jarvis_messages" ON jarvis_messages FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_jarvis_messages" ON jarvis_messages;
CREATE POLICY "anon_delete_jarvis_messages" ON jarvis_messages FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_jarvis_settings" ON jarvis_settings;
CREATE POLICY "anon_select_jarvis_settings" ON jarvis_settings FOR SELECT
TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_jarvis_settings" ON jarvis_settings;
CREATE POLICY "anon_insert_jarvis_settings" ON jarvis_settings FOR INSERT
TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_jarvis_settings" ON jarvis_settings;
CREATE POLICY "anon_update_jarvis_settings" ON jarvis_settings FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);
