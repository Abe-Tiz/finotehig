import { useState } from 'react';
import { 
  Award, Plus, Edit, ShieldCheck, Star, Briefcase, 
  ThumbsUp, TrendingUp, X, Save, Info, AlertTriangle,
  HelpCircle, ChevronDown
} from 'lucide-react';
import { useAdminLoyaltyTiers, useUpsertTier } from '../../../hooks/queries/useLoyaltyQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { Badge } from '../../../shared/components/ui/Badge';
import { Modal } from '../../../shared/components/ui/Modal';

export default function AdminLoyaltyTiersPage() {
  const { data: tiers, isLoading } = useAdminLoyaltyTiers();
  const upsertTier = useUpsertTier();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTier, setEditingTier] = useState(null);
  const [formError, setFormError] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    target_role: 'lawyer',
    min_score: 0,
    max_score: 1000,
    min_jobs: 0,
    min_success_rate: 0,
    search_boost: 0,
    benefitsJson: '{\n  "support": "Standard"\n}'
  });

  const openCreateModal = () => {
    setEditingTier(null);
    setFormError(null);
    setFormData({
      name: '', target_role: 'lawyer', min_score: 0, max_score: 1000,
      min_jobs: 0, min_success_rate: 0, search_boost: 0,
      benefitsJson: '{\n  "support": "Standard"\n}'
    });
    setIsModalOpen(true);
  };

  const openEditModal = (tier) => {
    setEditingTier(tier);
    setFormError(null);
    setFormData({
      name: tier.name,
      target_role: tier.target_role,
      min_score: tier.min_score,
      max_score: tier.max_score,
      min_jobs: tier.min_jobs || 0,
      min_success_rate: tier.min_success_rate || 0,
      search_boost: tier.search_boost || 0,
      benefitsJson: JSON.stringify(tier.benefits || {}, null, 2)
    });
    setIsModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    setFormError(null);
    let parsedBenefits = {};
    try {
      parsedBenefits = JSON.parse(formData.benefitsJson);
    } catch (err) {
      return setFormError("Invalid JSON in Benefits field. Please check your syntax.");
    }

    // ✅ Explicitly map payload to avoid sending benefitsJson to backend
    const payload = {
      name: formData.name,
      target_role: formData.target_role,
      min_score: Number(formData.min_score),
      max_score: Number(formData.max_score),
      min_jobs: Number(formData.min_jobs),
      min_success_rate: Number(formData.min_success_rate),
      search_boost: Number(formData.search_boost),
      benefits: parsedBenefits
    };

    upsertTier.mutate(payload, {
      onSuccess: () => setIsModalOpen(false),
      onError: (err) => {
        const resData = err?.response?.data;
        if (resData?.error?.details) {
          const key = Object.keys(resData.error.details)[0];
          setFormError(`${key}: ${resData.error.details[key][0]}`);
        } else if (resData?.error?.message) {
          setFormError(resData.error.message);
        } else {
          setFormError(err?.message || 'Failed to save tier');
        }
      }
    });
  };

  if (isLoading) return <div className="p-8"><Skeleton className="h-64 rounded-2xl" /></div>;

  const lawyerTiers = tiers?.filter(t => t.target_role === 'lawyer').sort((a,b) => a.min_score - b.min_score) || [];
  const customerTiers = tiers?.filter(t => t.target_role === 'customer').sort((a,b) => a.min_score - b.min_score) || [];

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Loyalty Tier Configuration</h1>
          <p className="text-sm text-slate-500 mt-1">Manage Upwork-style tiers, scoring thresholds, and requirements.</p>
        </div>
        <Button onClick={openCreateModal} className="bg-brand-500 hover:bg-brand-600 text-white shadow-md">
          <Plus size={16} className="mr-2" /> Create New Tier
        </Button>
      </div>

      {/* ✅ Expandable Admin Guide (Like the Screenshot) */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <details className="group">
          <summary className="flex items-center justify-between p-5 cursor-pointer bg-white hover:bg-slate-50 transition-colors select-none">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <HelpCircle size={20} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">How to create a new tier (Sample & Guide)</h2>
                <p className="text-xs text-slate-500 mt-0.5">Understand the fields required to configure a new tier correctly.</p>
              </div>
            </div>
            <ChevronDown size={20} className="text-slate-400 group-open:rotate-180 transition-transform" />
          </summary>
          
          <div className="p-6 border-t border-slate-100 bg-slate-50/50 space-y-6 text-sm text-slate-700">
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="font-bold text-slate-900 mb-2">Field Definitions</h3>
                <ul className="space-y-2 list-disc list-inside">
                  <li><b>Name:</b> The label users see (e.g., "Top Rated").</li>
                  <li><b>Target Role:</b> Whether this applies to Lawyers or Customers.</li>
                  <li><b>Min/Max Score:</b> The score range to unlock this tier. <b>Cannot overlap</b> with other tiers.</li>
                  <li><b>Min Completed Jobs:</b> Strict requirement. User must finish X jobs.</li>
                  <li><b>Min Success Rate:</b> Strict requirement. Must maintain X% success rate.</li>
                  <li><b>Search Boost:</b> Decimal between <code>0.0</code> and <code>1.0</code>. (e.g., <code>0.25</code> = 25% boost in search).</li>
                  <li><b>Benefits (JSON):</b> Custom tags shown on the profile.</li>
                </ul>
              </div>
              
              <div>
                <h3 className="font-bold text-slate-900 mb-2 flex items-center justify-between">
                  Sample Tier JSON (Copy/Paste)
                </h3>
                <pre className="bg-slate-900 text-slate-100 p-4 rounded-xl text-xs overflow-x-auto">
{`{
  "name": "Rising Talent",
  "target_role": "lawyer",
  "min_score": 0,
  "max_score": 1000,
  "min_jobs": 0,
  "min_success_rate": 0,
  "search_boost": 0,
  "benefits": {
    "profile_badge": "Rising Talent",
    "support": "Standard"
  }
}`}
                </pre>
                <p className="text-xs text-slate-500 mt-2">
                  💡 Note: If "Rising Talent" ends at 1000, the next tier (e.g., "Established") must start at 1001.
                </p>
              </div>
            </div>

          </div>
        </details>
      </div>

      {/* Lawyer Tiers */}
      <div>
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 mb-4">
          <Briefcase size={20} className="text-blue-600" /> Lawyer Tiers
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {lawyerTiers.map(tier => (
            <TierCard key={tier._id} tier={tier} onEdit={() => openEditModal(tier)} />
          ))}
        </div>
      </div>

      {/* Customer Tiers */}
      <div>
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 mb-4 mt-8">
          <Star size={20} className="text-amber-500" /> Customer Tiers
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {customerTiers.map(tier => (
            <TierCard key={tier._id} tier={tier} onEdit={() => openEditModal(tier)} />
          ))}
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Modal open={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingTier ? 'Edit Tier' : 'Create Tier'}>
        <form onSubmit={handleSave} className="space-y-4">
          
          {formError && (
            <div className="bg-rose-50 text-rose-700 p-3 rounded-lg border border-rose-200 flex items-start gap-2 text-sm">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <p>{formError}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Tier Name</label>
              <Input required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="e.g., Top Rated" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Target Role</label>
              <select 
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                value={formData.target_role} onChange={e => setFormData({...formData, target_role: e.target.value})}
              >
                <option value="lawyer">Lawyer</option>
                <option value="customer">Customer</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Min Score</label>
              <Input type="number" required value={formData.min_score} onChange={e => setFormData({...formData, min_score: e.target.value})} />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Max Score</label>
              <Input type="number" required value={formData.max_score} onChange={e => setFormData({...formData, max_score: e.target.value})} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Min Completed Jobs</label>
              <Input type="number" required value={formData.min_jobs} onChange={e => setFormData({...formData, min_jobs: e.target.value})} />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Min Success Rate (%)</label>
              <Input type="number" required value={formData.min_success_rate} onChange={e => setFormData({...formData, min_success_rate: e.target.value})} />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-500 mb-1 block">Search Boost (0.0 to 1.0)</label>
            <Input type="number" step="0.01" min="0" max="1" required value={formData.search_boost} onChange={e => setFormData({...formData, search_boost: e.target.value})} />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-500 mb-1 block">Benefits (JSON Format)</label>
            <textarea 
              className="w-full border border-slate-200 rounded-lg p-3 text-sm font-mono focus:ring-2 focus:ring-brand-500 outline-none min-h-[120px]"
              value={formData.benefitsJson} 
              onChange={e => setFormData({...formData, benefitsJson: e.target.value})} 
            />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
            <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={upsertTier.isPending} className="bg-brand-500 text-white">
              <Save size={16} className="mr-2" /> {upsertTier.isPending ? 'Saving...' : 'Save Tier'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* --- Reusable Sub-Component for the Tier Card --- */
function TierCard({ tier, onEdit }) {
  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow relative">
      <button onClick={onEdit} className="absolute top-4 right-4 p-2 text-slate-400 hover:text-brand-700 hover:bg-brand-50 rounded-lg transition-colors">
        <Edit size={16} />
      </button>
      
      <div className="flex items-center gap-2 mb-3">
        <h3 className="text-lg font-bold text-slate-900">{tier.name}</h3>
        <Badge className="bg-slate-100 text-slate-600 uppercase text-[10px]">{tier.target_role}</Badge>
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex justify-between border-b border-slate-100 pb-1">
          <span className="text-slate-500">Score Range:</span>
          <span className="font-bold">{tier.min_score} - {tier.max_score}</span>
        </div>
        <div className="flex justify-between border-b border-slate-100 pb-1">
          <span className="text-slate-500">Min Jobs / Success:</span>
          <span className="font-bold flex items-center gap-1">
            <Briefcase size={12} /> {tier.min_jobs || 0} / <ThumbsUp size={12} /> {tier.min_success_rate || 0}%
          </span>
        </div>
        <div className="flex justify-between border-b border-slate-100 pb-1">
          <span className="text-slate-500">Search Boost:</span>
          <span className="font-bold text-emerald-600 flex items-center gap-1">
            <TrendingUp size={14} /> +{(tier.search_boost || 0) * 100}%
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {Object.entries(tier.benefits || {}).map(([key, val]) => (
          <span key={key} className="text-[10px] bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-md text-slate-600 capitalize">
            {key.replace(/_/g, ' ')}: <b>{val}</b>
          </span>
        ))}
      </div>
    </div>
  );
}