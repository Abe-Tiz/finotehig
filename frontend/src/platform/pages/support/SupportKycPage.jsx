import { useState, useMemo } from 'react';
import { IdCard, User, Search, Eye, Clock, CheckCircle2, XCircle } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import * as kApi from '../../../api/endpoints/kyc';
import { unwrap } from '../../../api/types';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { Modal } from '../../../shared/components/ui/Modal';
import { Button } from '../../../shared/components/ui/Button';

export default function SupportKycPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedRecord, setSelectedRecord] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['kyc-pending', 'support'],
    queryFn: async () => {
      const res = await kApi.listPending({ status: 'all', page_size: 100 });
      const items = unwrap(res);
      return Array.isArray(items) ? items : items?.items || [];
    },
  });

  const kycList = Array.isArray(data) ? data : [];

  const filtered = useMemo(() => {
    return kycList.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        String(item.owner_name || '').toLowerCase().includes(q) ||
        String(item.owner_email || '').toLowerCase().includes(q) ||
        String(item.document_number || '').toLowerCase().includes(q) ||
        String(item.document_type || '').toLowerCase().includes(q)
      );
    });
  }, [kycList, search, statusFilter]);

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-50 flex items-center justify-center text-brand-700">
            <IdCard size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-navy-950">KYC Inquiries & Status Queue</h1>
            <p className="text-xs text-ink-500">Read-only assistance queue for customer support inquiries.</p>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search user or doc number…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input input-sm pl-8 text-xs bg-white w-48 sm:w-64"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input input-sm text-xs bg-white font-medium"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      <div className="card bg-white border-slate-200 overflow-hidden shadow-xs rounded-xl">
        {isLoading ? (
          <div className="p-6 space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12">
            <EmptyState
              title="No KYC records found"
              description="No submissions matching the search criteria."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Submission Date</th>
                  <th className="px-5 py-3.5">User Profile</th>
                  <th className="px-5 py-3.5">Type & Doc No.</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filtered.map((k) => (
                  <tr key={k._id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-3.5 text-ink-500 whitespace-nowrap">
                      {k.created_at ? new Date(k.created_at).toLocaleString() : '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                          <User size={13} />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-navy-900 truncate">
                            {k.owner_name || k.full_name || k.user_id}
                          </div>
                          <div className="text-[11px] text-ink-500 truncate">{k.owner_email || '—'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-navy-950 capitalize">
                        {(k.document_type || '—').replace('_', ' ')}
                      </div>
                      <div className="text-[11px] text-ink-500 font-mono">{k.document_number || '—'}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`chip ${
                        k.status === 'approved' ? 'chip-closed' : k.status === 'rejected' ? 'chip-archived' : 'chip-hold'
                      }`}>
                        {k.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={() => setSelectedRecord(k)}
                        className="inline-flex items-center gap-1 text-brand-700"
                      >
                        <Eye size={12} /> View Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Support Detail Modal */}
      {selectedRecord && (
        <Modal open onClose={() => setSelectedRecord(null)} title="KYC Submission Support View">
          <div className="space-y-4 text-xs">
            <div className="card card-body bg-slate-50 border-slate-200 p-4 space-y-2">
              <div className="font-bold text-sm text-navy-950 flex items-center justify-between">
                <span>{selectedRecord.owner_name || selectedRecord.user_id}</span>
                <span className={`chip ${
                  selectedRecord.status === 'approved' ? 'chip-closed' : selectedRecord.status === 'rejected' ? 'chip-archived' : 'chip-hold'
                }`}>
                  {selectedRecord.status}
                </span>
              </div>
              <div className="text-ink-600">{selectedRecord.owner_email || 'No email'}</div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="card p-3 border-slate-200">
                <span className="text-[10px] uppercase font-bold text-ink-500">Document Type</span>
                <div className="font-bold text-navy-900 capitalize mt-0.5">
                  {(selectedRecord.document_type || '—').replace('_', ' ')}
                </div>
              </div>
              <div className="card p-3 border-slate-200">
                <span className="text-[10px] uppercase font-bold text-ink-500">Document Number</span>
                <div className="font-bold text-navy-900 font-mono mt-0.5">{selectedRecord.document_number || '—'}</div>
              </div>
              {selectedRecord.license_number && (
                <div className="card p-3 border-slate-200">
                  <span className="text-[10px] uppercase font-bold text-ink-500">Advocate License No.</span>
                  <div className="font-bold text-navy-900 font-mono mt-0.5">{selectedRecord.license_number}</div>
                </div>
              )}
              {selectedRecord.tin_number && (
                <div className="card p-3 border-slate-200">
                  <span className="text-[10px] uppercase font-bold text-ink-500">Tax TIN</span>
                  <div className="font-bold text-navy-900 font-mono mt-0.5">{selectedRecord.tin_number}</div>
                </div>
              )}
            </div>

            {selectedRecord.rejection_reason && (
              <div className="card p-3 bg-danger-50 border border-danger-200 text-danger-900 space-y-1">
                <span className="text-[10px] uppercase font-bold text-danger-700">Official Rejection Note</span>
                <p className="font-medium">{selectedRecord.rejection_reason}</p>
              </div>
            )}

            <div className="text-ink-500 text-[11px] bg-slate-50 p-2.5 rounded border border-slate-200">
              Support notes: To assist this user, advise them to resubmit via <strong>Account Settings &rarr; Identity Verification (KYC)</strong> with clear, unexpired, and glare-free scans.
            </div>

            <div className="flex justify-end pt-2">
              <Button size="sm" variant="outline" onClick={() => setSelectedRecord(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
