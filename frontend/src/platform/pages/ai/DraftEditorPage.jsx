import { useEffect, useMemo, useState } from 'react';
import { Link,useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Sparkles,
  FileText,
  Briefcase,
  Paperclip,
  X,
  ChevronDown,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

import {
  useDraft,
  useCreateDraft,
  useUpdateDraftStatus,
} from '../../../hooks/queries/useAiQuery';
import { useCases } from '../../../hooks/queries/useCasesQuery';
import { useDocuments } from '../../../hooks/queries/useDocumentsQuery';
import { useCase } from '../../../hooks/queries/useCaseQuery';

import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { Button } from '../../../shared/components/ui/Button';
import { Badge } from '../../../shared/components/ui/Badge';
import { STATUS_META, TYPE_LABEL } from './components/aiConstants';

/* ────────────────────────────── Config ────────────────────────────── */

const DRAFT_TYPES = [
  { value: 'contract',             label: 'Contract',              hint: 'Commercial or civil contract' },
  { value: 'legal_opinion',        label: 'Legal opinion',          hint: 'Formal written opinion' },
  { value: 'letter',               label: 'Letter',                 hint: 'Formal correspondence' },
  { value: 'demand_letter',        label: 'Demand letter',          hint: 'Pre-litigation demand' },
  { value: 'memo',                 label: 'Internal memo',          hint: 'Analytical memorandum' },
  { value: 'pleading',             label: 'Pleading',               hint: 'Court filing' },
  { value: 'nda',                  label: 'NDA',                    hint: 'Mutual non-disclosure' },
  { value: 'employment_agreement', label: 'Employment agreement',   hint: 'Hire / contract of employment' },
  { value: 'service_agreement',    label: 'Service agreement',      hint: 'Services / SOW' },
  { value: 'lease',                label: 'Lease',                  hint: 'Commercial or residential' },
  { value: 'power_of_attorney',    label: 'Power of attorney',      hint: 'Grant of authority' },
  { value: 'settlement_agreement', label: 'Settlement agreement',   hint: 'Dispute resolution' },
  { value: 'custom',               label: 'Custom document',        hint: 'Describe what you need' },
];

const TONES = [
  { value: 'formal',     label: 'Formal' },
  { value: 'neutral',    label: 'Neutral' },
  { value: 'persuasive', label: 'Persuasive' },
  { value: 'plain',      label: 'Plain language' },
];

const LENGTHS = [
  { value: 'short',  label: 'Short' },
  { value: 'medium', label: 'Standard' },
  { value: 'long',   label: 'Comprehensive' },
];

const LANGS = [
  { value: 'en', label: 'English' },
  { value: 'am', label: 'አማርኛ' },
];

/* ────────────────────────────── Page ────────────────────────────── */

export default function DraftEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const isNew = !id || id === 'new' || id === ':id';
  const validId = isNew ? null : id;

  if (isNew) {
    return <DraftComposer onCreated={(newId) => navigate(`/app/ai/drafts/${newId}`, { replace: true })} />;
  }
  return <DraftViewer draftId={validId} />;
}

/* ────────────────────────── Composer mode ────────────────────────── */

function DraftComposer({ onCreated }) {
  const navigate = useNavigate();
  const create = useCreateDraft();

  const [form, setForm] = useState({
    draft_type: 'contract',
    input: '',
    context: '',
    case_id: '',
    document_ids: [],
    tone: 'formal',
    length: 'medium',
    language: 'en',
    jurisdiction: 'Ethiopia',
  });

  const [advancedOpen, setAdvancedOpen] = useState(false);

  const selectedType = DRAFT_TYPES.find((t) => t.value === form.draft_type);
  const canSubmit =
    form.input.trim().length >= 10 && !create.isPending;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const onSubmit = async (e) => {
    e?.preventDefault();
    if (!canSubmit) return;

    try {
      const res = await create.mutateAsync({
        ...form,
        case_id: form.case_id || undefined,
        document_ids: form.document_ids,
        context: form.context.trim() || undefined,
      });
      const newId = res?.data?.data?.id || res?.data?.data?._id;
      toast.success('Draft generated');
      if (newId) onCreated(newId);
    } catch (err) {
      const code = err?.code || err?.response?.data?.error?.code;
      if (code === 'gemini_unavailable') {
        toast.error('AI is temporarily unavailable. Please retry.');
      } else if (code === 'no_content') {
        toast.error('Not enough content to draft from.');
      } else if (code === 'permission_denied') {
        toast.error("You don't have access to that case or document.");
      } else {
        toast.error(err?.message || 'Failed to generate draft');
      }
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center">
          <Sparkles size={20} className="text-brand-700" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-navy-900">New AI draft</h1>
          <p className="text-sm text-ink-500">
            The AI can pull from your cases, documents, and custom prompts.
          </p>
        </div>
      </div>

      {/* ─── Draft type ─── */}
      <div className="card">
        <div className="card-header font-semibold text-navy-900">Draft type</div>
        <div className="card-body">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {DRAFT_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => set('draft_type', t.value)}
                className={`text-left px-3 py-2 rounded-md border transition ${
                  form.draft_type === t.value
                    ? 'border-brand-500 bg-brand-50'
                    : 'border-ink-200 hover:border-brand-300'
                }`}
              >
                <div className="text-sm font-medium text-navy-900">{t.label}</div>
                <div className="text-xs text-ink-500 mt-0.5">{t.hint}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ─── Instruction ─── */}
      <div className="card">
        <div className="card-header font-semibold text-navy-900">
          What should the AI draft?
        </div>
        <div className="card-body space-y-3">
          <textarea
            className="input min-h-[140px]"
            placeholder={
              selectedType?.value === 'custom'
                ? 'Describe the document you need in detail…'
                : `e.g. Draft a 2-year SaaS agreement between a software company and an Ethiopian bank, with monthly subscription fees and standard termination for convenience.`
            }
            value={form.input}
            onChange={(e) => set('input', e.target.value)}
            required
            minLength={10}
            maxLength={5000}
          />
          <div className="text-xs text-ink-500 text-right">
            {form.input.length} / 5000
          </div>
        </div>
      </div>

      {/* ─── Grounding: case ─── */}
      <CasePicker
        caseId={form.case_id}
        onChange={(id) => set('case_id', id)}
      />

      {/* ─── Grounding: documents ─── */}
      <DocumentPicker
        selected={form.document_ids}
        onChange={(ids) => set('document_ids', ids)}
      />

      {/* ─── Additional context ─── */}
      <div className="card">
        <div className="card-header font-semibold text-navy-900">
          Additional instructions (optional)
        </div>
        <div className="card-body">
          <textarea
            className="input min-h-[100px]"
            placeholder="E.g. client is risk-averse, prefer shorter termination notice, include an arbitration clause…"
            value={form.context}
            onChange={(e) => set('context', e.target.value)}
          />
        </div>
      </div>

      {/* ─── Advanced options ─── */}
      <div className="card">
        <button
          type="button"
          onClick={() => setAdvancedOpen((v) => !v)}
          className="card-header w-full flex items-center justify-between text-left"
        >
          <span className="font-semibold text-navy-900">Advanced options</span>
          <ChevronDown
            size={16}
            className={`transition-transform ${advancedOpen ? 'rotate-180' : ''}`}
          />
        </button>

        {advancedOpen && (
          <div className="card-body grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Tone</label>
              <select className="input" value={form.tone}
                onChange={(e) => set('tone', e.target.value)}>
                {TONES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Length</label>
              <select className="input" value={form.length}
                onChange={(e) => set('length', e.target.value)}>
                {LENGTHS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Language</label>
              <select className="input" value={form.language}
                onChange={(e) => set('language', e.target.value)}>
                {LANGS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Jurisdiction</label>
              <input
                className="input"
                value={form.jurisdiction}
                onChange={(e) => set('jurisdiction', e.target.value)}
                placeholder="Ethiopia"
              />
            </div>
          </div>
        )}
      </div>

      {/* ─── Submit ─── */}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
          Cancel
        </Button>
        <Button type="submit" disabled={!canSubmit}>
          <Sparkles size={14} className="mr-1" />
          {create.isPending ? 'Generating…' : 'Generate draft'}
        </Button>
      </div>
    </form>
  );
}

/* ───────────────────── Case picker component ───────────────────── */

function CasePicker({ caseId, onChange }) {
  const cases = useCases({ page: 1, page_size: 50 });
  const items = cases.data?.items ?? [];
  const selected = useCase(caseId || '');

  return (
    <div className="card">
      <div className="card-header flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Briefcase size={16} className="text-brand-700" />
          <span className="font-semibold text-navy-900">Ground in a case</span>
        </div>
        {caseId && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-xs text-ink-500 hover:text-danger-600"
          >
            Clear
          </button>
        )}
      </div>
      <div className="card-body space-y-3">
        <p className="text-xs text-ink-500">
          The AI will read the case notes, timeline, and metadata to keep the
          draft consistent with this matter.
        </p>

        <select
          className="input"
          value={caseId}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">No case — draft from instruction only</option>
          {items.map((c) => {
            const cid = c.id || c._id;
            return (
              <option key={cid} value={cid}>
                {c.case_number ? `${c.case_number} — ` : ''}{c.title}
              </option>
            );
          })}
        </select>

        {caseId && selected.isLoading && (
          <Skeleton className="h-20" />
        )}

        {caseId && selected.data && (
          <div className="rounded-md border border-brand-200 bg-brand-50 p-3 text-sm">
            <div className="font-medium text-navy-900">
              {selected.data.case_number || selected.data.title}
            </div>
            <div className="text-xs text-ink-500 mt-1">
              Status: {selected.data.status} · Priority: {selected.data.priority}
            </div>
            {selected.data.description && (
              <p className="text-ink-700 mt-2 line-clamp-2">
                {selected.data.description}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─────────────────── Document picker component ─────────────────── */

function DocumentPicker({ selected, onChange }) {
  const docs = useDocuments({ page: 1, page_size: 50 });
  const items = docs.data?.items ?? [];

  const toggle = (id) => {
    onChange(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id],
    );
  };

  return (
    <div className="card">
      <div className="card-header flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Paperclip size={16} className="text-brand-700" />
          <span className="font-semibold text-navy-900">
            Reference documents
            {selected.length > 0 && (
              <span className="ml-2 text-xs text-brand-700">
                {selected.length} selected
              </span>
            )}
          </span>
        </div>
        {selected.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-xs text-ink-500 hover:text-danger-600"
          >
            Clear
          </button>
        )}
      </div>
      <div className="card-body space-y-2">
        <p className="text-xs text-ink-500">
          The AI will read the extracted text of these documents before drafting.
        </p>

        {items.length === 0 ? (
          <div className="text-sm text-ink-500 py-3">
            No documents yet — upload some in the Documents section first.
          </div>
        ) : (
          <div className="max-h-64 overflow-y-auto space-y-1">
            {items.map((d) => {
              const id = d.id || d._id;
              const isSelected = selected.includes(id);
              return (
                <button
                  type="button"
                  key={id}
                  onClick={() => toggle(id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-md border text-left transition ${
                    isSelected
                      ? 'border-brand-500 bg-brand-50'
                      : 'border-ink-200 hover:border-brand-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-navy-900 truncate">
                      {d.file_name || d.name}
                    </div>
                    <div className="text-xs text-ink-500">
                      {Math.round((d.size || d.file_size_bytes || 0) / 1024)} KB
                      {d.created_at
                        ? ` · ${new Date(d.created_at).toLocaleDateString()}`
                        : ''}
                    </div>
                  </div>
                  {isSelected && (
                    <span className="chip chip-closed shrink-0">Selected</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ────────────────────────── Viewer mode ────────────────────────── */

function DraftViewer({ draftId }) {
  const draft = useDraft(draftId);
  const updateStatus = useUpdateDraftStatus();
  const [copied, setCopied] = useState(false);

  if (draft.isLoading) return <Skeleton className="h-64" />;
  if (!draft.data) return <div className="card card-body">Draft not found.</div>;

  const d = draft.data;
  const status = d.status || 'draft';
  const meta = STATUS_META[status] || STATUS_META.draft;
  const StatusIcon = meta.icon;
  const typeLabel = TYPE_LABEL[d.draft_type] || d.draft_type;

  const onChangeStatus = async (next) => {
    try {
      await updateStatus.mutateAsync({ id: draftId, body: { status: next } });
      toast.success(`Marked as ${STATUS_META[next]?.label || next}`);
    } catch (err) {
      const msg = err?.response?.data?.error?.message || err?.message || 'Failed to update';
      toast.error(msg);
    }
  };

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(d.content || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard denied */ }
  };

  return (
    <div className="space-y-4 max-w-4xl">
      <header className="flex items-start justify-between flex-wrap gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-navy-900 truncate">
            {d.title || `${typeLabel} draft`}
          </h1>
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <Badge tone={meta.tone}>
              <StatusIcon size={11} className="mr-1" />
              {meta.label}
            </Badge>
            <span className="text-sm text-ink-500 capitalize">{typeLabel}</span>
            {d.human_verified && <Badge tone="success">Verified</Badge>}
            {d.ai_available === false && (
              <Badge tone="warning">
                <AlertTriangle size={11} className="mr-1" /> AI unavailable
              </Badge>
            )}
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          <Button variant="ghost" onClick={onCopy}>
            {copied ? <CheckCircle2 size={14} className="mr-1" /> : null}
            {copied ? 'Copied' : 'Copy'}
          </Button>
          {status !== 'accepted' && (
            <Button onClick={() => onChangeStatus('accepted')} disabled={updateStatus.isPending}>
              {updateStatus.isPending ? 'Saving…' : 'Accept'}
            </Button>
          )}
          {status !== 'rejected' && (
            <Button
              variant="ghost"
              onClick={() => onChangeStatus('rejected')}
              disabled={updateStatus.isPending}
            >
              Reject
            </Button>
          )}
        </div>
      </header>

      {/* Sources */}
      {(d.sources?.case || d.sources?.documents?.length > 0) && (
        <div className="card card-body">
          <div className="text-xs uppercase text-ink-500 mb-2 tracking-wide">
            Grounded in
          </div>
          <div className="space-y-1 text-sm">
            {d.sources.case && (
              <div className="flex items-center gap-2">
                <Briefcase size={12} className="text-ink-500" />
                <Link
                  to={`/app/cases/${d.sources.case.id}`}
                  className="text-brand-700 hover:underline"
                >
                  {d.sources.case.case_number || d.sources.case.title}
                </Link>
              </div>
            )}
            {d.sources.documents?.map((doc) => (
              <div key={doc.id} className="flex items-center gap-2">
                <FileText size={12} className="text-ink-500" />
                <Link
                  to={`/app/documents/${doc.id}`}
                  className="text-brand-700 hover:underline truncate"
                >
                  {doc.name}
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Prompt */}
      {d.input && (
        <div className="card card-body">
          <div className="text-xs uppercase text-ink-500 mb-2 tracking-wide">Prompt</div>
          <p className="text-sm text-ink-700 whitespace-pre-wrap">{d.input}</p>
        </div>
      )}

      {/* Context */}
      {d.context && (
        <div className="card card-body">
          <div className="text-xs uppercase text-ink-500 mb-2 tracking-wide">
            Additional context
          </div>
          <p className="text-sm text-ink-700 whitespace-pre-wrap">{d.context}</p>
        </div>
      )}

      {/* Body */}
      <div className="card card-body">
        <div className="flex items-center justify-between mb-2">
          <div className="text-xs uppercase text-ink-500 tracking-wide">Draft</div>
          {d.model && (
            <div className="text-[10px] uppercase tracking-wide text-ink-500">
              {d.model.replace('gemini:', '')}
            </div>
          )}
        </div>
        <div className="whitespace-pre-wrap font-mono text-sm text-ink-900 leading-relaxed">
          {d.content || 'No content.'}
        </div>
      </div>

      {/* Options footer */}
      {d.options && (
        <div className="card card-body">
          <div className="text-xs uppercase text-ink-500 mb-2 tracking-wide">Options</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <Option label="Tone" value={d.options.tone} />
            <Option label="Length" value={d.options.length} />
            <Option label="Language" value={d.options.language} />
            <Option label="Jurisdiction" value={d.options.jurisdiction} />
          </div>
        </div>
      )}

      {d.ai_available === false && (
        <div className="card card-body bg-amber-50 border border-amber-200 text-amber-900 text-sm">
          ⚠ AI was unavailable when this draft was generated. Retry to produce
          a real draft.
        </div>
      )}

      {!d.human_verified && status === 'accepted' && (
        <div className="text-xs text-amber-700">
          ⚠ Accepted but not yet human-verified — a licensed lawyer should
          review before execution.
        </div>
      )}
    </div>
  );
}

function Option({ label, value }) {
  return (
    <div>
      <div className="text-[10px] uppercase text-ink-500">{label}</div>
      <div className="text-navy-900 capitalize">{value || '—'}</div>
    </div>
  );
}