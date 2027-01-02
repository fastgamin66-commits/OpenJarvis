import { useEffect, useState } from 'react';
import { Check, Loader2, Sparkles, User, Volume2 } from 'lucide-react';
import {
  type JarvisSettings,
  getJarvisSettings,
  saveJarvisSettings,
  JARVIS_PERSONA,
} from '../../lib/jarvis-memory';
import { probeElevenLabs } from '../../lib/jarvis-voice';

interface RowProps {
  label: string;
  description?: string;
  children: React.ReactNode;
}

function Row({ label, description, children }: RowProps) {
  return (
    <div className="flex items-center justify-between py-3 flex-wrap gap-2" style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
      <div className="min-w-0">
        <div className="text-sm" style={{ color: 'var(--color-text)' }}>{label}</div>
        {description && (
          <div className="text-xs mt-0.5 break-words" style={{ color: 'var(--color-text-tertiary)' }}>{description}</div>
        )}
      </div>
      <div>{children}</div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  background: 'var(--color-bg-secondary)',
  border: '1px solid var(--color-border)',
  color: 'var(--color-text)',
};

function Select<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className="text-xs px-2 py-1.5 rounded-lg outline-none cursor-pointer"
      style={inputStyle}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

export function PersonalizationSection() {
  const [settings, setSettings] = useState<JarvisSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [voiceReady, setVoiceReady] = useState<boolean | null>(null);
  const [draft, setDraft] = useState<{
    owner_name: string;
    identity: string;
    role: string;
    interests: string;
    projects: string;
    persona_prompt: string;
  } | null>(null);

  useEffect(() => {
    getJarvisSettings()
      .then((s: JarvisSettings | null) => {
        setSettings(s);
        if (s) {
          setDraft({
            owner_name: s.owner_name,
            identity: s.identity,
            role: s.role,
            interests: s.interests.join(', '),
            projects: s.projects.join(', '),
            persona_prompt: s.persona_prompt || JARVIS_PERSONA,
          });
        }
      })
      .catch(() => setSettings(null))
      .finally(() => setLoading(false));
    probeElevenLabs().then(setVoiceReady);
  }, []);

  const patch = async (p: Partial<JarvisSettings>) => {
    setSaving(true);
    try {
      const next = await saveJarvisSettings(p);
      if (next) setSettings(next);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1500);
    } catch {
      // keep last-known settings on failure
    } finally {
      setSaving(false);
    }
  };

  const saveProfile = () => {
    if (!draft) return;
    void patch({
      owner_name: draft.owner_name.trim() || 'Chaos King',
      identity: draft.identity.trim(),
      role: draft.role.trim(),
      interests: draft.interests.split(',').map((s) => s.trim()).filter(Boolean),
      projects: draft.projects.split(',').map((s) => s.trim()).filter(Boolean),
      persona_prompt: draft.persona_prompt.trim() || JARVIS_PERSONA,
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-6">
        <Loader2 size={16} className="animate-spin" style={{ color: 'var(--color-accent)' }} />
      </div>
    );
  }

  if (!settings || !draft) {
    return (
      <p className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>
        Personal profile storage is unavailable. Check the connection and reload.
      </p>
    );
  }

  return (
    <div>
      {/* Owner profile */}
      <div className="flex items-center gap-2 mb-3">
        <User size={14} style={{ color: 'var(--color-accent)' }} />
        <span className="text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--color-text-secondary)' }}>
          Owner profile
        </span>
        {saving ? (
          <Loader2 size={12} className="animate-spin" style={{ color: 'var(--color-text-tertiary)' }} />
        ) : saved ? (
          <Check size={12} style={{ color: 'var(--color-success, #34d399)' }} />
        ) : null}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>Preferred name</span>
          <input
            value={draft.owner_name}
            onChange={(e) => setDraft({ ...draft, owner_name: e.target.value })}
            onBlur={saveProfile}
            className="text-sm rounded-lg px-2.5 py-1.5 outline-none"
            style={inputStyle}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>Identity</span>
          <input
            value={draft.identity}
            onChange={(e) => setDraft({ ...draft, identity: e.target.value })}
            onBlur={saveProfile}
            className="text-sm rounded-lg px-2.5 py-1.5 outline-none"
            style={inputStyle}
          />
        </label>
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>Role</span>
          <input
            value={draft.role}
            onChange={(e) => setDraft({ ...draft, role: e.target.value })}
            onBlur={saveProfile}
            className="text-sm rounded-lg px-2.5 py-1.5 outline-none"
            style={inputStyle}
          />
        </label>
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>Interests (comma-separated)</span>
          <input
            value={draft.interests}
            onChange={(e) => setDraft({ ...draft, interests: e.target.value })}
            onBlur={saveProfile}
            className="text-sm rounded-lg px-2.5 py-1.5 outline-none"
            style={inputStyle}
          />
        </label>
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="text-xs" style={{ color: 'var(--color-text-tertiary)' }}>Projects (comma-separated)</span>
          <input
            value={draft.projects}
            onChange={(e) => setDraft({ ...draft, projects: e.target.value })}
            onBlur={saveProfile}
            className="text-sm rounded-lg px-2.5 py-1.5 outline-none"
            style={inputStyle}
          />
        </label>
      </div>

      {/* Response dials */}
      <Row label="Personality" description="JARVIS's persona prompt sent with every message">
        <textarea
          value={draft.persona_prompt}
          onChange={(e) => setDraft({ ...draft, persona_prompt: e.target.value })}
          onBlur={saveProfile}
          rows={4}
          className="text-xs rounded-lg p-2 outline-none resize-y w-full sm:w-[360px]"
          style={inputStyle}
        />
      </Row>
      <Row label="Response length">
        <Select
          value={settings.response_length}
          onChange={(v) => void patch({ response_length: v })}
          options={[
            { value: 'adaptive', label: 'Adaptive' },
            { value: 'concise', label: 'Concise' },
            { value: 'detailed', label: 'Detailed' },
          ]}
        />
      </Row>
      <Row label="Formality">
        <Select
          value={settings.formality}
          onChange={(v) => void patch({ formality: v })}
          options={[
            { value: 'friendly', label: 'Friendly' },
            { value: 'neutral', label: 'Neutral' },
            { value: 'formal', label: 'Formal' },
          ]}
        />
      </Row>
      <Row label="Humor">
        <Select
          value={settings.humor}
          onChange={(v) => void patch({ humor: v })}
          options={[
            { value: 'occasional', label: 'Occasional' },
            { value: 'playful', label: 'Playful' },
            { value: 'none', label: 'None' },
          ]}
        />
      </Row>
      <Row label="Language">
        <Select
          value={settings.language}
          onChange={(v) => void patch({ language: v })}
          options={[
            { value: 'en', label: 'English' },
            { value: 'auto', label: "Match the user's language" },
          ]}
        />
      </Row>

      {/* Voice */}
      <Row
        label="Voice"
        description={
          voiceReady === null
            ? 'Checking voice service...'
            : voiceReady
              ? 'British JARVIS cloud voice active (ElevenLabs)'
              : 'Cloud voice unavailable — using the local speech backend'
        }
      >
        <div className="flex items-center gap-2">
          <Volume2 size={14} style={{ color: voiceReady ? 'var(--color-accent)' : 'var(--color-text-tertiary)' }} />
          <span className="text-xs whitespace-nowrap" style={{ color: 'var(--color-text-secondary)' }}>
            {voiceReady ? 'ElevenLabs' : 'Local fallback'}
          </span>
        </div>
      </Row>
      <Row label="Proactive suggestions" description="Let JARVIS offer follow-up ideas after replies">
        <div className="flex items-center gap-2">
          <Sparkles size={14} style={{ color: 'var(--color-accent)' }} />
          <Select
            value={settings.auto_learn ? 'on' : 'off'}
            onChange={(v) => void patch({ auto_learn: v === 'on' })}
            options={[
              { value: 'on', label: 'On' },
              { value: 'off', label: 'Off' },
            ]}
          />
        </div>
      </Row>
    </div>
  );
}
