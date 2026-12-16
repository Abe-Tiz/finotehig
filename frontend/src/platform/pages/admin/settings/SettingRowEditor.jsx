import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Save, RotateCcw, AlertCircle, Loader2, Check } from 'lucide-react';
import { useUpsertSetting } from '../../../../hooks/queries/useSettingsQuery';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { Switch } from '../../../../shared/components/ui/Switch';
import { ConfirmDialog } from '../../../../shared/components/ui/ConfirmDialog';

const displayValue = (value) => typeof value === 'string' ? value : JSON.stringify(value ?? null, null, 2);
const SETTING_COPY = {
  app_name: ['Platform name', 'Name displayed in the public website header and footer.'],
  contact_email: ['Support email', 'Public support email shown on the contact page and website footer.'],
  contact_phone: ['Support phone', 'Optional public support phone number.'],
  address: ['Office address', 'Optional public address shown on the contact page.'],
  social_facebook: ['Facebook URL', 'Public Facebook profile link.'],
  social_twitter: ['X / Twitter URL', 'Public X or Twitter profile link.'],
  social_linkedin: ['LinkedIn URL', 'Public LinkedIn profile link.'],
  social_youtube: ['YouTube URL', 'Public YouTube channel link.'],
  default_language: ['Default language', 'Language used when a visitor has not selected a preference.'],
  supported_languages: ['Supported languages', 'Languages available in the public interface.'],
  notify_appointment_reminder_hours: ['Appointment reminder lead time', 'Hours before the appointment for the earlier reminder. A one-hour reminder is also sent.'],
  notify_channels: ['Default notification channels', 'Default channels for activity notifications. SMS remains subject to the template allowlist.'],
  appointment_min_notice_hours: ['Minimum booking notice', 'Minimum hours between booking and an appointment start.'],
  appointment_cancel_window_hours: ['Cancellation cutoff', 'Customers and lawyers cannot cancel within this many hours of the start. Admins can override.'],
  document_max_size_mb: ['Maximum document size', 'Maximum upload size in megabytes. Enforced by document upload.'],
  document_allowed_types: ['Allowed document types', 'Allowed filename extensions, without dots.'],
  currency: ['Default currency', 'ISO currency used for new invoices and public configuration.'],
  vat_rate: ['VAT rate', 'Rate between 0 and 1, applied to new invoices when tax is not supplied.'],
  search_default_radius_km: ['Default lawyer search radius', 'Radius used when a search request does not provide one.'],
  search_max_radius_km: ['Maximum lawyer search radius', 'Upper bound for public and authenticated near-me search.'],
  search_privacy_jitter_km: ['Location privacy radius', 'Randomized offset used to approximate lawyer locations in search results.'],
  consultation_max_chat_messages: ['Consultation message limit', 'Maximum number of messages allowed in one consultation.'],
  consultation_transcript_requires_consent: ['Require transcript consent', 'Prevents transcript analysis from running without recorded consent.'],
  consultation_webrtc_token_ttl_seconds: ['WebRTC token lifetime', 'Reserved for the video provider integration; no token service is currently enabled.'],
  lawyer_service_radius_default_km: ['Default lawyer service radius', 'Default radius assigned to newly created lawyer profiles.'],
  lawyer_verification_required_for_search: ['Require verification in search', 'Only include verified and publicly visible profiles in lawyer search.'],
};

export function SettingRowEditor({ setting, onSaved }) {
  const upsert = useUpsertSetting();
  const [value, setValue] = useState(setting.value);
  const [dirty, setDirty] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [pendingConsentValue, setPendingConsentValue] = useState(null);
  const isSaving = upsert.isPending;

  useEffect(() => {
    setValue(setting.value);
    setDirty(false);
    setValidationError('');
  }, [setting.key, setting.value]);

  const handleSave = async (candidate = value) => {
    let normalized = candidate;
    const type = setting.data_type || 'string';
    if (type === 'json' && typeof candidate === 'string') {
      try {
        normalized = JSON.parse(candidate);
      } catch {
        setValidationError('Enter valid JSON before saving.');
        return;
      }
    }
    const numericJson = type === 'json' && typeof setting.value === 'number';
    if ((type === 'int' || type === 'number' || numericJson) && (candidate === '' || !Number.isFinite(Number(candidate)))) {
      setValidationError('Enter a valid number before saving.');
      return;
    }
    if ((type === 'int') && !Number.isInteger(Number(candidate))) {
      setValidationError('Enter a whole number.');
      return;
    }
    if (type === 'int' || type === 'number' || numericJson) normalized = Number(candidate);
    setValidationError('');

    try {
      await upsert.mutateAsync({
        key: setting.key,
        body: {
          value: normalized,
          category: setting.category,
          data_type: type,
          description: setting.description,
        },
      });
      setValue(normalized);
      setDirty(false);
      toast.success(`${setting.key} saved.`);
      onSaved?.();
    } catch (error) {
      if (type === 'bool') setValue(setting.value);
      toast.error(error?.response?.data?.error?.message || error?.message || 'Could not save setting.');
    }
  };

  const updateValue = (next) => {
    if (setting.key === 'consultation_transcript_requires_consent' && value === true && next === false) {
      setPendingConsentValue(false);
      return;
    }
    setValue(next);
    setDirty(true);
    setValidationError('');
    if (setting.data_type === 'bool') handleSave(next);
  };

  const type = setting.data_type || 'string';
  const numericJson = type === 'json' && typeof setting.value === 'number';
  const numericEditor = type === 'int' || type === 'number' || numericJson;
  const [title, helpText] = SETTING_COPY[setting.key] || [setting.key.replaceAll('_', ' '), setting.description || 'Platform configuration value.'];
  const reserved = setting.key === 'consultation_webrtc_token_ttl_seconds';

  return (
    <article className="grid gap-4 border-b border-ink-100 py-5 last:border-b-0 lg:grid-cols-[minmax(220px,.8fr)_minmax(240px,1.2fr)_auto] lg:items-start">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold capitalize text-navy-900">{title}</h3>
          <span className="chip chip-archived text-[10px] uppercase">{type}</span>
          {dirty && <span className="chip chip-hold text-[10px]">Unsaved</span>}
        </div>
        <p className="mt-1 break-all font-mono text-[10px] text-ink-500">{setting.key}</p>
        <p className="mt-2 text-xs leading-5 text-ink-500">{setting.description || helpText}</p>
        {setting.updated_at && <p className="mt-1 text-[11px] text-ink-500">Updated {new Date(setting.updated_at).toLocaleString()}</p>}
      </div>

      <div className="min-w-0">
        {reserved ? (
          <p className="rounded-lg bg-ink-50 p-3 text-xs leading-5 text-ink-500">This setting is inactive because the platform does not currently issue WebRTC provider tokens.</p>
        ) : type === 'bool' ? (
          <Switch checked={Boolean(value)} onChange={updateValue} disabled={isSaving} label={value ? 'Enabled' : 'Disabled'} />
        ) : type === 'json' && !numericJson ? (
          <textarea className={`input min-h-28 w-full font-mono text-xs ${validationError ? 'border-danger-500' : ''}`} rows={5} value={displayValue(value)} onChange={(event) => updateValue(event.target.value)} disabled={isSaving} spellCheck={false} aria-label={`Value for ${setting.key}`} />
        ) : numericEditor ? (
          <Input type="number" step={type === 'int' ? '1' : 'any'} value={value ?? ''} onChange={(event) => updateValue(event.target.value === '' ? '' : Number(event.target.value))} disabled={isSaving} aria-label={`Value for ${setting.key}`} />
        ) : (
          <Input value={value ?? ''} onChange={(event) => updateValue(event.target.value)} disabled={isSaving} aria-label={`Value for ${setting.key}`} />
        )}
        {validationError && <p role="alert" className="mt-2 flex items-center gap-1 text-xs text-danger-600"><AlertCircle size={13} />{validationError}</p>}
      </div>

      <div className="flex items-center justify-end gap-2">
        {isSaving && <span className="flex items-center gap-1 text-xs text-ink-500"><Loader2 size={14} className="animate-spin" />Saving</span>}
        {!reserved && !isSaving && !dirty && type === 'bool' && <span className="flex items-center gap-1 text-xs text-emerald-700"><Check size={14} />Saved</span>}
        {!reserved && type !== 'bool' && <>
          {dirty && <Button type="button" size="sm" variant="ghost" onClick={() => { setValue(setting.value); setDirty(false); setValidationError(''); }} title="Discard unsaved changes"><RotateCcw size={15} /></Button>}
          <Button type="button" size="sm" onClick={() => handleSave()} disabled={isSaving || !dirty}><Save size={14} className="mr-1" />Save</Button>
        </>}
      </div>
      <ConfirmDialog
        open={pendingConsentValue === false}
        onClose={() => setPendingConsentValue(null)}
        onConfirm={() => {
          setPendingConsentValue(null);
          setValue(false);
          setDirty(true);
          handleSave(false);
        }}
        title="Disable transcript consent requirement?"
        description="Transcript analysis may process consultation content without recorded consent. This policy change will be written to the audit log."
        confirmLabel="Disable requirement"
        danger
        loading={isSaving}
      />
    </article>
  );
}
