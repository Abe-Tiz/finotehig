import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ListChecks, Plus, Briefcase, CheckCircle2, DollarSign, X, Pencil, Send, CreditCard, Sparkles
} from 'lucide-react';
import {
  useOfferings, useCreateServiceRequest, useServiceStats,
} from '../../../hooks/queries/useServiceOfferingsQuery';
import { useCreatePaymentOrder } from '../../../hooks/queries/usePaymentsQuery';
import { usePaymentToggle } from '../../../hooks/queries/useSettingsQuery';
import { useMe } from '../../../hooks/queries/useUsersQuery';
import { AmountDisplay } from '../../../shared/components/money/AmountDisplay';
import { Button } from '../../../shared/components/ui/Button';
import { DataTable } from '../../../shared/components/table/DataTable';
import { useAuthStore } from '../../../store/authStore';
import { PricingBadge } from './components/PricingBadge';  
import toast from 'react-hot-toast';

/* ==================================================================
 * 1. RECURSIVE ID EXTRACTOR
 * ================================================================== */
function findIdDeep(obj) {
  if (!obj || typeof obj !== 'object') return null;
  if (obj._id) {
    if (typeof obj._id === 'object' && obj._id.$oid) return obj._id.$oid;
    return obj._id;
  }
  if (obj.id) return obj.id;
  if (obj.request_id) return obj.request_id;
  for (const key in obj) {
    if (typeof obj[key] === 'object') {
      const found = findIdDeep(obj[key]);
      if (found) return found;
    }
  }
  return null;
}

/* ==================================================================
 * 2. SUB-COMPONENTS
 * ================================================================== */
function OfferingCard({ offering, isLawyer, onRequest }) {
  const id = offering.id || offering._id;
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] p-6 flex flex-col justify-between h-full hover:shadow-[0_8px_20px_-6px_rgba(6,81,237,0.1)] transition-all">
      <div>
        <div className="flex justify-between items-start gap-4 mb-3">
          <h3 className="font-bold text-slate-900 text-lg leading-tight">{offering.title}</h3>
          <span className="text-[10px] font-bold uppercase tracking-wide bg-slate-100 text-slate-600 px-2 py-1 rounded-full shrink-0">
            {offering.pricing_type || 'Fixed'}
          </span>
        </div>
        <p className="text-sm text-slate-500 line-clamp-3 mb-4">{offering.description}</p>
      </div>

      <div className="mt-auto pt-4 border-t border-slate-100">
        <div className="flex items-end justify-between mb-4">
          <div className="flex flex-col gap-1">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Total Price</div>
            <PricingBadge offering={offering} />
          </div>
          <div className="text-right flex flex-col gap-1 pb-1">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Delivery</div>
            <div className="text-sm font-medium text-slate-700">{offering.lead_time_days || 3} Days</div>
          </div>
        </div>

        {isLawyer ? (
          <Link to={`/app/service-offerings/${id}`}>
            <Button variant="ghost" className="w-full border border-slate-200">Edit Offering</Button>
          </Link>
        ) : (
          <Button onClick={() => onRequest(offering)} className="w-full shadow-md bg-navy-900 hover:bg-navy-800 text-white">
            Request Service
          </Button>
        )}
      </div>
    </div>
  );
}

function RequestModal({ offering, onClose, onSubmit, isPending }) {
  const [requestData, setRequestData] = useState({
    requirements: '',
    terms_accepted: false,
    case_id: '',
  });

  const { data: toggleData } = usePaymentToggle();
  
  const isPilot = 
    toggleData?.pilot_mode === true || 
    toggleData?.global === false ||
    offering?.is_free_pilot === true || 
    offering?.price_minor === 0;

  const submit = (e) => {
    e.preventDefault();
    onSubmit(requestData);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <h3 className="text-lg font-bold text-slate-900">Request Service</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600" aria-label="Close">
            <X size={20} />
          </button>
        </div>
        
        <form onSubmit={submit} className="p-5 space-y-4">
          
          {isPilot && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex gap-3 items-start">
              <Sparkles size={18} className="text-amber-500 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-amber-800">Free Pilot Mode Active</div>
                <div className="text-xs text-amber-700 mt-0.5">
                  Payments are currently disabled platform-wide. You can request this service for free right now.
                </div>
              </div>
            </div>
          )}

          <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex items-center justify-between">
            <div className="font-bold text-slate-900 pr-2 leading-tight">{offering.title}</div>
            <div className="shrink-0">
              <PricingBadge offering={offering} />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Requirements</label>
            <textarea
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:ring-2 focus:ring-brand-500 outline-none min-h-[100px]"
              placeholder="Draft a 2-year SaaS agreement..."
              value={requestData.requirements}
              onChange={(e) => setRequestData({ ...requestData, requirements: e.target.value })}
              required
            />
          </div>

          <div className="flex items-start gap-2">
            <input
              type="checkbox"
              id="terms"
              className="mt-1 w-4 h-4 text-brand-700 rounded border-slate-300 focus:ring-brand-500"
              checked={requestData.terms_accepted}
              onChange={(e) => setRequestData({ ...requestData, terms_accepted: e.target.checked })}
              required
            />
            <label htmlFor="terms" className="text-sm text-slate-600 leading-tight">
              I accept the terms of service and agree to the {isPilot ? 'service' : 'payment'} terms.
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            
            <Button 
              type="submit" 
              disabled={isPending} 
              className={`shadow-md text-white ${
                isPilot ? 'bg-amber-500 hover:bg-amber-600' : 'bg-brand-500 hover:bg-brand-600'
              }`}
            >
              {isPending ? 'Processing...' : isPilot ? (
                <><Send size={16} className="mr-2" /> Request Free Service</>
              ) : (
                <><CreditCard size={16} className="mr-2" /> Submit & Pay</>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ==================================================================
 * 3. MAIN PAGE COMPONENT
 * ================================================================== */
export default function OfferingsBrowsePage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  
  const userType = String(user?.user_type || '').toLowerCase();
  const isLawyer = userType === 'lawyer' || (user?.roles || []).includes('lawyer');
  const requestIdFromUrl = searchParams.get('request');

  // ✅ GET THE LOGGED IN LAWYER ID
  const userId = user?.id || user?._id;

  // ✅ CRITICAL FIX: Pass `lawyer_id` to explicitly filter the backend response
  const { data, isLoading } = useOfferings({ 
    page: 1, 
    page_size: 100, 
    mine: isLawyer,
    lawyer_id: isLawyer ? userId : undefined 
  });
  
  const { data: stats } = useServiceStats({ enabled: isLawyer });
  const { data: me } = useMe();
  const { data: toggleData } = usePaymentToggle();
  
  const createRequest = useCreateServiceRequest();
  const createPaymentOrder = useCreatePaymentOrder();

  const [selectedOffering, setSelectedOffering] = useState(null);
  const items = data?.items ?? [];

  const isPilotMode = toggleData?.pilot_mode === true || toggleData?.global === false;

  useEffect(() => {
    if (requestIdFromUrl && items.length > 0) {
      const target = items.find(o => (o._id || o.id) === requestIdFromUrl);
      if (target) {
        setSelectedOffering(target);
      }
    }
  }, [requestIdFromUrl, items]);

  const handleCloseModal = () => {
    setSelectedOffering(null);
    if (requestIdFromUrl) {
      const newParams = new URLSearchParams(searchParams);
      newParams.delete('request');
      setSearchParams(newParams, { replace: true });
    }
  };

  const handleRequestSubmit = async (requestData) => {
    if (!requestData.terms_accepted) {
      toast.error('You must accept the terms of service.');
      return;
    }

    const isPilot = isPilotMode || (selectedOffering.price_minor === 0 || selectedOffering.is_free_pilot === true);

    try {
      const response = await createRequest.mutateAsync({
        offering_id: selectedOffering.id || selectedOffering._id,
        requirements: requestData.requirements,
        terms_accepted: requestData.terms_accepted,
        case_id: requestData.case_id || undefined,
        skipInvalidate: !isPilot,
      });

      const requestId = findIdDeep(response);

      if (!requestId) {
        alert(`Could not find ID. Response was:\n\n${JSON.stringify(response?.data || response, null, 2)}`);
        toast.error("Could not retrieve Service Request ID.");
        return;
      }

      if (isPilot) {
        toast.success('Request submitted successfully. The lawyer will be notified.');
        handleCloseModal();
        navigate('/app/service-offerings/requests/me');
        return;
      }

      const amountToPay = (selectedOffering.price_minor || 0) / 100;
      
      if (amountToPay <= 0) {
        toast.success('Request submitted successfully.');
        handleCloseModal();
        navigate('/app/service-offerings/requests/me');
        return;
      }

      const paymentPayload = {
        total_amount: amountToPay,
        currency: selectedOffering.currency || 'ETB',
        first_name: me?.first_name || me?.full_name?.split(' ')[0] || 'Customer',
        last_name: me?.last_name || me?.full_name?.split(' ')[1] || 'User',
        email: me?.email || 'customer@example.com',
        phone_number: me?.phone_number || '0900000000',
        order_reason: `Payment for service: ${selectedOffering.title}`,
        order_detail: {
          offering_id: selectedOffering.id || selectedOffering._id,
          request_id: requestId,
          description: selectedOffering.description
        },
        account_number: me?.phone_number || '0900000000',
        redirect_url: `${window.location.origin}/app/service-offerings/requests/me`,
        success_callback_url: `${import.meta.env.VITE_API_URL || window.location.origin}/api/v1/payments/webhook`,
        error_callback_url: `${import.meta.env.VITE_API_URL || window.location.origin}/api/v1/payments/webhook`,
        service_request_id: requestId,
        metadata: {
          service_request_id: requestId
        }
      };

      const paymentResponse = await createPaymentOrder.mutateAsync(paymentPayload);
      
      const baseUrl = paymentResponse?.addispay_response?.data?.checkout_url;
      const orderUuid = paymentResponse?.addispay_response?.data?.uuid || paymentResponse?.uuid;

      if (baseUrl && orderUuid) {
        toast.success('Redirecting to secure checkout...');
        window.location.href = `${baseUrl}/${orderUuid}`;
      } else {
        alert(`Missing URL or UUID in gateway response:\n\n${JSON.stringify(paymentResponse, null, 2)}`);
        toast.error('Failed to construct checkout URL from gateway.');
        handleCloseModal();
      }

    } catch (err) {
      console.error(err);
      if (err?.response?.status === 403 || err?.response?.data?.error?.code === 'payments_disabled') {
        toast.success('Request submitted successfully. Payments are currently disabled.');
        handleCloseModal();
        navigate('/app/service-offerings/requests/me');
        return;
      }
      toast.error(err?.response?.data?.error?.message || err?.message || 'Failed to process request');
    }
  };

  const columns = [
    {
      key: 'title',
      label: 'Offering',
      sortable: true,
      alwaysVisible: true,
      render: (o) => (
        <div className="font-semibold text-slate-900 leading-tight group-hover:text-brand-700 transition-colors">
          {o.title}
        </div>
      ),
    },
    {
      key: 'description',
      label: 'Description',
      sortable: false,
      render: (o) => (
        <p className="text-slate-500 line-clamp-1 max-w-[320px]">{o.description || '—'}</p>
      ),
    },
    {
      key: 'pricing_type',
      label: 'Pricing',
      sortable: true,
      render: (o) => (
        <span className="inline-flex items-center text-[10px] font-bold uppercase tracking-wide bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full">
          {o.pricing_type || 'Fixed'}
        </span>
      ),
    },
    {
      key: 'price_minor',
      label: 'Price',
      sortable: true,
      render: (o) => (
        <div className="shrink-0">
          <PricingBadge offering={o} />
        </div>
      ),
    },
    {
      key: 'lead_time_days',
      label: 'Delivery',
      sortable: true,
      render: (o) => <span className="text-slate-700">{o.lead_time_days || 3} days</span>,
    },
    {
      key: 'actions',
      label: 'Actions',
      alwaysVisible: true,
      align: 'right',
      render: (o) => (
        <div className="flex justify-end">
          {isLawyer ? (
            <Link
              to={`/app/service-offerings/${o.id || o._id}`}
              onClick={(e) => e.stopPropagation()}
            >
              <Button variant="ghost" className="border border-slate-200 h-8 px-3 text-xs">
                <Pencil size={13} className="mr-1.5" /> Edit
              </Button>
            </Link>
          ) : (
            <Button
              onClick={(e) => { e.stopPropagation(); setSelectedOffering(o); }}
              className="h-8 px-3 text-xs shadow-sm bg-navy-900 hover:bg-navy-800 text-white"
            >
              <Send size={13} className="mr-1.5" /> Request
            </Button>
          )}
        </div>
      ),
    },
  ];

  const filters = [
    {
      key: 'pricing_type',
      defaultValue: 'all',
      options: [
        { value: 'all', label: 'All Pricing Types' },
        { value: 'fixed', label: 'Fixed Price' },
        { value: 'hourly', label: 'Hourly Rate' },
        { value: 'variable', label: 'Variable / Custom' },
      ],
    },
  ];

  return (
    <div className="bg-slate-50 min-h-screen -m-4 sm:-m-6 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isLawyer ? 'My Service Offerings' : 'Legal Service Directory'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isLawyer
              ? 'Manage the packages clients can request.'
              : 'Find and request pre-packaged legal services.'}
          </p>
        </div>

        {isLawyer ? (
          <div className="flex gap-3">
            <Link to="/app/service-offerings/requests">
              <Button variant="ghost" className="border border-slate-200 bg-white">
                <ListChecks size={16} className="mr-2" /> Manage Requests
              </Button>
            </Link>
            <Link to="/app/service-offerings/new">
              <Button className="bg-brand-500 hover:bg-brand-600 text-white shadow-sm">
                <Plus size={16} className="mr-2" /> New Offering
              </Button>
            </Link>
          </div>
        ) : (
          <Link to="/app/service-offerings/requests/me">
            <Button variant="ghost" className="border border-slate-200 bg-white">
              <ListChecks size={16} className="mr-2" /> My Requests
            </Button>
          </Link>
        )}
      </div>

      {isLawyer && stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { label: 'Active Offerings', value: stats.total_offerings, icon: Briefcase, color: 'blue' },
            { label: 'Completed Jobs', value: stats.accepted_requests, icon: CheckCircle2, color: 'emerald' },
            {
              label: 'Total Revenue',
              value: <AmountDisplay amountMinor={stats.total_revenue_minor} currency="ETB" />,
              icon: DollarSign,
              color: 'indigo',
            },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
              <div className={`w-10 h-10 rounded-xl bg-${color}-50 text-${color}-600 flex items-center justify-center`}>
                <Icon size={20} />
              </div>
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</div>
                <div className="text-xl font-extrabold text-slate-900">{value}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      <DataTable
        data={items}
        columns={columns}
        searchKeys={['title', 'description']}
        searchPlaceholder="Search offerings..."
        filters={filters}
        isLoading={isLoading}
        emptyState={{
          title: 'No offerings found',
          description: isLawyer 
            ? 'You have not created any offerings yet. Click "New Offering" to start.'
            : 'Try adjusting your search or filters.',
        }}
        defaultPageSize={10}
        pageSizeOptions={[6, 10, 25, 50]}
        defaultSort={{ key: 'title', dir: 'asc' }}
        renderGrid={(o) => (
          <OfferingCard
            offering={o}
            isLawyer={isLawyer}
            onRequest={setSelectedOffering}
          />
        )}
        defaultView="table"
        onRowClick={isLawyer ? undefined : (row) => setSelectedOffering(row)}
      />

      {selectedOffering && (
        <RequestModal
          offering={selectedOffering}
          onClose={handleCloseModal}
          onSubmit={handleRequestSubmit}
          isPending={createRequest.isPending || createPaymentOrder.isPending}
        />
      )}
    </div>
  );
}
