import { useState } from 'react';
import { UploadCloud } from 'lucide-react';
import toast from 'react-hot-toast';
import { useUploadDocument, useLegalCategories } from '../../../../hooks/queries/useLegalDocumentsQuery';
import { Modal } from '../../../../shared/components/ui/Modal';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';

export function UploadDocumentModal({ isOpen, onClose, onSuccess }) {
  const [form, setForm] = useState({ title: '', category: '', description: '' });
  const [file, setFile] = useState(null);
  const uploadMutation = useUploadDocument();
  
  // ★ FIX: Fetch categories dynamically instead of hardcoding
  const { data: categories } = useLegalCategories();

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return toast.error('Please select a file.');
    if (!form.title || !form.category) return toast.error('Title and Category are required.');

    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', form.title);
    formData.append('category', form.category);
    formData.append('description', form.description);

    uploadMutation.mutate(formData, {
      onSuccess: () => { toast.success('Uploaded successfully!'); onSuccess(); },
      onError: (err) => toast.error(err?.response?.data?.error?.message || 'Upload failed.')
    });
  };

  return (
    <Modal open={isOpen} onClose={onClose} title="Upload Legal Document" size="md">
      <form onSubmit={handleUpload} className="space-y-4">
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-1">Title</label>
          <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. 1995 Constitution" required />
        </div>
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-1">Category</label>
          <select className="w-full rounded-xl border border-slate-200 p-2.5 text-sm" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} required>
            <option value="">Select a category...</option>
            {categories?.map(c => <option key={c._id} value={c.name}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-1">Description (Optional)</label>
          <textarea className="w-full rounded-xl border border-slate-200 p-3 text-sm min-h-[80px]" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
        </div>
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-1">File (PDF, DOCX)</label>
          <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 flex flex-col items-center justify-center text-center relative hover:bg-slate-50">
            <UploadCloud size={32} className="text-slate-400 mb-2" />
            <div className="text-sm font-medium">{file ? file.name : "Click to browse"}</div>
            <input type="file" accept=".pdf,.doc,.docx" onChange={e => setFile(e.target.files[0])} className="absolute inset-0 opacity-0 cursor-pointer" />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={uploadMutation.isPending} className="bg-brand-500 text-white">
            {uploadMutation.isPending ? 'Uploading...' : 'Upload Document'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}