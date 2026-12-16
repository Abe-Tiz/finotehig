// src/platform/pages/cases/components/CreateCustomerDialog.jsx
import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import * as usersApi from '../../../../api/endpoints/users';
import { api } from '../../../../api/client';

import { Modal } from '../../../../shared/components/ui/Modal';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';

function generateTempPassword() {
  const rand = () => Math.random().toString(36).slice(-6);
  return `Temp${rand()}!A1`;
}

export function CreateCustomerDialog({ open, onClose, onCreated }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ full_name: '', email: '', phone: '' });
  const [tempPassword, setTempPassword] = useState('');

  useEffect(() => {
    if (open) {
      setTempPassword(generateTempPassword());
      setForm({ full_name: '', email: '', phone: '' });
    }
  }, [open]);

  const create = useMutation({
    mutationFn: async (body) => {
      const res = await usersApi.createUser({
        ...body,
        password: tempPassword,
        user_type: 'customer',
        role_slugs: ['customer'],
      });

      try {
        await api.post('/auth/password/forgot', { identifier: body.email });
      } catch (err) {
        console.warn('[create-customer] reset email failed', err);
      }

      return res;
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['lawyer-customers'] });

      const created = res?.data?.data?.user || res?.data?.data || null;
      const id = created?.id || created?._id;

      if (id) {
        onCreated?.(id, {
          id,
          full_name: created.full_name || form.full_name.trim(),
          email: created.email || form.email.trim(),
          phone: created.phone || form.phone.trim() || null,
        });
      }

      toast.success('Customer created. A password-setup email has been sent.');
      onClose?.();
    },
    onError: (err) => {
      const code = err?.response?.data?.error?.code;
      const message =
        err?.response?.data?.error?.message ||
        err?.message ||
        'Failed to create customer';

      if (code === 'duplicate_resource') {
        toast.error('A user with that email or phone already exists.');
      } else if (code === 'validation_error') {
        const fields = err?.response?.data?.error?.details?.fields || {};
        const firstField = Object.keys(fields)[0];
        toast.error(fields[firstField]?.[0] || 'Please check the form values.');
      } else {
        toast.error(message);
      }
    },
  });

  const onSubmit = (e) => {
    e.preventDefault();

    const full_name = form.full_name.trim();
    const email = form.email.trim().toLowerCase();
    const phone = form.phone.trim();

    if (!full_name) return toast.error('Name is required');
    if (!email) return toast.error('Email is required');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return toast.error('Please enter a valid email address');
    }

    create.mutate({ full_name, email, phone: phone || undefined });
  };

  const handleClose = () => {
    if (create.isPending) return;
    onClose?.();
  };

  return (
    <Modal open={open} onClose={handleClose} title="New customer" size="md">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label">Full name</label>
          <Input
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            placeholder="e.g. Abebe Bekele"
            required
            autoFocus
            disabled={create.isPending}
          />
        </div>

        <div>
          <label className="label">Email</label>
          <Input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="customer@example.com"
            required
            disabled={create.isPending}
          />
        </div>

        <div>
          <label className="label">Phone (optional)</label>
          <Input
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="+251 911 111 111"
            disabled={create.isPending}
          />
        </div>

        <p className="text-xs text-ink-500">
          The customer will receive a password-setup email.
        </p>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={handleClose}
            disabled={create.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? 'Creating…' : 'Create customer'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}