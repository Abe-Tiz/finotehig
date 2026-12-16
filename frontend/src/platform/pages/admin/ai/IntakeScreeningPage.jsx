import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ShieldCheck, AlertTriangle, CheckCircle2, XCircle, 
  HelpCircle, Loader2, ArrowLeft, Scale, Target, Clock, 
  AlertOctagon, Search, Info, FileText, CheckSquare
} from 'lucide-react';
import { useScreenRequest } from '../../../../hooks/queries/useAIIntake';
import { useUpdateRequestStatus } from '../../../../hooks/queries/useServiceOfferingsQuery'; // ✅ Added
import { ModuleGuard } from '../../../../shared/ai/ModuleGuard';
import { Button } from '../../../../shared/components/ui/Button';
import { Badge } from '../../../../shared/components/ui/Badge';
import { Input } from '../../../../shared/components/ui/Input';
import toast from 'react-hot-toast';

export default function IntakeScreeningPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [requestId, setRequestId] = useState(id && id !== 'undefined' ? id : '');
  
  useEffect(() => {
    if (id && id !== 'undefined') setRequestId(id);
  }, [id]);

  const screen = useScreenRequest();
  const result = screen.data;

  // ✅ Initialize the mutation to update the request status
  const updateStatus = useUpdateRequestStatus();

  const handleRun = () => {
    if (!requestId.trim() || requestId === 'undefined') {
      return toast.error('Please enter a valid Request ID');
    }
    screen.mutate(requestId.trim());
  };

  // ✅ Action handler for Accept, Ask More, Decline
  const handleAction = (status, defaultReason) => {
    if (!requestId) return;
    
    let reason = defaultReason;
    
    // If declining, you might want to ask for a reason via prompt
    if (status === 'rejected') {
      const userReason = window.prompt("Please provide a reason for declining (optional):", defaultReason);
      if (userReason === null) return; // User clicked Cancel
      reason = userReason || defaultReason;
    }

    updateStatus.mutate(
      { id: requestId, status, reason },
      {
        onSuccess: () => {
          toast.success(`Request successfully marked as ${status.replace('_', ' ')}`);
          // Optionally navigate back to the requests list
          // navigate('/app/service-offerings/requests'); 
        },
        onError: (err) => {
          toast.error(err?.response?.data?.error?.message || 'Failed to update request status');
        }
      }
    );
  };

  const getFitColor = (score) => {
    if (score >= 80) return "text-emerald-600 border-emerald-200 bg-emerald-50";
    if (score >= 50) return "text-amber-600 border-amber-200 bg-amber-50";
    return "text-rose-600 border-rose-200 bg-rose-50";
  };

  const getUrgencyColor = (urgency) => {
    const u = String(urgency).toLowerCase();
    if (u === 'high') return "bg-rose-100 text-rose-700 border-rose-200";
    if (u === 'medium') return "bg-amber-100 text-amber-700 border-amber-200";
    return "bg-blue-100 text-blue-700 border-blue-200";
  };

  return (
    <ModuleGuard moduleKey="intake_screening">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => navigate(-1)} className="h-8 w-8 p-0 rounded-full border border-slate-200">
            <ArrowLeft size={16} />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="text-brand-700" /> Intake Screening
            </h1>
            <p className="text-sm text-slate-500">AI-assisted client viability and fit assessment.</p>
          </div>
        </div>

        {/* Benefits Card */}
        <div className="bg-brand-50 border border-brand-100 rounded-2xl p-5 flex flex-col md:flex-row gap-6 items-start">
          <div className="flex-1 space-y-2">
            <h2 className="text-sm font-bold text-brand-900 flex items-center gap-2">
              <Target size={16} /> Why use AI Intake Screening?
            </h2>
            <p className="text-sm text-brand-800 leading-relaxed">
              Stop wasting time on bad leads. This tool instantly analyzes a client's request against your specific practice areas. It detects hidden <b>red flags</b>, assesses the <b>urgency</b> of the case, and tells you if you should <b>Accept, Reject, or Ask for More Info</b> before you even speak to them.
            </p>
          </div>
          <div className="flex-1 space-y-2 bg-white/60 p-4 rounded-xl border border-brand-100">
            <h2 className="text-sm font-bold text-brand-900 flex items-center gap-2">
              <Info size={16} /> What is a "Request ID"?
            </h2>
            <p className="text-sm text-brand-800 leading-relaxed">
              When a client requests a service, the system generates a unique <b>24-character code</b> (e.g., <code className="bg-brand-100 px-1 rounded text-xs">6ae0a9d1ca2e361ff6df1915</code>). 
              You can find this ID by going to <b>Service Offerings &rarr; Client Requests</b> in your sidebar.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* LEFT PANEL */}
          <div className="lg:col-span-1 space-y-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">Client Request</h2>
              
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 mb-1 flex items-center justify-between">
                    <span>Request ID</span>
                    <span className="text-[10px] text-brand-700 font-normal">Required</span>
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <Input 
                      value={requestId}
                      onChange={(e) => setRequestId(e.target.value)}
                      placeholder="Paste 24-character ID..."
                      className="pl-9 font-mono text-sm border-slate-300 focus:border-brand-500"
                      disabled={screen.isPending || updateStatus.isPending}
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1.5 flex items-center gap-1">
                    <FileText size={12} /> Found in "Client Requests" menu.
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <div className="text-xs text-slate-400">Subject</div>
                  <div className="font-semibold text-slate-900">Legal Service Request</div>
                </div>
              </div>
            </div>

            {!result && !screen.isPending && (
              <Button 
                onClick={handleRun} 
                disabled={!requestId || requestId === 'undefined'}
                className="w-full h-12 bg-brand-500 hover:bg-brand-600 text-white shadow-md text-base"
              >
                <Scale className="mr-2" size={18} /> Run AI Screening
              </Button>
            )}
          </div>

          {/* RIGHT PANEL */}
          <div className="lg:col-span-2">
            {screen.isPending ? (
              <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center justify-center h-full min-h-[300px]">
                <Loader2 className="animate-spin text-brand-700 mb-4" size={32} />
                <h3 className="text-lg font-bold text-slate-800">Analyzing Client Viability...</h3>
                <p className="text-sm text-slate-500 mt-2 text-center max-w-md">
                  Comparing the request against your practice areas, checking for red flags, and assessing urgency.
                </p>
              </div>
            ) : screen.isError ? (
              <div className="bg-rose-50 p-6 rounded-2xl border border-rose-200 flex items-start gap-3">
                <AlertTriangle className="text-rose-600 shrink-0" />
                <div>
                  <h3 className="font-bold text-rose-900">Screening Failed</h3>
                  <p className="text-sm text-rose-700 mt-1">
                    {screen.error?.response?.data?.error?.message || screen.error?.message || 'Failed to analyze request.'}
                  </p>
                  <Button variant="ghost" onClick={handleRun} className="mt-4 border border-rose-300 text-rose-700">
                    Try Again
                  </Button>
                </div>
              </div>
            ) : result ? (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-4">
                {/* Score Header */}
                <div className="p-6 border-b border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className={`w-16 h-16 rounded-full border-4 flex items-center justify-center font-extrabold text-xl ${getFitColor(result.fit_score)}`}>
                      {result.fit_score}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-400 uppercase">Fit Score</div>
                      <div className="text-lg font-bold text-slate-900">{result.suggested_action?.replace('_', ' ').toUpperCase() || 'REVIEW'}</div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-400 uppercase mr-2">Urgency:</span>
                    <Badge className={getUrgencyColor(result.urgency)}>
                      <Clock size={12} className="mr-1 inline" /> {result.urgency}
                    </Badge>
                  </div>
                </div>

                <div className="p-6 space-y-6">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-2">
                      <Target size={16} className="text-brand-700" /> Screening Rationale
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                      {result.reason}
                    </p>
                  </div>

                  {result.red_flags?.length > 0 && (
                    <div>
                      <h3 className="text-sm font-bold text-rose-700 flex items-center gap-2 mb-2">
                        <AlertOctagon size={16} /> Red Flags Detected
                      </h3>
                      <ul className="space-y-2">
                        {result.red_flags.map((flag, i) => (
                          <li key={i} className="text-sm text-rose-700 bg-rose-50 p-2.5 rounded-lg border border-rose-100 flex items-start gap-2">
                            <XCircle size={14} className="shrink-0 mt-0.5" /> {flag}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* ✅ Functional Action Buttons */}
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                      <CheckSquare size={16} className="text-brand-700" /> Recommended Next Steps
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Button 
                        onClick={() => handleAction('accepted', 'Accepted based on AI screening.')} 
                        disabled={updateStatus.isPending}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        {updateStatus.isPending && updateStatus.variables?.status === 'accepted' ? (
                           <Loader2 size={16} className="mr-2 animate-spin" />
                        ) : (
                           <CheckCircle2 size={16} className="mr-2" />
                        )}
                        Accept Client
                      </Button>
                      
                      <Button 
                        variant="ghost" 
                        onClick={() => handleAction('requested', 'Requested more information from the client based on AI screening.')}
                        disabled={updateStatus.isPending}
                        className="border border-amber-200 text-amber-700 hover:bg-amber-50"
                      >
                        {updateStatus.isPending && updateStatus.variables?.status === 'requested' ? (
                           <Loader2 size={16} className="mr-2 animate-spin" />
                        ) : (
                           <HelpCircle size={16} className="mr-2" />
                        )}
                        Ask for Info
                      </Button>
                      
                      <Button 
                        variant="ghost" 
                        onClick={() => handleAction('rejected', 'Declined based on AI screening.')}
                        disabled={updateStatus.isPending}
                        className="border border-rose-200 text-rose-700 hover:bg-rose-50"
                      >
                         {updateStatus.isPending && updateStatus.variables?.status === 'rejected' ? (
                           <Loader2 size={16} className="mr-2 animate-spin" />
                        ) : (
                           <XCircle size={16} className="mr-2" />
                        )}
                        Decline
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 border-dashed rounded-2xl flex flex-col items-center justify-center h-full min-h-[300px] text-slate-400 p-8 text-center">
                <ShieldCheck size={56} className="mb-4 text-slate-300" />
                <h3 className="text-lg font-bold text-slate-700 mb-2">Ready to Screen</h3>
                <p className="text-sm font-medium max-w-sm">
                  Paste a client's Request ID on the left and click <b>Run AI Screening</b> to see if they are a good fit for your firm.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </ModuleGuard>
  );
}