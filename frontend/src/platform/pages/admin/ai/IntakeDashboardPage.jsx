import { useNavigate } from 'react-router-dom';
import { 
  ShieldCheck, ArrowRight, User, Clock, FileText, 
  CheckCircle2, AlertCircle, Inbox, TrendingUp, Search, Filter
} from 'lucide-react';
import { useMyServiceRequests } from '../../../../hooks/queries/useServiceOfferingsQuery';
import { Button } from '../../../../shared/components/ui/Button';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';
import { Badge } from '../../../../shared/components/ui/Badge';
import { ModuleGuard } from '../../../../shared/ai/ModuleGuard';

export default function IntakeDashboardPage() {
  const navigate = useNavigate();
  const { data, isLoading } = useMyServiceRequests();

  // Filter for requests that actually need screening
  const allRequests = data?.items || [];
  const pendingRequests = allRequests.filter(
    (r) => ['requested', 'pending', 'accepted'].includes(String(r.status).toLowerCase())
  );

  // Dashboard Metrics
  const totalPending = pendingRequests.filter(r => ['requested', 'pending'].includes(String(r.status).toLowerCase())).length;
  const totalAccepted = pendingRequests.filter(r => String(r.status).toLowerCase() === 'accepted').length;
  const totalRequiresAction = totalPending + totalAccepted;

  return (
    <ModuleGuard moduleKey="intake_screening">
      <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-8">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-brand-50 flex items-center justify-center shrink-0">
              <ShieldCheck className="text-brand-700" size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Intake Screening Dashboard</h1>
              <p className="text-sm text-slate-500 mt-1">
                Review new client inquiries, assess risk, and accept or decline cases.
              </p>
            </div>
          </div>
          <Button onClick={() => navigate('/app/service-offerings/requests')} variant="ghost" className="border border-slate-200 bg-white shadow-sm">
            View All Requests
          </Button>
        </div>

        {/* KPI Metrics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Inbox size={22} />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Awaiting Review</div>
              <div className="text-2xl font-extrabold text-slate-900">{totalPending}</div>
            </div>
          </div>
          
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <CheckCircle2 size={22} />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Accepted (Unscreened)</div>
              <div className="text-2xl font-extrabold text-slate-900">{totalAccepted}</div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-brand-500 to-brand-600 p-5 rounded-2xl shadow-md flex items-center gap-4 text-white">
            <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center shrink-0">
              <TrendingUp size={22} />
            </div>
            <div>
              <div className="text-xs font-bold text-brand-100 uppercase tracking-wider mb-1">Total Action Required</div>
              <div className="text-2xl font-extrabold">{totalRequiresAction}</div>
            </div>
          </div>
        </div>

        {/* Info Banner */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-start gap-3">
          <AlertCircle className="text-slate-400 mt-0.5" size={18} />
          <div>
            <p className="text-sm text-slate-700 font-medium">
              <b>Why use AI Screening?</b> Don't waste hours on bad leads. Before you accept a client, run their request through the AI to instantly detect red flags, assess urgency, and ensure they fit your practice areas.
            </p>
          </div>
        </div>

        {/* Content Area */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-64 rounded-2xl" />)}
          </div>
        ) : pendingRequests.length === 0 ? (
          <div className="text-center py-24 bg-white rounded-3xl border border-dashed border-slate-200 shadow-sm">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="text-slate-300" size={32} />
            </div>
            <h3 className="text-xl font-bold text-slate-800">You're all caught up!</h3>
            <p className="text-sm text-slate-500 mt-2 max-w-sm mx-auto">
              There are no pending or accepted client requests that require intake screening right now.
            </p>
            <Button onClick={() => navigate('/app/service-offerings')} className="mt-6 bg-brand-50 text-brand-700 hover:bg-brand-100 border border-brand-200">
              Browse Service Offerings
            </Button>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">Requests to Screen</h2>
              <span className="text-sm font-medium text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
                {pendingRequests.length} total
              </span>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {pendingRequests.map((req) => {
                const isAccepted = String(req.status).toLowerCase() === 'accepted';
                
                return (
                  <div 
                    key={req._id} 
                    className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-lg hover:border-brand-300 transition-all flex flex-col group"
                  >
                    {/* Card Header */}
                    <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200">
                          <User size={18} className="text-slate-500" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-slate-900 truncate" title={req.offering_title}>
                            {req.offering_title || 'Legal Service Request'}
                          </h3>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            Client: <span className="font-medium text-slate-700">{req.customer_name || 'Unknown'}</span>
                          </p>
                        </div>
                      </div>
                      
                      {isAccepted ? (
                        <Badge tone="info" className="bg-blue-50 text-blue-700 border-blue-200 shrink-0">
                          <CheckCircle2 size={12} className="mr-1" /> Accepted
                        </Badge>
                      ) : (
                        <Badge tone="warning" className="bg-amber-50 text-amber-700 border-amber-200 shrink-0">
                          <Clock size={12} className="mr-1" /> Pending
                        </Badge>
                      )}
                    </div>

                    {/* Card Body */}
                    <div className="p-5 flex-1 flex flex-col">
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Client Requirements</div>
                      <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100 flex-1">
                        {req.requirements || 'No specific requirements provided by the client.'}
                      </p>
                      
                      <div className="mt-4 flex items-center gap-4 text-xs text-slate-400">
                        <span className="flex items-center gap-1">
                          <FileText size={14} /> ID: {String(req._id).slice(-6)}
                        </span>
                        {req.created_at && (
                          <span>• {new Date(req.created_at).toLocaleDateString()}</span>
                        )}
                      </div>
                    </div>

                    {/* Card Footer */}
                    <div className="p-4 border-t border-slate-100 bg-slate-50/50 rounded-b-2xl">
                      <Button 
                        onClick={() => navigate(`/app/ai/intake/${req._id}`)}
                        className="w-full bg-brand-500 hover:bg-brand-600 text-white shadow-sm flex items-center justify-center"
                      >
                        <ShieldCheck size={16} className="mr-2" />
                        Run AI Screening
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </ModuleGuard>
  );
}