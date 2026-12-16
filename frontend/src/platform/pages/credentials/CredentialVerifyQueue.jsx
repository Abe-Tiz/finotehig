import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ShieldCheck, XCircle, Eye, Download } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '../../../api/client';
import { extractPaginated } from '../../../hooks/queries/_pagination';
import { useVerifyCredential } from '../../../hooks/queries/useCredentialsQuery';
import { DataTable } from '../../../shared/components/ui/DataTable';
import { Button } from '../../../shared/components/ui/Button';
import { Modal } from '../../../shared/components/ui/Modal';

export default function CredentialVerifyQueue() {
  const qc = useQueryClient();
  const [filters, setFilters] = useState({
    page: 1,
    page_size: 20,
    status: 'pending',
    credential_type: '',
    storage_mode: '',
  });
  const [selected, setSelected] = useState(null);
  const verify = useVerifyCredential();

  const { data, isLoading } = useQuery({
    queryKey: ['credential-verify-queue', filters],
    queryFn: async () => {
      const res = await api.get('/credentials/verify-queue', { params: filters });
      const result = extractPaginated(res);
      // eslint-disable-next-line no-console
      console.log('[credential-queue] extracted →', {
        count: result.items.length,
        pagination: result.meta.pagination,
      });
      return result;
    },
  });

  const items = data?.items || [];
  const meta  = data?.meta?.pagination || {};
  const totalPages  = meta.total_pages || 1;
  const currentPage = meta.page || filters.page || 1;

  useEffect(() => {
    console.group?.('[credential-queue] render');
    console.log('filters →', filters);
    console.log('items length →', items.length);
    console.log('pagination →', meta);
    console.groupEnd?.();
  }, [filters, items.length, meta]);

  const set = (k, v) =>
    setFilters((f) => ({ ...f, [k]: v, page: k === 'page' ? v : 1 }));

  const onApprove = async () => {
    try {
      await verify.mutateAsync({ id: selected._id, body: { status: 'verified' } });
      toast.success('Credential approved — lawyer verification re-evaluated');
      qc.invalidateQueries({ queryKey: ['credential-verify-queue'] });
      setSelected(null);
    } catch (e) {
      toast.error(e?.message || 'Failed to approve');
    }
  };

  const onReject = async () => {
    const reason = window.prompt('Rejection reason?');
    if (!reason || reason.trim().length < 3) {
      toast.error('Reason required (min 3 chars)');
      return;
    }
    try {
      await verify.mutateAsync({
        id: selected._id,
        body: { status: 'rejected', rejection_reason: reason.trim() },
      });
      toast.success('Credential rejected');
      qc.invalidateQueries({ queryKey: ['credential-verify-queue'] });
      setSelected(null);
    } catch (e) {
      toast.error(e?.message || 'Failed to reject');
    }
  };

  const onDownload = async (cred) => {
    try {
      const res = await api.get(`/credentials/${cred._id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      window.open(url, '_blank');
    } catch (e) {
      toast.error(e?.message || 'Download failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center shrink-0">
          <ShieldCheck size={20} className="text-brand-700" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Credential verification</h1>
          <p className="text-sm text-ink-500">
            Review uploaded licenses, degrees, and certificates.
          </p>
        </div>
      </div>

      <DataTable
        rows={items}
        loading={isLoading}
        serverSide
        searchable
        searchPlaceholder="Search title or issuer…"
        filters={[
          { key: 'status', label: 'Status', options: ['pending', 'verified', 'rejected', 'all'] },
          { key: 'credential_type', label: 'Type', options: ['license', 'degree', 'specialization', 'cle'] },
          { key: 'storage_mode',    label: 'Mode', options: ['upload', 'link'] },
        ]}
        columns={[
          { key: 'title', label: 'Title', sortable: true },
          { key: 'credential_type', label: 'Type' },
          { key: 'issuing_institution', label: 'Issuer' },
          {
            key: 'owner_name',
            label: 'Owner',
            render: (r) => (
              <div className="text-xs">
                <div className="font-medium text-navy-900">{r.owner_name || '—'}</div>
                <div className="text-ink-500">{r.owner_email || ''}</div>
              </div>
            ),
          },
          {
            key: 'storage_mode',
            label: 'Mode',
            render: (r) => <span className="chip chip-archived">{r.storage_mode}</span>,
          },
        ]}
        page={currentPage}
        pageSize={filters.page_size}
        totalPages={totalPages}
        onPageChange={(p) => set('page', p)}
        onSearchChange={(q) => set('search', q)}
        onFilterChange={(k, v) => set(k, v)}
        mobilePrimaryKey="title"
        rowActions={(r) => (
          <Button size="sm" variant="ghost" onClick={() => setSelected(r)}>
            <Eye size={14} className="mr-1" /> Review
          </Button>
        )}
      />

      {selected && (
        <Modal open onClose={() => setSelected(null)} title="Review credential" size="lg">
          <div className="space-y-4">
            <div>
              <div className="font-semibold text-navy-900">{selected.title}</div>
              <div className="text-xs text-ink-500">{selected.issuing_institution}</div>
            </div>

            {selected.storage_mode === 'link' && selected.external_url && (
              <a href={selected.external_url} target="_blank" rel="noreferrer" className="link break-all">
                {selected.external_url}
              </a>
            )}

            {selected.storage_mode === 'upload' && (
              <Button size="sm" variant="ghost" onClick={() => onDownload(selected)}>
                <Download size={14} className="mr-1" /> Download and view
              </Button>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setSelected(null)}>Cancel</Button>
              <Button variant="danger" onClick={onReject} disabled={verify.isPending}>
                <XCircle size={14} className="mr-1" /> Reject
              </Button>
              <Button onClick={onApprove} disabled={verify.isPending}>
                <ShieldCheck size={14} className="mr-1" /> Approve
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}