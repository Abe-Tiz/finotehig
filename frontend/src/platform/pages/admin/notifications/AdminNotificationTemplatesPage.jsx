import { useState, useEffect, useRef } from 'react'; // ★ Added useRef
import { Bell, Plus, Search, Edit, Trash2, Eye, Code, Mail, MessageSquare, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { 
  useNotificationTemplates, 
  useSaveNotificationTemplate, 
  useDeleteNotificationTemplate,
  usePreviewNotificationTemplate
} from '../../../../hooks/queries/useNotificationTemplateQuery';
import { SmartTable } from '../../../../shared/components/ui/SmartTable';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { Modal } from '../../../../shared/components/ui/Modal';

const CHANNEL_ICONS = {
  in_app: <Bell size={16} className="text-blue-500" />,
  email: <Mail size={16} className="text-purple-500" />,
  sms: <MessageSquare size={16} className="text-emerald-500" />,
  telegram: <Send size={16} className="text-sky-500" />,
  push: <Bell size={16} className="text-amber-500" />,
};

const SYSTEM_EVENTS = [
  { value: 'activity.case_created', label: 'Case Created' },
  { value: 'activity.case_status_changed', label: 'Case Status Changed' },
  { value: 'activity.post_deleted', label: 'Post/Content Deleted' },
  { value: 'appointment.booked', label: 'Appointment Booked' },
  { value: 'appointment.reminder', label: 'Appointment Reminder' },
  { value: 'appointment.cancelled', label: 'Appointment Cancelled' },
  { value: 'consultation.requested', label: 'Consultation Requested' },
  { value: 'consultation.accepted', label: 'Consultation Accepted' },
  { value: 'payment.received', label: 'Payment Received' },
  { value: 'payment.failed', label: 'Payment Failed' },
  { value: 'wallet.topup', label: 'Wallet Topped Up' },
  { value: 'wallet.withdrawal_completed', label: 'Withdrawal Completed' },
  { value: 'rating.received', label: 'New Rating Received' },
  { value: 'settings.payment_toggle_changed', label: 'Payment Toggle Changed' },
];

// ★ NEW: Available variables to insert
const AVAILABLE_VARIABLES = [
  '{actor_name}', 
  '{entity_name}', 
  '{lawyer_name}', 
  '{date}', 
  '{time}', 
  '{status}', 
  '{amount}', 
  '{currency}', 
  '{case_number}'
];

export default function AdminNotificationTemplatesPage() {
  // ... (Keep existing state and hooks) ...
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);

  const { data: templates = [], isLoading } = useNotificationTemplates(search, channelFilter);
  const saveMutation = useSaveNotificationTemplate();
  const deleteMutation = useDeleteNotificationTemplate();
  const previewMutation = usePreviewNotificationTemplate();

  // ... (Keep existing handlers) ...
  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this template?')) {
      deleteMutation.mutate(id, {
        onSuccess: () => toast.success('Template deleted'),
        onError: (err) => toast.error(err?.response?.data?.error?.message || 'Failed to delete template'),
      });
    }
  };

  const handleSave = (data) => {
    saveMutation.mutate(data, {
      onSuccess: () => { toast.success('Template saved successfully'); setIsModalOpen(false); },
      onError: (err) => { toast.error(err?.response?.data?.error?.message || 'Failed to save template.'); }
    });
  };

  const columns = [ /* ... Keep existing columns ... */ 
    { key: 'code', label: 'Template Code', render: (val, row) => (
        <div>
          <div className="font-bold text-slate-900 flex items-center gap-2">
            {CHANNEL_ICONS[row.channel] || <Code size={16} />}
            {val}
          </div>
          <div className="text-xs text-slate-500 uppercase mt-0.5">
            {row.channel.replace('_', ' ')} · {row.language === 'am' ? 'Amharic' : 'English'}
          </div>
        </div>
    )},
    { key: 'subject', label: 'Subject / Title', render: (val) => <span className="text-sm font-medium text-slate-700">{val}</span> },
    { key: 'is_active', label: 'Status', render: (val) => (
        <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${val ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
          {val ? 'Active' : 'Inactive'}
        </span>
    )}
  ];

  return (
    <div className="bg-slate-50 min-h-screen -m-4 sm:-m-6 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto">
      {/* ... Keep Header & Filters & Table ... */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-100 flex items-center justify-center"><Bell size={24} className="text-indigo-700" /></div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Notification Templates</h1>
            <p className="text-sm text-slate-500">Manage automated messages sent to users via App, Email, SMS, & Telegram.</p>
          </div>
        </div>
        <Button onClick={() => { setEditingTemplate(null); setIsModalOpen(true); }} className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm">
          <Plus size={16} className="mr-2" /> New Template
        </Button>
      </div>

      <div className="space-y-4">
        {/* ... Filter and SmartTable ... */}
        <SmartTable columns={columns} data={templates} isLoading={isLoading} renderActions={(row) => (
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => { setEditingTemplate(row); setIsModalOpen(true); }} className="h-8 text-indigo-600 bg-indigo-50 hover:bg-indigo-100"><Edit size={14} /></Button>
              <Button variant="ghost" onClick={() => handleDelete(row._id)} className="h-8 text-rose-600 bg-rose-50 hover:bg-rose-100"><Trash2 size={14} /></Button>
            </div>
          )} />
      </div>

      <Modal open={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingTemplate ? "Edit Template" : "Create Template"} size="lg">
        <TemplateForm 
          key={editingTemplate?._id || 'new'} 
          initialData={editingTemplate} 
          allTemplates={templates}
          onSave={handleSave} 
          isSaving={saveMutation.isPending}
          onPreview={(data) => previewMutation.mutate(data)}
          preview={previewMutation.data?.data?.data}
          isPreviewing={previewMutation.isPending}
        />
      </Modal>
    </div>
  );
}

function TemplateForm({ initialData, allTemplates, onSave, isSaving, onPreview, preview, isPreviewing }) {
  const [form, setForm] = useState({
    code: SYSTEM_EVENTS[0].value, channel: 'in_app', language: 'en', subject: '', body: '', is_active: true
  });

  // ★ NEW: Refs to handle cursor insertion
  const subjectRef = useRef(null);
  const bodyRef = useRef(null);

  const isEditMode = !!initialData;

  useEffect(() => {
    if (initialData) {
      setForm(initialData);
    } else {
      const existing = allTemplates.find(t => t.code === form.code && t.channel === form.channel && t.language === form.language);
      if (existing) {
        setForm(prev => ({ ...prev, subject: existing.subject, body: existing.body, is_active: existing.is_active, _id: existing._id }));
      } else {
        setForm(prev => ({ ...prev, subject: '', body: '', is_active: true, _id: undefined }));
      }
    }
  }, [initialData, form.code, form.channel, form.language, allTemplates]);

  const handleChange = (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm({ ...form, [e.target.name]: value });
  };

  // ★ NEW: Function to insert variable at cursor position
  const insertVariable = (variable, field) => {
    const ref = field === 'subject' ? subjectRef.current : bodyRef.current;
    const currentVal = form[field] || '';
    
    if (ref) {
      const startPos = ref.selectionStart;
      const endPos = ref.selectionEnd;
      
      // Insert the variable between the start and end selection
      const newVal = currentVal.substring(0, startPos) + variable + currentVal.substring(endPos, currentVal.length);
      
      setForm({ ...form, [field]: newVal });
      
      // Refocus and set cursor position after the inserted variable
      setTimeout(() => {
        ref.focus();
        ref.setSelectionRange(startPos + variable.length, startPos + variable.length);
      }, 0);
    } else {
      // Fallback if ref is not available (append to end)
      setForm({ ...form, [field]: currentVal + variable });
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.code || !form.channel || !form.language) {
      toast.error("Code, Channel, and Language are required.");
      return;
    }
    onSave(form);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* ... Keep Dropdowns ... */}
        <div>
          <label className="text-sm font-bold text-slate-700 mb-1 block">System Event</label>
          <select name="code" value={form.code} onChange={handleChange} className="w-full rounded-xl border border-slate-200 p-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500" disabled={isEditMode}>
            {SYSTEM_EVENTS.map(ev => <option key={ev.value} value={ev.value}>{ev.label}</option>)}
          </select>
        </div>
        <div>
          <label className="text-sm font-bold text-slate-700 mb-1 block">Channel</label>
          <select name="channel" value={form.channel} onChange={handleChange} className="w-full rounded-xl border border-slate-200 p-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500" disabled={isEditMode}>
            <option value="in_app">In-App</option>
            <option value="email">Email</option>
            <option value="sms">SMS</option>
            <option value="telegram">Telegram</option>
            <option value="push">Push Notification</option>
          </select>
        </div>
        <div>
          <label className="text-sm font-bold text-slate-700 mb-1 block">Language</label>
          <select name="language" value={form.language} onChange={handleChange} className="w-full rounded-xl border border-slate-200 p-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500" disabled={isEditMode}>
            <option value="en">English</option>
            <option value="am">Amharic</option>
          </select>
        </div>
      </div>

      <div>
        <label className="text-sm font-bold text-slate-700 mb-1 block">Subject / Title</label>
        <Input 
          name="subject" 
          value={form.subject || ''} 
          onChange={handleChange} 
          placeholder="e.g. Your case {entity_name} is ready" 
          ref={subjectRef} // ★ Attach Ref
        />
      </div>

      <div>
        <div className="flex justify-between items-end mb-1">
          <label className="text-sm font-bold text-slate-700">Body Content</label>
          
          {/* ★ NEW: Clickable Variables */}
          <div className="flex flex-wrap gap-1.5 justify-end max-w-[60%]">
            <span className="text-xs text-slate-400 mt-1 mr-1">Insert:</span>
            {AVAILABLE_VARIABLES.map(v => (
              <button
                key={v}
                type="button"
                onClick={() => insertVariable(v, 'body')}
                className="text-[10px] font-mono bg-slate-100 text-slate-600 px-2 py-1 rounded hover:bg-indigo-100 hover:text-indigo-700 transition-colors"
              >
                {v}
              </button>
            ))}
          </div>
        </div>
        
        <textarea 
          name="body" 
          value={form.body || ''} 
          onChange={handleChange} 
          ref={bodyRef} // ★ Attach Ref
          className="w-full rounded-xl border border-slate-200 p-3 min-h-[140px] text-sm font-mono focus:ring-2 focus:ring-indigo-500 outline-none" 
          placeholder="Hello {actor_name}, your case {entity_name} is now {status}."
        />
      </div>

      <div className="flex items-center gap-2">
        <input type="checkbox" name="is_active" id="is_active" checked={form.is_active} onChange={handleChange} className="w-4 h-4 text-indigo-600 rounded" />
        <label htmlFor="is_active" className="text-sm font-bold text-slate-700">Active (Enable sending)</label>
      </div>

      {preview && (
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 mt-4">
          <div className="text-xs font-bold text-slate-500 uppercase mb-2 flex items-center gap-2"><Eye size={14} /> Preview Output</div>
          <div className="font-bold text-slate-900">{preview.preview_subject}</div>
          <div className="text-sm text-slate-700 mt-1 whitespace-pre-wrap">{preview.preview_body}</div>
        </div>
      )}

      <div className="flex justify-between pt-4 border-t border-slate-100">
        <Button type="button" variant="ghost" onClick={() => onPreview(form)} disabled={isPreviewing} className="border border-slate-200 text-slate-700">
          <Eye size={16} className="mr-2" /> {isPreviewing ? 'Previewing...' : 'Preview Variables'}
        </Button>
        <div className="flex gap-2">
          <Button type="submit" disabled={isSaving} className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm">
            {isSaving ? 'Saving...' : 'Save Template'}
          </Button>
        </div>
      </div>
    </form>
  );
}