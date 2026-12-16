// src/platform/pages/cases/CaseDetailPage.jsx
import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Sparkles, Plus, RefreshCw } from 'lucide-react';

import {
  useCase,
  useCaseNotes,
  useAddNote,
} from '../../../hooks/queries/useCasesQuery';
import { useHasPermission } from '../../../hooks/usePermission';

import { Card } from '../../../shared/components/ui/Card';
import { Button } from '../../../shared/components/ui/Button';
import { Textarea } from '../../../shared/components/ui/Textarea';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../shared/components/ui/EmptyState';

import { CaseStatusChip } from './components/CaseStatusChip';
import { ChangeStatusDialog } from './components/ChangeStatusDialog';
import { CaseTimelineTab } from './components/CaseTimelineTab';
import { LinkedCaseActivities } from './components/LinkedCaseActivities';
import { RateActionButton } from '../../../shared/components/ui';

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'notes',    label: 'Notes' },
  { key: 'timeline', label: 'Timeline' },
];

export default function CaseDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const has = useHasPermission();
  const canEdit = has('case.update');

  const [tab, setTab] = useState('overview');
  const [changeStatusOpen, setChangeStatusOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);

  const caseQ = useCase(id);
  const notes = useCaseNotes(id);
  const addNote = useAddNote();

  if (caseQ.isLoading) {
    return (
      <div className="space-y-6 max-w-5xl">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!caseQ.data) {
    return (
      <div className="max-w-3xl mx-auto py-12">
        <EmptyState
          title="Case not found"
          description="This case may have been deleted or you don't have access."
          action={
            <Button onClick={() => navigate('/app/cases')}>
              Back to cases
            </Button>
          }
        />
      </div>
    );
  }

  const c = caseQ.data;
  const caseId = c.id || c._id;

  const onSubmitNote = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    await addNote.mutateAsync({
      id: caseId,
      body: { content: noteText.trim(), is_private: isPrivate },
    });
    setNoteText('');
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" onClick={() => navigate('/app/cases')} className="!p-2 text-ink-500">
            <ArrowLeft size={20} />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-navy-900 flex items-center gap-3">
              {c.title}
            </h1>
            <div className="text-sm text-ink-500 mt-1.5 flex items-center gap-2 flex-wrap">
              <CaseStatusChip status={c.status} />
              {c.case_number && (
                <span className="font-mono text-xs bg-ink-100 px-2 py-0.5 rounded">{c.case_number}</span>
              )}
              {c.customer_name && <span className="text-navy-700 font-medium">· {c.customer_name}</span>}
            </div>
          </div>
        </div>

        <div className="flex gap-2 shrink-0">
          {canEdit && (
            <Button variant="ghost" onClick={() => setChangeStatusOpen(true)}>
              <RefreshCw size={14} className="mr-2" /> Change status
            </Button>
          )}
          <Button onClick={() => navigate(`/app/ai/cases/${caseId}/summary`)}>
            <Sparkles size={14} className="mr-2" /> AI Summary
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-ink-200">
        <div className="flex gap-6">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`py-3 px-1 text-sm border-b-2 font-medium transition-colors ${
                tab === t.key
                  ? 'border-brand-600 text-brand-700'
                  : 'border-transparent text-ink-500 hover:text-navy-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* Description Card */}
          <Card>
            <div className="p-6">
              <h3 className="text-xs uppercase font-semibold text-ink-500 tracking-wider mb-3">
                Description
              </h3>
              <p className="text-navy-900 whitespace-pre-wrap leading-relaxed">
                {c.description || <span className="text-ink-500 italic">No description provided.</span>}
              </p>
            </div>
          </Card>

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <div className="p-5">
                <div className="text-xs uppercase font-semibold text-ink-500 tracking-wider mb-1">Priority</div>
                <div className="text-navy-900 font-bold capitalize">
                  {c.priority || 'Medium'}
                </div>
              </div>
            </Card>
            <Card>
              <div className="p-5">
                <div className="text-xs uppercase font-semibold text-ink-500 tracking-wider mb-1">Created</div>
                <div className="text-navy-900 font-medium">
                  {c.created_at ? new Date(c.created_at).toLocaleString(undefined, {
                    dateStyle: 'medium', timeStyle: 'short'
                  }) : '—'}
                </div>
              </div>
            </Card>
            <Card>
              <div className="p-5">
                <div className="text-xs uppercase font-semibold text-ink-500 tracking-wider mb-1">Last Updated</div>
                <div className="text-navy-900 font-medium">
                  {c.updated_at ? new Date(c.updated_at).toLocaleString(undefined, {
                    dateStyle: 'medium', timeStyle: 'short'
                  }) : '—'}
                </div>
              </div>
            </Card>
          </div>

          {/* ★ Linked Appointments & Consultations (Integrated into Overview) */}
          <LinkedCaseActivities caseId={caseId} />



        {/* ★ NEW: Rate Lawyer Action */}
        {c.status === 'closed' && (
          <div className="pt-4 mt-4 border-t border-ink-100">
            <RateActionButton 
              interactionType="case" 
              interactionId={c.id || c._id} 
            />
          </div>
        )}
        </div>
      )}

      {/* Notes Tab */}
      {tab === 'notes' && (
        <Card>
          <div className="p-6 space-y-6">
            {canEdit && (
              <form onSubmit={onSubmitNote} className="space-y-4">
                <Textarea
                  rows={3}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Add a note about this case…"
                  className="bg-ink-50 border-ink-200 focus:bg-white"
                />
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-sm text-ink-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPrivate}
                      onChange={(e) => setIsPrivate(e.target.checked)}
                      className="rounded border-ink-300 text-brand-700 focus:ring-brand-500"
                    />
                    Private (only visible to you)
                  </label>
                  <Button
                    type="submit"
                    disabled={!noteText.trim() || addNote.isPending}
                  >
                    <Plus size={16} className="mr-2" />
                    {addNote.isPending ? 'Adding…' : 'Add note'}
                  </Button>
                </div>
              </form>
            )}

            {notes.isLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : (notes.data?.items ?? []).length === 0 ? (
              <EmptyState
                title="No notes yet"
                description="Notes added to this case will appear here."
              />
            ) : (
              <div className="space-y-4 pt-6 border-t border-ink-200">
                {(notes.data?.items ?? []).map((n) => (
                  <div
                    key={n._id || n.id}
                    className="bg-ink-50 rounded-lg p-4 border border-ink-100"
                  >
                    <div className="text-xs text-ink-500 mb-2 flex items-center justify-between">
                      <span>{n.created_at ? new Date(n.created_at).toLocaleString() : ''}</span>
                      {n.is_private && (
                        <span className="bg-ink-200 text-ink-700 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider">
                          Private
                        </span>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap text-navy-900 text-sm leading-relaxed">
                      {n.content || n.text || ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Timeline Tab */}
      {tab === 'timeline' && (
        <Card>
          <div className="p-6">
            <CaseTimelineTab caseId={caseId} />
          </div>
        </Card>
      )}

      {/* Change Status Dialog */}
      {canEdit && (
        <ChangeStatusDialog
          open={changeStatusOpen}
          onClose={() => setChangeStatusOpen(false)}
          caseId={caseId}
          currentStatus={c.status}
        />
      )}
    </div>
  );
}