import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { UploadCloud, X, FileText, CheckCircle } from 'lucide-react';
import { api } from '../../../api/client';

export function FileDropzone({
  label,
  value,
  onUploaded,
  accept = 'image/*,application/pdf',
  endpoint = '/documents/upload',
}) {
  const [uploading, setUploading] = useState(false);
  const [localPreview, setLocalPreview] = useState(null);
  const [fileName, setFileName] = useState('');
  const [isPdf, setIsPdf] = useState(false);

  useEffect(() => {
    if (!value) {
      if (localPreview) URL.revokeObjectURL(localPreview);
      setLocalPreview(null);
      setFileName('');
      setIsPdf(false);
    }
  }, [value]);

  const onFile = async (file) => {
    if (!file) return;

    const isPdfType = file.type === 'application/pdf' || file.name?.toLowerCase().endsWith('.pdf');
    setIsPdf(isPdfType);
    setFileName(file.name);

    if (!isPdfType) {
      const blobUrl = URL.createObjectURL(file);
      setLocalPreview(blobUrl);
    } else {
      setLocalPreview(null);
    }

    const fd = new FormData();
    fd.append('file', file);
    setUploading(true);
    try {
      const res = await api.post(endpoint, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url =
        res?.data?.data?.url ||
        res?.data?.data?.storage_url ||
        res?.data?.data?.file_url;
      if (!url) throw new Error('Upload succeeded but no URL returned');
      onUploaded(url);
      toast.success('Document uploaded');
    } catch (err) {
      toast.error(err?.message || 'Upload failed');
      setLocalPreview(null);
      setFileName('');
    } finally {
      setUploading(false);
    }
  };

  const handleClear = () => {
    if (localPreview) URL.revokeObjectURL(localPreview);
    setLocalPreview(null);
    setFileName('');
    setIsPdf(false);
    onUploaded('');
  };

  return (
    <div>
      <div className="label font-medium text-xs text-ink-700 mb-1">{label}</div>
      {value || localPreview ? (
        <div className="relative rounded-lg border border-slate-200 overflow-hidden bg-slate-50 flex items-center justify-center min-h-[8rem] p-2">
          {isPdf ? (
            <div className="flex flex-col items-center justify-center p-3 text-center space-y-1">
              <FileText size={32} className="text-rose-500" />
              <span className="text-xs font-semibold text-navy-900 truncate max-w-[180px]">
                {fileName || 'PDF Document'}
              </span>
              <span className="text-[10px] text-emerald-600 flex items-center gap-1 font-medium">
                <CheckCircle size={10} /> Ready for review
              </span>
            </div>
          ) : (
            <img
              src={localPreview || (value?.startsWith('http') ? value : '/placeholder.svg')}
              alt={label}
              className="w-full h-32 object-contain rounded-md"
              onError={(e) => {
                e.target.onerror = null;
                e.target.style.display = 'none';
              }}
            />
          )}
          <button
            type="button"
            onClick={handleClear}
            className="absolute top-1.5 right-1.5 p-1 bg-white/90 hover:bg-rose-50 text-slate-500 hover:text-rose-600 rounded-full shadow-sm border border-slate-200 transition-colors"
            title="Remove document"
          >
            <X size={14} />
          </button>
        </div>
      ) : (
        <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-slate-200 hover:border-brand-500 rounded-lg cursor-pointer bg-slate-50/50 hover:bg-brand-50/30 transition-all">
          <UploadCloud size={24} className={uploading ? 'text-brand-700 animate-bounce' : 'text-slate-400'} />
          <span className="text-xs text-ink-600 font-medium mt-1.5">
            {uploading ? 'Uploading document…' : 'Click or drop scan'}
          </span>
          <span className="text-[10px] text-ink-500 mt-0.5">PDF, PNG, JPG (max 10MB)</span>
          <input
            type="file"
            accept={accept}
            className="hidden"
            disabled={uploading}
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </label>
      )}
    </div>
  );
}