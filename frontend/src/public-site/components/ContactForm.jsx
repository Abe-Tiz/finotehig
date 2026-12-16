import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Button } from '../../shared/components/ui/Button';
import { Input } from '../../shared/components/ui/Input';
import { Textarea } from '../../shared/components/ui/Textarea';
import { api } from '../../api/client';

export function ContactForm({ contactEmail }) {
  const { t } = useTranslation();
  const [state, setState] = useState({ name: '', email: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/public/contact-messages', state);
      toast.success(t('contact.form.sent'));
      setState({ name: '', email: '', subject: '', message: '' });
    } catch (error) {
      toast.error(error?.message || t('contact.form.send_error'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <p className="text-sm text-ink-500">{t('contact.form.delivery_note')}</p>
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="contact-name">{t('contact.form.name')}</label>
          <Input id="contact-name" value={state.name} onChange={(e) => setState({ ...state, name: e.target.value })} autoComplete="name" required />
        </div>
        <div>
          <label className="label" htmlFor="contact-email">{t('contact.form.email')}</label>
          <Input id="contact-email" type="email" autoComplete="email" value={state.email} onChange={(e) => setState({ ...state, email: e.target.value })} required />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="contact-subject">{t('contact.form.subject')}</label>
        <Input id="contact-subject" value={state.subject} onChange={(e) => setState({ ...state, subject: e.target.value })} required />
      </div>
      <div>
        <label className="label" htmlFor="contact-message">{t('contact.form.message')}</label>
        <Textarea id="contact-message" rows={5} value={state.message} onChange={(e) => setState({ ...state, message: e.target.value })} required />
      </div>
      <Button type="submit" disabled={submitting}>
        {submitting ? t('contact.form.sending') : t('contact.form.send')}
      </Button>
    </form>
  );
}
