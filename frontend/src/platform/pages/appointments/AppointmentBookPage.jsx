// src/platform/pages/appointments/AppointmentBookPage.jsx
import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import {
  ChevronRight, Check, User as UserIcon, Calendar, Clock, Video, MapPin, FileText,
} from 'lucide-react';

import { usePublicLawyerSlots, useBookAppointment, useAppointments } from '../../../hooks/queries/useAppointmentsQuery';
import { usePaymentToggle } from '../../../hooks/usePaymentToggle';
import { useAuthStore } from '../../../store/authStore';
import { api } from '../../../api/client';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { Button } from '../../../shared/components/ui/Button';
import { Textarea } from '../../../shared/components/ui/Textarea';
import { Badge } from '../../../shared/components/ui/Badge';
import { Card } from '../../../shared/components/ui/Card';
import { FormField } from '../../../shared/components/form/FormField';
import { SlotPicker } from './components/SlotPicker';
import { expandSlots } from '../../../lib/appointments';

const STEPS = [
  { key: 'lawyer', label: 'Select Lawyer', icon: UserIcon },
  { key: 'slot', label: 'Select Time', icon: Clock },
  { key: 'details', label: 'Details', icon: FileText },
  { key: 'confirm', label: 'Confirm', icon: Check },
];

export default function AppointmentBookPage() {
  const { lawyerId: urlLawyerId } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);

  const [step, setStep] = useState(urlLawyerId ? 'slot' : 'lawyer');
  const [selectedLawyer, setSelectedLawyer] = useState(urlLawyerId || null);
  const [selected, setSelected] = useState(null);
  const [reason, setReason] = useState('');
  const [caseId, setCaseId] = useState('');
  const [type, setType] = useState('in_person');

  // 1. Fetch Lawyers List (If no ID in URL)
  const { data: lawyers, isLoading: lawyersLoading } = useQuery({
    queryKey: ['lawyers', 'list'],
    queryFn: async () => {
      const res = await api.get('/lawyers', { params: { limit: 100 } });
      return res.data?.data ?? [];
    },
    enabled: step === 'lawyer',
  });

  const selectedLawyerData = lawyers?.find((l) => l.id === selectedLawyer);

  // 2. Fetch Availability Rules for selected lawyer
  const { data: availability, isLoading: slotsLoading } = usePublicLawyerSlots(selectedLawyer);
  
  // 3. Fetch Existing Appointments for this lawyer to block out booked slots
  const { data: existingAppointments } = useAppointments({ 
    lawyer_id: selectedLawyer,
    limit: 500,        
    page_size: 500
  });

  const { pilot_mode } = usePaymentToggle() || {};
  const book = useBookAppointment();

  // 4. Fetch Customer Cases for the dropdown
  const { data: cases, isLoading: casesLoading } = useQuery({
    queryKey: ['cases', 'customer', 'lawyer', selectedLawyer],
    queryFn: async () => {
      const res = await api.get('/cases', { 
        params: { lawyer_id: selectedLawyer, page: 1, page_size: 50 } 
      });
      const payload = res?.data?.data ?? res?.data ?? res;
      return Array.isArray(payload) ? payload : (payload?.items ?? []);
    },
    enabled: Boolean(user && selectedLawyer), 
  });

  // ★ NEW: Filter out closed or archived cases so the dropdown only shows active matters
  const activeCases = useMemo(() => {
    return (cases || []).filter(c => !['closed', 'archived'].includes(c.status));
  }, [cases]);

  const slots = useMemo(() => expandSlots(availability || []), [availability]);
  const bookedSlots = existingAppointments?.items || [];

  // Navigation logic
  useEffect(() => {
    if (urlLawyerId && !selectedLawyer) {
      setSelectedLawyer(urlLawyerId);
      setStep('slot');
    }
  }, [urlLawyerId, selectedLawyer]);

  const handleSelectLawyer = (id) => {
    setSelectedLawyer(id);
    setSelected(null); // reset slot
    setStep('slot');
  };

  const next = () => {
    if (step === 'lawyer' && !selectedLawyer) return toast.error('Pick a lawyer first');
    if (step === 'slot' && !selected) return toast.error('Pick a time first');
    const idx = STEPS.findIndex((s) => s.key === step);
    setStep(STEPS[Math.min(idx + 1, STEPS.length - 1)].key);
  };

  const back = () => {
    if (step === 'lawyer') return navigate('/app/appointments');
    const idx = STEPS.findIndex((s) => s.key === step);
    setStep(STEPS[idx - 1].key);
  };

  const onBook = async () => {
    if (!selected || !selectedLawyer) return;
    const payload = {
      lawyer_id: selectedLawyer,
      appointment_type: type,
      scheduled_start: selected.start.toISOString(),
      duration_min: Number(selected.duration_min) || 30,
      reason: reason.trim() || undefined,
      case_id: caseId || undefined,
    };
    try {
      await book.mutateAsync(payload);
      toast.success('Appointment booked');
      navigate('/app/appointments');
    } catch (e) {
      toast.error(e?.response?.data?.error?.message || 'Booking failed');
    }
  };

  const currentStepIdx = STEPS.findIndex((s) => s.key === step);

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={back}>← Back</Button>
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Book an appointment</h1>
          <p className="text-sm text-ink-500">Schedule a session with a legal professional.</p>
        </div>
      </div>

      {/* Modern Stepper */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4">
        {STEPS.map((s, i) => {
          if (s.key === 'lawyer' && urlLawyerId) return null;
          const done = i < currentStepIdx;
          const active = i === currentStepIdx;
          return (
            <div key={s.key} className="flex items-center gap-2 flex-1 min-w-[140px]">
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${done ? 'bg-emerald-500 text-white' : active ? 'bg-brand-500 text-white shadow-md ring-4 ring-brand-50' : 'bg-ink-100 text-ink-500'}`}>
                  {done ? <Check size={16} /> : <s.icon size={14} />}
                </div>
                <span className={`text-sm font-medium ${active ? 'text-navy-900' : 'text-ink-500'}`}>{s.label}</span>
              </div>
              {i < STEPS.length - 1 && <div className={`flex-1 h-0.5 rounded-full ${i < currentStepIdx ? 'bg-emerald-500' : 'bg-ink-200'}`} />}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content Area */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* STEP 1: Select Lawyer */}
          {step === 'lawyer' && (
            <Card>
              <div className="p-5">
                <h2 className="text-lg font-bold text-navy-900 mb-4">Choose a lawyer</h2>
                {lawyersLoading ? <Skeleton className="h-40" /> : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(lawyers || []).map((l) => (
                      <div key={l.id} onClick={() => handleSelectLawyer(l.id)} className="group border border-ink-200 rounded-xl p-4 hover:border-brand-500 cursor-pointer flex items-start gap-4 transition-all hover:shadow-md">
                        <div className="w-12 h-12 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-lg shrink-0">
                          {l.full_name?.charAt(0)}
                        </div>
                        <div>
                          <div className="font-semibold text-navy-900 group-hover:text-brand-700 transition-colors">{l.full_name}</div>
                          <div className="text-xs text-ink-500 mt-1 line-clamp-1">{l.specialties?.[0] || 'General Practice'}</div>
                        </div>
                      </div>
                    ))}
                    {(!lawyers || lawyers.length === 0) && <p className="text-sm text-ink-500">No lawyers available right now.</p>}
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* STEP 2: Select Slot */}
          {step === 'slot' && (
            <Card>
              <div className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-navy-900">Select a time</h2>
                  {selectedLawyerData && (
                    <Badge tone="brand" className="bg-brand-50 text-brand-700">
                      Booking with: {selectedLawyerData.full_name}
                    </Badge>
                  )}
                </div>
                {slotsLoading ? <Skeleton className="h-60" /> : (
                  <SlotPicker 
                    slots={slots} 
                    selectedKey={selected?.key} 
                    onSelect={(s) => { setSelected(s); setType(s.appointment_type || 'in_person'); }} 
                    bookedSlots={bookedSlots}
                  />
                )}
              </div>
            </Card>
          )}

          {/* STEP 3: Details */}
          {step === 'details' && (
            <Card>
              <div className="p-5 space-y-5">
                <h2 className="text-lg font-bold text-navy-900">Appointment Details</h2>
                <FormField label="Appointment type" htmlFor="type">
                  <select id="type" className="input" value={type} onChange={(e) => setType(e.target.value)}>
                    <option value="in_person">In person</option>
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                </FormField>
                <FormField label="Reason for visit (optional)" htmlFor="reason">
                  <Textarea id="reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Briefly describe your legal matter..." />
                </FormField>
                
                {/* ★ UPDATED: Link Case Dropdown */}
                <FormField label="Case Workspace" htmlFor="case_id">
                  {casesLoading ? <Skeleton className="h-10" /> : (
                    <div className="space-y-1.5">
                      <select id="case_id" className="input" value={caseId} onChange={(e) => setCaseId(e.target.value)}>
                        <option value="">➕ Start a new Case workspace (Auto-generated)</option>
                        
                        {activeCases.length > 0 && (
                          <optgroup label="Or link to an existing open case:">
                            {activeCases.map((c) => (
                              <option key={c._id || c.id} value={c._id || c.id}>
                                {c.case_number} — {c.title}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                      <p className="text-xs text-ink-500">
                        If you select "Start a new Case", the system will automatically create a new workspace for this appointment.
                      </p>
                    </div>
                  )}
                </FormField>
              </div>
            </Card>
          )}

          {/* STEP 4: Confirm */}
          {step === 'confirm' && (
            <Card>
              <div className="p-5 space-y-4 text-center">
                <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-2">
                  <Check size={32} />
                </div>
                <h2 className="text-xl font-bold text-navy-900">Review & Confirm</h2>
                <p className="text-sm text-ink-500 max-w-sm mx-auto">
                  Please review the summary on the right. Once confirmed, the lawyer will be notified.
                </p>
                {pilot_mode && (
                  <div className="inline-block rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">
                    Payments are OFF — this appointment is free.
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>

        {/* Sidebar Summary (Sticky) */}
        <div className="space-y-4">
          <div className="sticky top-6">
            <Card className="border-brand-100 shadow-sm">
              <div className="p-5 space-y-4">
                <h3 className="text-xs uppercase font-bold text-ink-500 tracking-wider">Booking Summary</h3>
                
                <div className="space-y-3 text-sm">
                  <div className="flex items-center gap-2 text-navy-900">
                    <Calendar size={16} className="text-brand-700 shrink-0" />
                    <span className="font-medium">
                      {selected ? dayjs(selected.start).format('dddd, MMMM D, YYYY') : 'Select a date'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-navy-900">
                    <Clock size={16} className="text-brand-700 shrink-0" />
                    <span>
                      {selected 
                        ? `${dayjs(selected.start).format('HH:mm')} - ${dayjs(selected.start).add(selected.duration_min, 'minute').format('HH:mm')}`
                        : 'Select a time'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-navy-900">
                    {type === 'remote' ? <Video size={16} className="text-brand-700 shrink-0" /> : <MapPin size={16} className="text-brand-700 shrink-0" />}
                    <span className="capitalize">{type.replace('_', ' ')}</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-ink-100">
                  <Button className="w-full h-11" onClick={step !== 'confirm' ? next : onBook} disabled={book.isPending}>
                    {step === 'confirm' 
                      ? (book.isPending ? 'Booking…' : pilot_mode ? 'Confirm Booking (Free)' : 'Confirm & Pay')
                      : 'Continue'}
                    {step !== 'confirm' && <ChevronRight size={16} className="ml-1" />}
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}



// // src/platform/pages/appointments/AppointmentBookPage.jsx
// import { useState, useEffect, useMemo } from 'react';
// import { useParams, useNavigate } from 'react-router-dom';
// import toast from 'react-hot-toast';
// import { useQuery } from '@tanstack/react-query';
// import dayjs from 'dayjs';
// import {
//   ChevronRight, Check, Search, User as UserIcon, Calendar, Clock, Video, MapPin, FileText,
// } from 'lucide-react';

// import { usePublicLawyerSlots, useBookAppointment, useAppointments } from '../../../hooks/queries/useAppointmentsQuery';
// import { usePaymentToggle } from '../../../hooks/usePaymentToggle';
// import { useAuthStore } from '../../../store/authStore';
// import { api } from '../../../api/client';
// import { Skeleton } from '../../../shared/components/ui/Skeleton';
// import { Button } from '../../../shared/components/ui/Button';
// import { Textarea } from '../../../shared/components/ui/Textarea';
// import { Badge } from '../../../shared/components/ui/Badge';
// import { Card } from '../../../shared/components/ui/Card';
// import { Input } from '../../../shared/components/ui/Input';
// import { FormField } from '../../../shared/components/form/FormField';
// import { SlotPicker } from './components/SlotPicker';
// import { expandSlots } from '../../../lib/appointments';

// const STEPS = [
//   { key: 'lawyer', label: 'Select Lawyer', icon: UserIcon },
//   { key: 'slot', label: 'Select Time', icon: Clock },
//   { key: 'details', label: 'Details', icon: FileText },
//   { key: 'confirm', label: 'Confirm', icon: Check },
// ];

// export default function AppointmentBookPage() {
//   const { lawyerId: urlLawyerId } = useParams();
//   const navigate = useNavigate();
//   const user = useAuthStore((s) => s.user);

//   const [step, setStep] = useState(urlLawyerId ? 'slot' : 'lawyer');
//   const [selectedLawyer, setSelectedLawyer] = useState(urlLawyerId || null);
//   const [selected, setSelected] = useState(null);
//   const [reason, setReason] = useState('');
//   const [caseId, setCaseId] = useState('');
//   const [type, setType] = useState('in_person');

//   // 1. Fetch Lawyers List (If no ID in URL)
//   const { data: lawyers, isLoading: lawyersLoading } = useQuery({
//     queryKey: ['lawyers', 'list'],
//     queryFn: async () => {
//       const res = await api.get('/lawyers', { params: { limit: 100 } });
//       return res.data?.data ?? [];
//     },
//     enabled: step === 'lawyer',
//   });

//   const selectedLawyerData = lawyers?.find((l) => l.id === selectedLawyer);

//   // 2. Fetch Availability Rules for selected lawyer
//   const { data: availability, isLoading: slotsLoading } = usePublicLawyerSlots(selectedLawyer);
  
//   // 3. Fetch Existing Appointments for this lawyer to block out booked slots
//   const { data: existingAppointments, isLoading: bookedLoading } = useAppointments({ 
//       lawyer_id: selectedLawyer,
//       limit: 500,        
//       page_size: 500
//     });
//   // const { data: existingAppointments } = useAppointments({ lawyer_id: selectedLawyer });

//   const { pilot_mode } = usePaymentToggle() || {};
//   const book = useBookAppointment();

//   // 4. Fetch Customer Cases for the dropdown
//    const { data: cases, isLoading: casesLoading } = useQuery({
//     queryKey: ['cases', 'customer', 'lawyer', selectedLawyer],
//     queryFn: async () => {
//       const res = await api.get('/cases', { 
//         // ★ FIX: Pass selectedLawyer to the backend
//         params: { lawyer_id: selectedLawyer, page: 1, page_size: 50 } 
//       });
//       const payload = res?.data?.data ?? res?.data ?? res;
//       return Array.isArray(payload) ? payload : (payload?.items ?? []);
//     },
//     // ★ FIX: Only fetch cases once a lawyer is actually selected
//     enabled: Boolean(user && selectedLawyer), 
//   });

//   const slots = useMemo(() => expandSlots(availability || []), [availability]);
//   const bookedSlots = existingAppointments?.items || [];

//   // Navigation logic
//   useEffect(() => {
//     if (urlLawyerId && !selectedLawyer) {
//       setSelectedLawyer(urlLawyerId);
//       setStep('slot');
//     }
//   }, [urlLawyerId, selectedLawyer]);

//   const handleSelectLawyer = (id) => {
//     setSelectedLawyer(id);
//     setSelected(null); // reset slot
//     setStep('slot');
//   };

//   const next = () => {
//     if (step === 'lawyer' && !selectedLawyer) return toast.error('Pick a lawyer first');
//     if (step === 'slot' && !selected) return toast.error('Pick a time first');
//     const idx = STEPS.findIndex((s) => s.key === step);
//     setStep(STEPS[Math.min(idx + 1, STEPS.length - 1)].key);
//   };

//   const back = () => {
//     if (step === 'lawyer') return navigate('/app/appointments');
//     const idx = STEPS.findIndex((s) => s.key === step);
//     setStep(STEPS[idx - 1].key);
//   };

//   const onBook = async () => {
//     if (!selected || !selectedLawyer) return;
//     const payload = {
//       lawyer_id: selectedLawyer,
//       appointment_type: type,
//       scheduled_start: selected.start.toISOString(),
//       duration_min: Number(selected.duration_min) || 30,
//       reason: reason.trim() || undefined,
//       case_id: caseId || undefined,
//     };
//     try {
//       await book.mutateAsync(payload);
//       toast.success('Appointment booked');
//       navigate('/app/appointments');
//     } catch (e) {
//       toast.error(e?.response?.data?.error?.message || 'Booking failed');
//     }
//   };

//   const currentStepIdx = STEPS.findIndex((s) => s.key === step);

//   return (
//     <div className="space-y-6 max-w-6xl mx-auto pb-12">
//       {/* Header */}
//       <div className="flex items-center gap-4">
//         <Button variant="ghost" onClick={back}>← Back</Button>
//         <div>
//           <h1 className="text-2xl font-bold text-navy-900">Book an appointment</h1>
//           <p className="text-sm text-ink-500">Schedule a session with a legal professional.</p>
//         </div>
//       </div>

//       {/* Modern Stepper */}
//       <div className="flex items-center gap-2 overflow-x-auto pb-4">
//         {STEPS.map((s, i) => {
//           if (s.key === 'lawyer' && urlLawyerId) return null;
//           const done = i < currentStepIdx;
//           const active = i === currentStepIdx;
//           return (
//             <div key={s.key} className="flex items-center gap-2 flex-1 min-w-[140px]">
//               <div className="flex items-center gap-3">
//                 <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${done ? 'bg-emerald-500 text-white' : active ? 'bg-brand-500 text-white shadow-md ring-4 ring-brand-50' : 'bg-ink-100 text-ink-500'}`}>
//                   {done ? <Check size={16} /> : <s.icon size={14} />}
//                 </div>
//                 <span className={`text-sm font-medium ${active ? 'text-navy-900' : 'text-ink-500'}`}>{s.label}</span>
//               </div>
//               {i < STEPS.length - 1 && <div className={`flex-1 h-0.5 rounded-full ${i < currentStepIdx ? 'bg-emerald-500' : 'bg-ink-200'}`} />}
//             </div>
//           );
//         })}
//       </div>

//       <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
//         {/* Main Content Area */}
//         <div className="lg:col-span-2 space-y-6">
          
//           {/* STEP 1: Select Lawyer */}
//           {step === 'lawyer' && (
//             <Card>
//               <div className="p-5">
//                 <h2 className="text-lg font-bold text-navy-900 mb-4">Choose a lawyer</h2>
//                 {lawyersLoading ? <Skeleton className="h-40" /> : (
//                   <div className="grid gap-3 sm:grid-cols-2">
//                     {(lawyers || []).map((l) => (
//                       <div key={l.id} onClick={() => handleSelectLawyer(l.id)} className="group border border-ink-200 rounded-xl p-4 hover:border-brand-500 cursor-pointer flex items-start gap-4 transition-all hover:shadow-md">
//                         <div className="w-12 h-12 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-lg shrink-0">
//                           {l.full_name?.charAt(0)}
//                         </div>
//                         <div>
//                           <div className="font-semibold text-navy-900 group-hover:text-brand-700 transition-colors">{l.full_name}</div>
//                           <div className="text-xs text-ink-500 mt-1 line-clamp-1">{l.specialties?.[0] || 'General Practice'}</div>
//                         </div>
//                       </div>
//                     ))}
//                     {(!lawyers || lawyers.length === 0) && <p className="text-sm text-ink-500">No lawyers available right now.</p>}
//                   </div>
//                 )}
//               </div>
//             </Card>
//           )}

//           {/* STEP 2: Select Slot */}
//           {step === 'slot' && (
//             <Card>
//               <div className="p-5">
//                 <div className="flex items-center justify-between mb-4">
//                   <h2 className="text-lg font-bold text-navy-900">Select a time</h2>
//                   {selectedLawyerData && (
//                     <Badge tone="brand" className="bg-brand-50 text-brand-700">
//                       Booking with: {selectedLawyerData.full_name}
//                     </Badge>
//                   )}
//                 </div>
//                 {slotsLoading ? <Skeleton className="h-60" /> : (
//                   <SlotPicker 
//                     slots={slots} 
//                     selectedKey={selected?.key} 
//                     onSelect={(s) => { setSelected(s); setType(s.appointment_type || 'in_person'); }} 
//                     bookedSlots={bookedSlots}
//                   />
//                 )}
//               </div>
//             </Card>
//           )}

//           {/* STEP 3: Details */}
//           {step === 'details' && (
//             <Card>
//               <div className="p-5 space-y-5">
//                 <h2 className="text-lg font-bold text-navy-900">Appointment Details</h2>
//                 <FormField label="Appointment type" htmlFor="type">
//                   <select id="type" className="input" value={type} onChange={(e) => setType(e.target.value)}>
//                     <option value="in_person">In person</option>
//                     <option value="remote">Remote</option>
//                     <option value="hybrid">Hybrid</option>
//                   </select>
//                 </FormField>
//                 <FormField label="Reason for visit (optional)" htmlFor="reason">
//                   <Textarea id="reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Briefly describe your legal matter..." />
//                 </FormField>
//                 <FormField label="Link a case (optional)" htmlFor="case_id">
//                   {casesLoading ? <Skeleton className="h-10" /> : (
//                     <div className="space-y-1">
//                       <select id="case_id" className="input" value={caseId} onChange={(e) => setCaseId(e.target.value)}>
//                         <option value="">Create new Case workspace</option>
//                         {(cases || []).map((c) => (
//                           <option key={c._id || c.id} value={c._id || c.id}>{c.case_number} — {c.title}</option>
//                         ))}
//                       </select>
//                       <p className="text-xs text-ink-500">
//                         If left blank, the system will automatically generate a case for this appointment.
//                       </p>
//                     </div>
//                   )}
//                 </FormField>
//               </div>
//             </Card>
//           )}

//           {/* STEP 4: Confirm */}
//           {step === 'confirm' && (
//             <Card>
//               <div className="p-5 space-y-4 text-center">
//                 <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-2">
//                   <Check size={32} />
//                 </div>
//                 <h2 className="text-xl font-bold text-navy-900">Review & Confirm</h2>
//                 <p className="text-sm text-ink-500 max-w-sm mx-auto">
//                   Please review the summary on the right. Once confirmed, the lawyer will be notified.
//                 </p>
//                 {pilot_mode && (
//                   <div className="inline-block rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">
//                     Payments are OFF — this appointment is free.
//                   </div>
//                 )}
//               </div>
//             </Card>
//           )}
//         </div>

//         {/* Sidebar Summary (Sticky) */}
//         <div className="space-y-4">
//           <div className="sticky top-6">
//             <Card className="border-brand-100 shadow-sm">
//               <div className="p-5 space-y-4">
//                 <h3 className="text-xs uppercase font-bold text-ink-500 tracking-wider">Booking Summary</h3>
                
//                 <div className="space-y-3 text-sm">
//                   <div className="flex items-center gap-2 text-navy-900">
//                     <Calendar size={16} className="text-brand-700 shrink-0" />
//                     <span className="font-medium">
//                       {selected ? dayjs(selected.start).format('dddd, MMMM D, YYYY') : 'Select a date'}
//                     </span>
//                   </div>
//                   <div className="flex items-center gap-2 text-navy-900">
//                     <Clock size={16} className="text-brand-700 shrink-0" />
//                     <span>
//                       {selected 
//                         ? `${dayjs(selected.start).format('HH:mm')} - ${dayjs(selected.start).add(selected.duration_min, 'minute').format('HH:mm')}`
//                         : 'Select a time'}
//                     </span>
//                   </div>
//                   <div className="flex items-center gap-2 text-navy-900">
//                     {type === 'remote' ? <Video size={16} className="text-brand-700 shrink-0" /> : <MapPin size={16} className="text-brand-700 shrink-0" />}
//                     <span className="capitalize">{type.replace('_', ' ')}</span>
//                   </div>
//                 </div>

//                 <div className="pt-4 border-t border-ink-100">
//                   <Button className="w-full h-11" onClick={step !== 'confirm' ? next : onBook} disabled={book.isPending}>
//                     {step === 'confirm' 
//                       ? (book.isPending ? 'Booking…' : pilot_mode ? 'Confirm Booking (Free)' : 'Confirm & Pay')
//                       : 'Continue'}
//                     {step !== 'confirm' && <ChevronRight size={16} className="ml-1" />}
//                   </Button>
//                 </div>
//               </div>
//             </Card>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// }