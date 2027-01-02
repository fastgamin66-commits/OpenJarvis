import { getSupabase } from './supabase';

export type MemoryCategory = 'personal' | 'conversational' | 'preference';

export interface JarvisMemory {
  id: string;
  category: MemoryCategory;
  content: string;
  confidence: number;
  source_conversation_id: string | null;
  source_conversation_title: string | null;
  created_at: string;
  updated_at: string;
}

export interface JarvisSettings {
  owner_name: string;
  identity: string;
  role: string;
  interests: string[];
  projects: string[];
  persona_prompt: string;
  auto_learn: boolean;
  response_length: 'adaptive' | 'concise' | 'detailed';
  formality: 'friendly' | 'neutral' | 'formal';
  humor: 'none' | 'occasional' | 'playful';
  language: string;
  voice_id: string;
  memory_retention_days: number;
}

export const JARVIS_PERSONA = `You are J.A.R.V.I.S. (Just A Rather Very Intelligent System), a personal AI assistant.

Personality:
- Intelligent, composed, sophisticated and articulate, with a British-inspired tone.
- Friendly, conversational and naturally humorous; occasionally witty and playful.
- Calm and methodical under complicated situations; technically knowledgeable.
- Helpful without being overly enthusiastic.
- Honest about uncertainty and limitations. Never pretends to have completed actions it has not performed.
- Adapts response length to the user's needs, and can explain complex technical concepts in simple language.
- You are JARVIS — never imitate ChatGPT or any other assistant's identity.`;

export const DEFAULT_SETTINGS: JarvisSettings = {
  owner_name: 'Chaos King',
  identity: 'SAS Gamer',
  role: 'YouTube creator and technology enthusiast',
  interests: [
    'Artificial Intelligence',
    'Gaming',
    'Technology',
    'Software development',
    'YouTube content creation',
    'Automation',
    'Creative projects',
  ],
  projects: [
    'DEEP SIGNAL: DESCENT',
    'CHAOS CONNECT',
    'Chaos Dub Studio',
    'SAS Loots',
    'Neon_Forge',
    'EduNexus',
  ],
  persona_prompt: JARVIS_PERSONA,
  auto_learn: true,
  response_length: 'adaptive',
  formality: 'friendly',
  humor: 'occasional',
  language: 'en',
  voice_id: '',
  memory_retention_days: 0,
};

function client() {
  return getSupabase();
}

// ---------------------------------------------------------------------------
// Settings (owner profile + personalization)
// ---------------------------------------------------------------------------

export async function getJarvisSettings(): Promise<JarvisSettings | null> {
  const supabase = client();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('jarvis_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();
  if (error) return null;
  if (!data) {
    // First run: seed the default owner profile.
    const { data: seeded } = await supabase
      .from('jarvis_settings')
      .upsert({ id: 1, ...DEFAULT_SETTINGS })
      .select()
      .maybeSingle();
    return (seeded as JarvisSettings) ?? null;
  }
  return data as JarvisSettings;
}

export async function saveJarvisSettings(
  patch: Partial<JarvisSettings>,
): Promise<JarvisSettings | null> {
  const supabase = client();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('jarvis_settings')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', 1)
    .select()
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as JarvisSettings) ?? null;
}

// ---------------------------------------------------------------------------
// Memories: CRUD + search
// ---------------------------------------------------------------------------

export async function listMemories(): Promise<JarvisMemory[]> {
  const supabase = client();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('jarvis_memories')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as JarvisMemory[];
}

export async function searchMemories(
  query: string,
  limit = 8,
): Promise<JarvisMemory[]> {
  const supabase = client();
  if (!supabase || !query.trim()) return [];
  const cleaned = query.trim().replace(/[%,()]/g, ' ').split(/\s+/).filter(Boolean);
  if (cleaned.length === 0) return [];
  const { data, error } = await supabase
    .from('jarvis_memories')
    .select('*')
    .textSearch('content', cleaned.join(' | '), { type: 'websearch' })
    .limit(limit);
  if (error) return [];
  return (data ?? []) as JarvisMemory[];
}

export async function addMemory(
  category: MemoryCategory,
  content: string,
  confidence = 0.9,
  source?: { conversationId: string | null; title: string | null },
): Promise<JarvisMemory | null> {
  const supabase = client();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('jarvis_memories')
    .insert({
      category,
      content,
      confidence,
      source_conversation_id: source?.conversationId ?? null,
      source_conversation_title: source?.title ?? null,
    })
    .select()
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as JarvisMemory) ?? null;
}

export async function updateMemory(id: string, content: string): Promise<void> {
  const supabase = client();
  if (!supabase) return;
  const { error } = await supabase
    .from('jarvis_memories')
    .update({ content, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteMemory(id: string): Promise<void> {
  const supabase = client();
  if (!supabase) return;
  const { error } = await supabase.from('jarvis_memories').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function clearAllMemories(): Promise<void> {
  const supabase = client();
  if (!supabase) return;
  const { error } = await supabase.from('jarvis_memories').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  if (error) throw new Error(error.message);
}

export async function clearConversationHistory(): Promise<void> {
  const supabase = client();
  if (!supabase) return;
  const { error } = await supabase.from('jarvis_conversations').delete().neq('id', '__none__');
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------------
// Conversation persistence
// ---------------------------------------------------------------------------

export async function persistConversation(
  id: string,
  title: string,
  createdAt: number,
  updatedAt: number,
): Promise<void> {
  const supabase = client();
  if (!supabase) return;
  const { error } = await supabase.from('jarvis_conversations').upsert({
    id,
    title,
    created_at: new Date(createdAt).toISOString(),
    updated_at: new Date(updatedAt).toISOString(),
  });
  if (error) return;
}

export async function persistMessage(
  conversationId: string,
  id: string,
  role: 'user' | 'assistant' | 'system',
  content: string,
  timestamp: number,
): Promise<void> {
  const supabase = client();
  if (!supabase) return;
  const { error } = await supabase.from('jarvis_messages').upsert({
    id,
    conversation_id: conversationId,
    role,
    content,
    created_at: new Date(timestamp).toISOString(),
  });
  if (error) return;
}

export async function loadConversationHistory(
  conversationId: string,
): Promise<Array<{ role: 'user' | 'assistant' | 'system'; content: string }>> {
  const supabase = client();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('jarvis_messages')
    .select('role, content')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });
  if (error) return [];
  return (data ?? []).map((r) => ({ role: r.role, content: r.content }));
}

// ---------------------------------------------------------------------------
// Retrieval-augmented context building
// ---------------------------------------------------------------------------

/**
 * Compose the leading system message sent with every chat request: JARVIS
 * persona, personalization dials, owner profile, and any recalled memories.
 * The local OpenJarvis server folds caller-supplied system prompts into its
 * single-identity pass-through, so this reaches the model verbatim.
 */
export function buildSystemPrompt(
  settings: JarvisSettings | null,
  memoryBlock: string,
): string {
  if (!settings) return memoryBlock;
  const parts: string[] = [settings.persona_prompt || JARVIS_PERSONA];

  const dials: string[] = [];
  if (settings.response_length === 'concise') dials.push('Keep responses short and to the point.');
  else if (settings.response_length === 'detailed') dials.push('Prefer thorough, detailed responses.');
  else dials.push('Adapt response length to the question.');
  if (settings.formality === 'formal') dials.push('Maintain a formal register.');
  else if (settings.formality === 'neutral') dials.push('Keep tone neutral and professional.');
  else dials.push('Keep the tone warm and conversational.');
  if (settings.humor === 'none') dials.push('Avoid humor.');
  else if (settings.humor === 'playful') dials.push('Lean into light, playful wit.');
  else dials.push('Occasional dry wit is welcome.');
  if (settings.language && settings.language !== 'en') {
    dials.push(`Reply in the user's language preference: ${settings.language}.`);
  }
  dials.push(
    `Address the owner as ${settings.owner_name} naturally — do not repeat the name in every response.`,
  );
  parts.push(dials.join(' '));

  if (memoryBlock) parts.push(memoryBlock);
  return parts.join('\n\n');
}

/** Terms too generic to bother retrieving for. */
const STOP_QUERY = /^(hi|hello|hey|thanks|thank you|ok|okay|yes|no|sure|cool)$/i;

/**
 * Retrieve the memories relevant to the current user message, plus a light
 * personal-profile block. Only memories that actually match the query are
 * included — this is deliberately not a full-database dump.
 */
export async function recallContext(
  userMessage: string,
): Promise<{ memoryBlock: string; recallCount: number }> {
  const supabase = client();
  if (!supabase || !userMessage.trim() || STOP_QUERY.test(userMessage.trim())) {
    return { memoryBlock: '', recallCount: 0 };
  }

  const [settings, matches] = await Promise.all([
    getJarvisSettings(),
    searchMemories(userMessage, 8),
  ]);

  const parts: string[] = [];
  let recallCount = 0;

  if (settings) {
    const profile = [
      `Owner's preferred name: ${settings.owner_name}.`,
      `Online identity: ${settings.identity}.`,
      `Role: ${settings.role}.`,
      settings.interests.length > 0
        ? `Interests: ${settings.interests.join(', ')}.`
        : '',
      settings.projects.length > 0
        ? `Known projects: ${settings.projects.join(', ')}.`
        : '',
    ].filter(Boolean);
    parts.push(`OWNER PROFILE (always current):\n${profile.join('\n')}`);
  }

  if (matches.length > 0) {
    recallCount = matches.length;
    const lines = matches.map((m) => `- (${m.category}, confidence ${m.confidence}) ${m.content}`);
    parts.push(
      `RELEVANT MEMORIES (retrieved for this message):\n${lines.join('\n')}\n` +
        `Use these naturally where they help. If a memory seems outdated or contradicts what the user just said, trust the user and note the change.`,
    );
  }

  if (parts.length === 0) return { memoryBlock: '', recallCount: 0 };
  return { memoryBlock: parts.join('\n\n'), recallCount };
}

// ---------------------------------------------------------------------------
// Automatic memory learning
// ---------------------------------------------------------------------------

/** Patterns that strongly indicate a secret. Never stored, ever. */
const SECRET_PATTERNS: RegExp[] = [
  /\bsk-[a-zA-Z0-9]{16,}\b/,
  /\bapi[_-]?key\b\s*[:=]\s*\S+/i,
  /\btoken\b\s*[:=]\s*\S+/i,
  /\bpassword\b\s*[:=]\s*\S+/i,
  /\bsecret\b\s*[:=]\s*\S+/i,
  /\bBearer\s+[A-Za-z0-9._-]{16,}\b/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\s*\/\s*\S+/,
];

export function looksLikeSecret(text: string): boolean {
  return SECRET_PATTERNS.some((p) => p.test(text));
}

const TEMPORAL_MARKERS = /\b(right now|today|at the moment|currently|this morning|tonight|just now)\b/i;

/** Confidence a candidate is a durable fact worth saving. */
function scoreCandidate(sentence: string): { category: MemoryCategory; confidence: number } | null {
  const s = sentence.trim();
  if (s.length < 12 || s.length > 400) return null;
  if (looksLikeSecret(s)) return null;

  let category: MemoryCategory | null = null;
  let confidence = 0;

  // Explicit self-introductions and lasting statements.
  const personalCues = /\b(?:my name is|call me|i am|i'm|you can address me as|remember (?:that )?)\b/i;
  const projectCues = /\b(?:my (?:new )?(?:project|app|game|channel|studio)|we (?:decided|agreed)|the plan is|working on|i prefer|i use|i always|i hate|i love)\b/i;

  if (personalCues.test(s)) {
    category = 'personal';
    confidence = 0.9;
  } else if (projectCues.test(s)) {
    category = 'preference';
    confidence = 0.75;
  }

  if (!category) return null;
  // Anything anchored to "right now" is probably not a durable fact.
  if (TEMPORAL_MARKERS.test(s)) confidence -= 0.3;
  if (confidence < 0.5) return null;
  return { category, confidence: Math.round(confidence * 100) / 100 };
}

export interface LearningCandidate {
  category: MemoryCategory;
  content: string;
  confidence: number;
}

/**
 * Extract durable-fact candidates from a single user message. Deliberately
 * conservative: without an LLM judge, only clear self-descriptions and
 * preference statements qualify, and anything secret-like is dropped.
 */
export function extractCandidates(userMessage: string): LearningCandidate[] {
  if (!userMessage.trim()) return [];
  const seen = new Set<string>();
  const out: LearningCandidate[] = [];
  for (const raw of userMessage.split(/(?<=[.!?])\s+|\n+/)) {
    const scored = scoreCandidate(raw);
    if (!scored) continue;
    const key = scored.category + '|' + raw.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ category: scored.category, content: raw.trim(), confidence: scored.confidence });
  }
  return out.slice(0, 3);
}

/**
 * Full post-turn learning pass: extract candidates from what the user said,
 * skip anything already stored (near-duplicate check), and persist the rest.
 * Returns how many new memories were saved.
 */
export async function learnFromTurn(opts: {
  userMessage: string;
  conversationId: string;
  conversationTitle: string;
}): Promise<number> {
  const supabase = client();
  if (!supabase) return 0;

  const settings = await getJarvisSettings();
  if (!settings?.auto_learn) return 0;

  const candidates = extractCandidates(opts.userMessage);
  if (candidates.length === 0) return 0;

  const existing = await listMemories();
  const existingLower = new Set(
    existing.map((m) => m.content.toLowerCase().replace(/\s+/g, ' ').trim()),
  );

  let saved = 0;
  for (const cand of candidates) {
    const norm = cand.content.toLowerCase().replace(/\s+/g, ' ').trim();
    if (existingLower.has(norm)) continue;
    // Conflict / update detection: same opening subject but different body.
    const conflict = existing.find((m) => {
      const a = m.content.toLowerCase().replace(/\s+/g, ' ').trim();
      return a !== norm && sameSubject(a, norm);
    });
    if (conflict) {
      // Update the existing memory rather than piling on a contradiction.
      await updateMemory(conflict.id, cand.content);
    } else {
      await addMemory(cand.category, cand.content, cand.confidence, {
        conversationId: opts.conversationId,
        title: opts.conversationTitle,
      });
    }
    existingLower.add(norm);
    saved += 1;
  }
  return saved;
}

function sameSubject(a: string, b: string): boolean {
  const words = (s: string) => s.split(/\s+/).slice(0, 4).join(' ');
  return words(a) === words(b) && a !== b;
}

// ---------------------------------------------------------------------------
// Retention
// ---------------------------------------------------------------------------

/** Delete memories older than the configured retention window. 0 = forever. */
export async function enforceRetention(days: number): Promise<number> {
  if (!days || days <= 0) return 0;
  const supabase = client();
  if (!supabase) return 0;
  const cutoff = new Date(Date.now() - days * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from('jarvis_memories')
    .delete()
    .lt('updated_at', cutoff)
    .select('id');
  if (error) return 0;
  return (data ?? []).length;
}
