import { useState } from 'react';
import toast from 'react-hot-toast';
import { useCreateServiceRequest } from '../../../hooks/queries/useServiceOfferingsQuery';
import { Modal } from '../../../shared/components/ui/Modal';
import { Button } from '../../../shared/components/ui/Button';
import { TermsAcceptCheckbox } from './components/TermsAcceptCheckbox';

export function RequestServiceDialog({ offering, onClose }) {
  const createRequest = useCreateServiceRequest();
  const [requirements, setRequirements] = useState('');
  const [terms, setTerms] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!terms) return toast.error('You must accept the terms.');

    try {
      await createRequest.mutateAsync({
        offering_id: offering.id || offering._id,
        requirements,
        terms_accepted: terms
      });
      toast.success('Request submitted successfully!');
      onClose();
      setRequirements('');
      setTerms(false);
    } catch (err) {
      toast.error('Failed to submit request');
    }
  };

  if (!offering) return null;

  return (
    <Modal isOpen={!!offering} onClose={onClose} title="Request Service">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
          <div className="font-bold text-slate-900">{offering.title}</div>
          <div className="text-sm text-slate-500 mt-1">{offering.description}</div>
        </div>
        
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-1">Case Details & Requirements</label>
          <textarea 
            className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:ring-2 focus:ring-brand-500 outline-none min-h-[120px]"
            placeholder="Describe your specific legal situation so the lawyer can assess if they can help..."
            value={requirements}
            onChange={(e) => setRequirements(e.target.value)}
            required
          />
        </div>

        <TermsAcceptCheckbox checked={terms} onChange={(e) => setTerms(e.target.checked)} />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={createRequest.isPending} className="bg-brand-500 hover:bg-brand-600 text-white">
            {createRequest.isPending ? 'Sending...' : 'Submit Request'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}