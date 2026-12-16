import { useState, useEffect } from 'react';
import { BookOpen, Download, Upload, FileText, Trash2, Eye, Layers } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../../../store/authStore'; 
import { 
  useLegalDocuments, 
  useLegalCategories, 
  useDeleteDocument, 
  useLegalStats, 
  downloadLegalDocument,
  fetchDocumentForViewing
} from '../../../../hooks/queries/useLegalDocumentsQuery';
import { SmartTable } from '../../../../shared/components/ui/SmartTable';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { Badge } from '../../../../shared/components/ui/Badge';
import { Modal } from '../../../../shared/components/ui/Modal';
import { UploadDocumentModal } from './UploadDocumentModal'; 
import toast from 'react-hot-toast';

export default function LegalLibraryPage() {
  const user = useAuthStore(s => s.user);
  const userType = String(user?.user_type || '').toLowerCase();
  const isLawyerOrAdmin = userType === 'lawyer' || userType === 'admin' || (user?.roles || []).includes('lawyer');
  const isAdmin = userType === 'admin';
  
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  // State for the inline PDF viewer
  const [viewDoc, setViewDoc] = useState(null);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [isViewLoading, setIsViewLoading] = useState(false);

  const { data, isLoading, refetch } = useLegalDocuments({ search, category });
  const { data: categories } = useLegalCategories();
  const { data: stats, refetch: refetchStats } = useLegalStats();
  const deleteDoc = useDeleteDocument();

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  const handleDownload = async (id, title) => {
    try {
      toast.loading('Downloading...', { id: 'download' });
      await downloadLegalDocument(id, title);
      toast.success('Downloaded!', { id: 'download' });
      refetchStats();
    } catch (err) {
      toast.error('Download failed', { id: 'download' });
    }
  };

  const handleView = async (doc) => {
    setViewDoc(doc);
    setIsViewLoading(true);
    try {
      // 1. Fetch decrypted blob
      const url = await fetchDocumentForViewing(doc._id);
      setPdfUrl(url);
      refetchStats();
    } catch (err) {
      toast.error(err.message || 'Failed to load document preview');
      setViewDoc(null);
    } finally {
      setIsViewLoading(false);
    }
  };

  const closeViewer = () => {
    setViewDoc(null);
    if (pdfUrl) {
      URL.revokeObjectURL(pdfUrl);
      setPdfUrl(null);
    }
  };

  const columns = [
    { 
      key: 'title', 
      label: 'Document', 
      render: (val, row) => (
        <div>
          <div className="font-bold text-slate-900 flex items-center gap-2"><FileText size={16} className="text-emerald-600" />{val}</div>
          <div className="text-xs text-slate-500 line-clamp-1">{row.description || 'No description'}</div>
        </div>
      ) 
    },
    { key: 'category', label: 'Category', render: (val) => <Badge tone="info">{val}</Badge> },
    { key: 'created_at', label: 'Date Added', render: (val) => new Date(val).toLocaleDateString() }
  ];

  return (
    <div className="max-w-[1200px] mx-auto p-8 space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 flex items-center justify-center"><BookOpen size={24} className="text-emerald-700" /></div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Legal Library</h1>
            <p className="text-sm text-slate-500">Read and download official legal documents.</p>
          </div>
        </div>
        
        {isLawyerOrAdmin && (
          <div className="flex gap-2">
            <Link to="/app/legal-library/categories">
              <Button variant="ghost" className="border">Manage Categories</Button>
            </Link>
            <Button onClick={() => setIsUploadOpen(true)} className="bg-brand-500 hover:bg-brand-600 text-white shadow-sm">
              <Upload size={16} className="mr-2" /> Upload Document
            </Button>
          </div>
        )}
      </div>

      {/* Stats Row */}
      {isLawyerOrAdmin && stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center"><FileText size={20} /></div>
            <div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{isAdmin ? 'Total Documents' : 'My Uploads'}</div>
              <div className="text-xl font-extrabold text-slate-900">{stats.total_documents}</div>
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center"><Eye size={20} /></div>
            <div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Reads</div>
              <div className="text-xl font-extrabold text-slate-900">{stats.total_views}</div>
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center"><Download size={20} /></div>
            <div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Downloads</div>
              <div className="text-xl font-extrabold text-slate-900">{stats.total_downloads}</div>
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center"><Layers size={20} /></div>
            <div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Categories</div>
              <div className="text-xl font-extrabold text-slate-900">{stats.total_categories}</div>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-4 items-center">
        <Input placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} className="max-w-sm" />
        <select className="border rounded-xl p-2.5 text-sm bg-white" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="All">All Categories</option>
          {categories?.map(c => <option key={c._id} value={c.name}>{c.name}</option>)}
        </select>
      </div>

      {/* Table */}
      <SmartTable
        columns={columns}
        data={data?.items || []}
        isLoading={isLoading}
        emptyStateTitle="No documents found"
        emptyStateDescription="Upload a document to get started."
        renderActions={(row) => (
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => handleView(row)} className="text-blue-600 h-8 bg-blue-50 hover:bg-blue-100">
              <Eye size={14} className="mr-1" /> Read
            </Button>
            <Button variant="ghost" onClick={() => handleDownload(row._id, row.title)} className="text-brand-700 h-8">
              <Download size={14} className="mr-1" /> Download
            </Button>
            {isLawyerOrAdmin && (
              <Button variant="ghost" onClick={() => {
                if(window.confirm('Delete this document?')) deleteDoc.mutate(row._id);
              }} className="text-rose-600 h-8">
                <Trash2 size={14} />
              </Button>
            )}
          </div>
        )}
      />

      {isLawyerOrAdmin && (
        <UploadDocumentModal isOpen={isUploadOpen} onClose={() => setIsUploadOpen(false)} onSuccess={() => { setIsUploadOpen(false); refetch(); }} />
      )}

      {/* Inline PDF Viewer Modal */}
      <Modal open={!!viewDoc} onClose={closeViewer} title={viewDoc?.title || 'Document Viewer'} size="xl">
        <div className="w-full h-[75vh] bg-slate-100 rounded-lg overflow-hidden flex flex-col relative">
          {isViewLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/50 backdrop-blur-sm z-10">
              <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
          )}
          
          {pdfUrl ? (
            <iframe 
              src={pdfUrl} 
              title={viewDoc?.title}
              className="w-full h-full border-0"
            />
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-500">
              Failed to load preview.
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}