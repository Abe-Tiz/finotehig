import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Lock } from 'lucide-react';
import { Modal } from '../../../../shared/components/ui/Modal';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { Textarea } from '../../../../shared/components/ui/Textarea';
import {
  useCreatePermission,
  useUpdatePermission,
  useDeletePermission,
  usePermissionModules,
} from '../../../../hooks/queries/usePermissionsQuery';
import { debug } from '../../../../lib/debug';

const log = debug('permissions');

export function PermissionEditorDialog({ open, onClose, permission }) {
  const create = useCreatePermission();
  const update = useUpdatePermission();
  const remove = useDeletePermission();
  const { data: modulesResp, isLoading: loadingModules } = usePermissionModules();

  const modules = useMemo(
    () => modulesResp?.modules || [],
    [modulesResp]
  );

  const [form, setForm] = useState({
    module: '',
    action: '',
    description: '',
  });

  // Auto-derived code
  const derivedCode = form.module && form.action
    ? `${form.module}.${form.action}`
    : '';

  // Hydrate when editing
  useEffect(() => {
    if (permission) {
      setForm({
        module: permission.module || '',
        action: permission.action || '',
        description: permission.description || '',
      });
    } else {
      setForm({ module: '', action: '', description: '' });
    }
  }, [permission, open]);

  // Available actions for the selected module
  const availableActions = useMemo(() => {
    const found = modules.find((m) => m.module === form.module);
    return found?.actions || [];
  }, [modules, form.module]);

  // Auto-clear action if module changes and action is no longer valid
  useEffect(() => {
    if (form.module && form.action && !availableActions.includes(form.action)) {
      log.info('action cleared — not valid for module', form.module);
      setForm((f) => ({ ...f, action: '' }));
    }
  }, [form.module, form.action, availableActions]);

  const submit = async (e) => {
    e.preventDefault();

    if (!form.module) return toast.error('Select a module');
    if (!form.action) return toast.error('Select an action');

    const body = {
      code: derivedCode,
      module: form.module,
      action: form.action,
      description: form.description,
    };

    log.info('submitting permission', body);

    try {
      if (permission) {
        await update.mutateAsync({ id: permission._id, body });
        toast.success('Permission updated');
      } else {
        await create.mutateAsync(body);
        toast.success('Permission created');
      }
      onClose?.();
    } catch (err) {
      log.err('submit failed', err);
      toast.error(err?.message || 'Failed to save permission');
    }
  };

  const onDelete = async () => {
    if (!permission) return;
    if (!window.confirm(`Delete ${permission.code}?`)) return;
    try {
      await remove.mutateAsync(permission._id);
      toast.success('Deleted');
      onClose?.();
    } catch (err) {
      log.err('delete failed', err);
      toast.error(err?.message || 'Failed to delete');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={permission ? 'Edit permission' : 'New permission'}>
      <form onSubmit={submit} className="space-y-4">
        {/* Module select */}
        <div>
          <label className="label">Module</label>
          <select
            className="input"
            value={form.module}
            onChange={(e) => setForm({ ...form, module: e.target.value })}
            disabled={loadingModules}
            required
          >
            <option value="">
              {loadingModules ? 'Loading modules…' : 'Select a module'}
            </option>
            {modules.map((m) => (
              <option key={m.module} value={m.module}>
                {m.module}
              </option>
            ))}
          </select>
          <p className="helper-text">
            Only modules that exist in the system are listed.
          </p>
        </div>

        {/* Action select */}
        <div>
          <label className="label">Action</label>
          <select
            className="input"
            value={form.action}
            onChange={(e) => setForm({ ...form, action: e.target.value })}
            disabled={!form.module}
            required
          >
            <option value="">
              {form.module ? 'Select an action' : 'Select a module first'}
            </option>
            {availableActions.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
          <p className="helper-text">
            Actions available in the selected module.
          </p>
        </div>

        {/* Auto-derived code (read-only) */}
        <div>
          <label className="label flex items-center gap-1">
            <Lock size={12} /> Code (auto-generated)
          </label>
          <Input
            value={derivedCode}
            readOnly
            disabled
            placeholder="module.action"
          />
          <p className="helper-text">
            The code is derived from module + action and cannot be edited manually.
          </p>
        </div>

        {/* Description */}
        <div>
          <label className="label">Description</label>
          <Textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="What does this permission grant?"
          />
        </div>

        {/* Actions */}
        <div className="flex justify-between gap-2">
          {permission && (
            <Button
              type="button"
              variant="danger"
              onClick={onDelete}
              disabled={remove.isPending}
            >
              Delete
            </Button>
          )}
          <div className="flex gap-2 ml-auto">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={create.isPending || update.isPending || !derivedCode}
            >
              {permission ? 'Save' : 'Create'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}