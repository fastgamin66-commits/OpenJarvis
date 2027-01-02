import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Brain,
  Search,
  Pencil,
  Trash2,
  Download,
  Plus,
  Check,
  X,
  Loader2,
  Sparkles,
  History,
} from 'lucide-react';
import {
  type JarvisMemory,
  type MemoryCategory,
  listMemories,
  searchMemories,
  addMemory,
  updateMemory,
  deleteMemory,
  clearAllMemories,
  clearConversationHistory,
  getJarvisSettings,
  saveJarvisSettings,
  enforceRetention,
} from '../lib/jarvis-memory';

const CATEGORY_STYLE: Record<MemoryCategory, { label: string; color: string }> = {
  personal: { label: 'Personal', color: 'var(--color-accent)' },
  conversational: { label: 'Conversational', color: 'var(--color-success, #34d399)' },
  preference: { label: 'Preference', color: '#f0b429' },
};

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function MemoryCard({
  memory,
  onSaved,
  onError,
}: {
  memory: JarvisMemory;
  onSaved: () => void;
  onError: (msg: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(memory.content);
  const [busy, setBusy] = useState(false);
  const cat = CATEGORY_STYLE[memory.category] ?? CATEGORY_STYLE.personal;

  const save = async () => {
    const next = draft.trim();
    if (!next || next === memory.content) {
      setEditing(false);
      return;
    }
    setBusy(true);
    try {
      await updateMemory(memory.id, next);
      setEditing(false);
      onSaved();
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Failed to update memory');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteMemory(memory.id);
      onSaved();
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Failed to delete memory');
      setBusy(false);
    }
  };

  return (
    <div
      className="rounded-xl p-4 transition-colors"
      style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className="text-[10px] font-medium uppercase tracking-wide px-2 py-0.5 rounded-full"
            style={{ background: 'var(--color-bg-tertiary)', color: cat.color }}
          >
            {cat.label}
          </span>
          <span className="text-[10px]" style={{ color: 'var(--color-text-tertiary)' }}>
            confidence {Math.round(memory.confidence * 100)}%
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {editing ? (
            <>
              <button
                type="button"
                onClick={() => void save()}
                disabled={busy}
                className="p-1.5 rounded-md cursor-pointer disabled:opacity-50"
                style={{ color: 'var(--color-success, #34d399)' }}
                title="Save changes"
              >
                {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              </button>
              <button
                type="button"
                onClick={() => { setEditing(false); setDraft(memory.content); }}
                disabled={busy}
                className="p-1.5 rounded-md cursor-pointer disabled:opacity-50"
                style={{ color: 'var(--color-text-tertiary)' }}
                title="Cancel"
              >
                <X size={14} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="p-1.5 rounded-md cursor-pointer"
                style={{ color: 'var(--color-text-secondary)' }}
                title="Edit memory"
              >
                <Pencil size={14} />
              </button>
              <button
                type="button"
                onClick={() => void remove()}
                disabled={busy}
                className="p-1.5 rounded-md cursor-pointer disabled:opacity-50"
                style={{ color: 'var(--color-error, #f87171)' }}
                title="Delete memory"
              >
                <Trash2 size={14} />
              </button>
            </>
          )}
        </div>
      </div>

      {editing ? (
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={3}
          className="w-full text-sm rounded-lg p-2 outline-none resize-y"
          style={{
            background: 'var(--color-bg-secondary)',
            border: '1px solid var(--color-border)',
            color: 'var(--color-text)',
          }}
        />
      ) : (
        <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text)' }}>
          {memory.content}
        </p>
      )}

      <div className="flex items-center gap-3 mt-2 text-[11px] flex-wrap" style={{ color: 'var(--color-text-tertiary)' }}>
        <span>Created {formatDate(memory.created_at)}</span>
        <span>Updated {formatDate(memory.updated_at)}</span>
        {memory.source_conversation_title && (
          <span className="truncate max-w-[240px]" title={memory.source_conversation_title}>
            From: {memory.source_conversation_title}
          </span>
        )}
      </div>
    </div>
  );
}

function ConfirmButton({
  label,
  confirmLabel,
  icon: Icon,
  onConfirm,
  danger,
}: {
  label: string;
  confirmLabel: string;
  icon: typeof Trash2;
  onConfirm: () => Promise<void>;
  danger?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  const click = async () => {
    if (!armed) {
      setArmed(true);
      timer.current = window.setTimeout(() => setArmed(false), 3000);
      return;
    }
    if (timer.current) window.clearTimeout(timer.current);
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
      setArmed(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void click()}
      disabled={busy}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
      style={{
        background: armed ? (danger ? 'var(--color-error, #f87171)' : 'var(--color-accent)') : 'var(--color-bg-secondary)',
        color: armed ? '#0b0f19' : 'var(--color-text-secondary)',
        border: '1px solid var(--color-border)',
      }}
    >
      {busy ? <Loader2 size={13} className="animate-spin" /> : <Icon size={13} />}
      {armed ? confirmLabel : label}
    </button>
  );
}

export function MemoryPage() {
  const [memories, setMemories] = useState<JarvisMemory[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newCategory, setNewCategory] = useState<MemoryCategory>('personal');
  const [newContent, setNewContent] = useState('');
  const [settings, setSettings] = useState<Awaited<ReturnType<typeof getJarvisSettings>>>(null);

  const flash = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2500);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [rows, s] = await Promise.all([
        listMemories(),
        getJarvisSettings().catch(() => null),
      ]);
      setMemories(rows);
      setSettings(s);
      // Apply the retention window on load; cheap and idempotent.
      if (s && s.memory_retention_days > 0) {
        const removed = await enforceRetention(s.memory_retention_days);
        if (removed > 0) setMemories(await listMemories());
      }
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Failed to load memories');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return memories;
    return memories.filter((m) => m.content.toLowerCase().includes(q));
  }, [memories, query]);

  const handleSearch = useCallback(async () => {
    const q = query.trim();
    if (!q) {
      void refresh();
      return;
    }
    setLoading(true);
    try {
      // Full-text search first; fall back to the client-side filter result
      // when nothing matches the index.
      const hits = await searchMemories(q, 50);
      setMemories((prev) => (hits.length > 0 ? hits : prev));
      if (hits.length === 0) flash('No memory search hits — showing text matches');
    } catch {
      // keep current filtered list
    } finally {
      setLoading(false);
    }
  }, [query, refresh, flash]);

  const handleAdd = async () => {
    const content = newContent.trim();
    if (!content) return;
    try {
      await addMemory(newCategory, content, 0.9, { conversationId: null, title: 'Added manually' });
      setNewContent('');
      setShowAdd(false);
      flash('Memory saved');
      void refresh();
    } catch (e) {
      flash(e instanceof Error ? e.message : 'Failed to save memory');
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify({ memories, exportedAt: new Date().toISOString() }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jarvis-memories-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateSetting = async (patch: { auto_learn?: boolean; memory_retention_days?: number }) => {
    try {
      const next = await saveJarvisSettings(patch);
      setSettings(next);
      flash('Saved');
    } catch (e) {
      flash(e instanceof Error ? e.message : 'Failed to save setting');
    }
  };

  const counts = useMemo(() => {
    const c = { personal: 0, conversational: 0, preference: 0 };
    for (const m of memories) c[m.category] = (c[m.category] ?? 0) + 1;
    return c;
  }, [memories]);

  return (
    <div className="flex-1 overflow-y-auto px-6 py-10">
      <div className="max-w-3xl mx-auto">
        <header className="mb-6">
          <div className="flex items-center gap-2">
            <Brain size={20} style={{ color: 'var(--color-accent)' }} />
            <h1 className="text-lg font-semibold" style={{ color: 'var(--color-text)' }}>
              JARVIS Memory
            </h1>
          </div>
          <p className="text-sm mt-2" style={{ color: 'var(--color-text-secondary)' }}>
            What JARVIS remembers about you across conversations. Personal facts, conversation
            notes, and learned preferences — review, correct, or remove anything.
          </p>
        </header>

        {/* Controls */}
        <div
          className="rounded-xl p-4 mb-4 flex flex-col gap-3"
          style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
        >
          <div className="flex items-center gap-2">
            <div
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg flex-1"
              style={{ background: 'var(--color-bg-secondary)', border: '1px solid var(--color-border)' }}
            >
              <Search size={14} style={{ color: 'var(--color-text-tertiary)' }} />
              <input
                type="text"
                placeholder="Search memories..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void handleSearch(); }}
                className="flex-1 bg-transparent outline-none text-sm"
                style={{ color: 'var(--color-text)' }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => { setQuery(''); void refresh(); }}
                  className="cursor-pointer"
                  style={{ color: 'var(--color-text-tertiary)' }}
                  title="Clear search"
                >
                  <X size={13} />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
              style={{
                background: showAdd ? 'var(--color-accent-subtle)' : 'var(--color-bg-secondary)',
                color: showAdd ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                border: '1px solid var(--color-border)',
              }}
            >
              <Plus size={13} /> Add
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
              style={{
                background: 'var(--color-bg-secondary)',
                color: 'var(--color-text-secondary)',
                border: '1px solid var(--color-border)',
              }}
              title="Export all memories as JSON"
            >
              <Download size={13} /> Export
            </button>
          </div>

          {showAdd && (
            <div className="flex flex-col gap-2 p-3 rounded-lg" style={{ background: 'var(--color-bg-secondary)' }}>
              <div className="flex gap-1">
                {(Object.keys(CATEGORY_STYLE) as MemoryCategory[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewCategory(c)}
                    className="px-2.5 py-1 rounded-md text-xs cursor-pointer"
                    style={{
                      background: newCategory === c ? 'var(--color-accent-subtle)' : 'transparent',
                      color: newCategory === c ? CATEGORY_STYLE[c].color : 'var(--color-text-tertiary)',
                      border: '1px solid var(--color-border)',
                    }}
                  >
                    {CATEGORY_STYLE[c].label}
                  </button>
                ))}
              </div>
              <textarea
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                rows={2}
                placeholder="e.g. My favourite game engine is Godot."
                className="w-full text-sm rounded-lg p-2 outline-none resize-y"
                style={{
                  background: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-text)',
                }}
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleAdd()}
                  disabled={!newContent.trim()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-50"
                  style={{ background: 'var(--color-accent)', color: '#0b0f19' }}
                >
                  <Check size={13} /> Save memory
                </button>
              </div>
            </div>
          )}

          {/* Auto-learning + retention */}
          <div className="flex items-center justify-between py-2 flex-wrap gap-2" style={{ borderTop: '1px solid var(--color-border-subtle)' }}>
            <div className="flex items-center gap-2">
              <Sparkles size={14} style={{ color: 'var(--color-accent)' }} />
              <span className="text-sm" style={{ color: 'var(--color-text)' }}>
                Automatic memory learning
              </span>
            </div>
            <button
              type="button"
              onClick={() => void updateSetting({ auto_learn: !(settings?.auto_learn ?? true) })}
              className="relative w-10 h-5 rounded-full transition-colors cursor-pointer"
              style={{ background: (settings?.auto_learn ?? true) ? 'var(--color-accent)' : 'var(--color-bg-tertiary)' }}
              aria-label="Toggle automatic memory learning"
            >
              <span
                className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all"
                style={{ left: (settings?.auto_learn ?? true) ? '22px' : '2px' }}
              />
            </button>
          </div>
          <div className="flex items-center justify-between py-2 flex-wrap gap-2" style={{ borderTop: '1px solid var(--color-border-subtle)' }}>
            <span className="text-sm" style={{ color: 'var(--color-text)' }}>
              Memory retention
            </span>
            <select
              value={settings?.memory_retention_days ?? 0}
              onChange={(e) => void updateSetting({ memory_retention_days: parseInt(e.target.value, 10) })}
              className="text-xs px-2 py-1.5 rounded-lg outline-none cursor-pointer"
              style={{
                background: 'var(--color-bg-secondary)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-text)',
              }}
            >
              <option value="0">Keep forever</option>
              <option value="30">30 days</option>
              <option value="90">90 days</option>
              <option value="180">180 days</option>
              <option value="365">1 year</option>
            </select>
          </div>

          <div className="flex items-center justify-between py-2 flex-wrap gap-2" style={{ borderTop: '1px solid var(--color-border-subtle)' }}>
            <div className="flex items-center gap-2">
              <History size={14} style={{ color: 'var(--color-text-tertiary)' }} />
              <span className="text-sm" style={{ color: 'var(--color-text)' }}>
                Danger zone
              </span>
            </div>
            <div className="flex gap-2 flex-wrap">
              <ConfirmButton
                label="Clear chat history"
                confirmLabel="Confirm clear history"
                icon={History}
                onConfirm={async () => {
                  await clearConversationHistory();
                  flash('Server-side chat history cleared');
                }}
              />
              <ConfirmButton
                label="Clear all memory"
                confirmLabel="Confirm clear all"
                icon={Trash2}
                danger
                onConfirm={async () => {
                  await clearAllMemories();
                  flash('All memories cleared');
                  void refresh();
                }}
              />
            </div>
          </div>
        </div>

        {notice && (
          <div
            className="mb-4 text-xs px-3 py-2 rounded-lg"
            style={{ background: 'var(--color-accent-subtle)', color: 'var(--color-text)' }}
          >
            {notice}
          </div>
        )}

        {/* Summary */}
        <div className="flex items-center gap-4 mb-3 text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
          <span>{memories.length} memories</span>
          <span>{counts.personal} personal</span>
          <span>{counts.conversational} conversational</span>
          <span>{counts.preference} preference</span>
        </div>

        {/* List */}
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={20} className="animate-spin" style={{ color: 'var(--color-accent)' }} />
          </div>
        ) : loadError ? (
          <div
            className="rounded-xl p-4 text-sm"
            style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', color: 'var(--color-error, #f87171)' }}
          >
            {loadError}
          </div>
        ) : visible.length === 0 ? (
          <div
            className="rounded-xl p-8 text-center text-sm"
            style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', color: 'var(--color-text-tertiary)' }}
          >
            No memories yet. JARVIS learns as you chat — tell it something about yourself, or add a
            memory manually above.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {visible.map((m) => (
              <MemoryCard
                key={m.id}
                memory={m}
                onSaved={() => void refresh()}
                onError={(msg) => flash(msg)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
