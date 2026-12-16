import { Modal } from '../../../../shared/components/ui/Modal';
import { Button } from '../../../../shared/components/ui/Button';

export function ReplyDialog({ open, onClose, rating, text, onTextChange, onSubmit, loading }) {
  if (!rating) return null;
  
  return (
    <Modal open={open} onClose={onClose} title="Reply to Review" size="md">
      <div className="space-y-4">
        {/* Original Review Context */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <div className="font-bold text-slate-900">{rating.rater_name || 'Verified Client'}</div>
            <div className="flex text-amber-400">
              {'★'.repeat(rating.overall_score || 0)}
              {'☆'.repeat(5 - (rating.overall_score || 0))}
            </div>
          </div>
          <p className="text-sm text-slate-600 italic">"{rating.review_text}"</p>
        </div>

        {/* Reply Input */}
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-1">Your Response</label>
          <textarea 
            className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:ring-2 focus:ring-brand-500 outline-none transition-all min-h-[120px]"
            placeholder="Thank the client or address their feedback professionally..."
            value={text} 
            onChange={(e) => onTextChange(e.target.value)} 
          />
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button 
            onClick={onSubmit} 
            disabled={!text.trim() || loading}
            className="bg-brand-500 hover:bg-brand-600 text-white"
          >
            {loading ? 'Posting...' : 'Post Reply'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}