import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Wand2, ChevronRight, ChevronLeft, Check, X, Lock } from 'lucide-react';

import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { Textarea } from '../../../../shared/components/ui/Textarea';
import { Stepper } from '../../../../shared/components/ui/Stepper';

import { useCreatePermission, usePermissions, usePermissionModules } from '../../../../hooks/queries/usePermissionsQuery';
import { useCreateRole, useBulkGrantPermissions, useAssignRole } from '../../../../hooks/queries/useRolesQuery';
import { useCreateUser, useUserPermissions } from '../../../../hooks/queries/useUsersQuery';

import { EffectivePermissionsPreview } from './EffectivePermissionsPreview';
import { ImpersonationPreview } from './ImpersonationPreview';
import { debug } from '../../../../lib/debug';

const log = debug('rbac-builder');

const STEPS = [
  { id: 'intro',      label: 'Intro' },
  { id: 'permission', label: 'Permission' },
  { id: 'role',       label: 'Role' },
  { id: 'grant',      label: 'Grant' },
  { id: 'user',       label: 'User' },
  { id: 'preview',    label: 'Preview' },
];

export default function RbacBuilderPage() {
  const navigate = useNavigate();

  useEffect(() => {
    log.info('mounted');
    return () => log.info('unmounted');
  }, []);

  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState({
    // Permission is now module + action (code is derived)
    permission: { module: '', action: '', description: '' },
    role: { name: '', slug: '', description: '' },
    extraCodes: [],
    user: { full_name: '', email: '', phone: '', password: '' },
  });
  const [created, setCreated] = useState({
    permissionId: null,
    permissionCode: null,
    roleId: null,
    userId: null,
  });

  const createPermission = useCreatePermission();
  const createRole = useCreateRole();
  const bulkGrant = useBulkGrantPermissions();
  const createUser = useCreateUser();
  const assignRole = useAssignRole();

  const { data: modulesResp, isLoading: modulesLoading } = usePermissionModules();
  const { data: allPerms = [] } = usePermissions();
  const { data: effective } = useUserPermissions(created.userId);

  const modules = useMemo(() => modulesResp?.modules || [], [modulesResp]);

  // Derived code from selected module + action
  const derivedCode = draft.permission.module && draft.permission.action
    ? `${draft.permission.module}.${draft.permission.action}`
    : '';

  // Available actions for the selected module
  const availableActions = useMemo(() => {
    const found = modules.find((m) => m.module === draft.permission.module);
    return found?.actions || [];
  }, [modules, draft.permission.module]);

  // Auto-clear action if module changes and current action is invalid
  useEffect(() => {
    const { module, action } = draft.permission;
    if (module && action && !availableActions.includes(action)) {
      log.info('action auto-cleared — not valid for module', module);
      setDraft((d) => ({ ...d, permission: { ...d.permission, action: '' } }));
    }
  }, [draft.permission.module, draft.permission.action, availableActions]);

  // ── Navigation ──────────────────────────────────────────────
  const next = () => {
    log.info('advance → step', step + 1);
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };
  const back = () => {
    log.info('back → step', step - 1);
    setStep((s) => Math.max(0, s - 1));
  };

  // ── Step actions ─────────────────────────────────────────────
  const submitPermission = async () => {
    const { module, action, description } = draft.permission;

    // Client-side validation (backend also validates)
    if (!module) return toast.error('Select a module');
    if (!action) return toast.error('Select an action');
    if (!modules.some((m) => m.module === module)) {
      return toast.error(`Unknown module: ${module}`);
    }
    if (!availableActions.includes(action)) {
      return toast.error(`Invalid action "${action}" for module "${module}"`);
    }

    const body = {
      code: derivedCode,
      module,
      action,
      description,
    };

    log.info('creating permission', body);

    try {
      const res = await createPermission.mutateAsync(body);
      const id = res?.data?.data?._id;
      setCreated((c) => ({ ...c, permissionId: id, permissionCode: derivedCode }));
      toast.success('Permission created');
      next();
    } catch (e) {
      log.err('permission create failed', e);
      toast.error(e?.message || 'Failed to create permission');
    }
  };

  const submitRole = async () => {
    if (!draft.role.name || !draft.role.slug) {
      return toast.error('Role name and slug are required');
    }
    try {
      const body = {
        name: draft.role.name,
        slug: draft.role.slug,
        description: draft.role.description,
        permissions: [created.permissionCode].filter(Boolean),
      };
      log.info('creating role', body);
      const res = await createRole.mutateAsync(body);
      const id = res?.data?.data?._id;
      setCreated((c) => ({ ...c, roleId: id }));
      toast.success('Role created');
      next();
    } catch (e) {
      log.err('role create failed', e);
      toast.error(e?.message || 'Failed to create role');
    }
  };

  const submitGrant = async () => {
    if (!draft.extraCodes.length) {
      log.info('no extra permissions to grant — skipping');
      return next();
    }
    try {
      log.info('bulk granting', draft.extraCodes);
      await bulkGrant.mutateAsync({
        id: created.roleId,
        body: { permission_codes: draft.extraCodes },
      });
      toast.success('Permissions granted');
      next();
    } catch (e) {
      log.err('bulk grant failed', e);
      toast.error(e?.message || 'Failed to grant');
    }
  };

  const submitUser = async () => {
    if (!draft.user.full_name || !draft.user.email || !draft.user.password) {
      return toast.error('Name, email, and password are required');
    }
    try {
      const body = {
        ...draft.user,
        user_type: 'support',
        role_slugs: [draft.role.slug],
      };
      log.info('creating user', { ...body, password: '***' });
      const res = await createUser.mutateAsync(body);
      const user = res?.data?.data?.user;
      setCreated((c) => ({ ...c, userId: user?.id || user?._id }));
      toast.success('User created');
      next();
    } catch (e) {
      log.err('user create failed', e);
      toast.error(e?.message || 'Failed to create user');
    }
  };

  const finish = () => {
    log.info('builder complete', created);
    toast.success('RBAC setup complete');
    navigate('/app/admin/users');
  };

  const reset = () => {
    log.info('resetting wizard');
    setStep(0);
    setDraft({
      permission: { module: '', action: '', description: '' },
      role: { name: '', slug: '', description: '' },
      extraCodes: [],
      user: { full_name: '', email: '', phone: '', password: '' },
    });
    setCreated({ permissionId: null, permissionCode: null, roleId: null, userId: null });
  };

  // ── Render ──────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center">
          <Wand2 size={20} className="text-brand-700" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-navy-900">RBAC Builder</h1>
          <p className="text-sm text-ink-500">
            Create a permission → role → grant → user → preview. Everything canonical.
          </p>
        </div>
      </div>

      <div className="card card-body">
        <Stepper steps={STEPS} current={step} />
      </div>

      <div className="card">
        <div className="card-header flex items-center justify-between">
          <h2 className="font-semibold text-navy-900">{STEPS[step].label}</h2>
          {derivedCode && step >= 1 && step <= 4 && (
            <span className="chip chip-progress">
              <Lock size={12} className="mr-1" /> {derivedCode}
            </span>
          )}
        </div>

        <div className="card-body">
          {step === 0 && <IntroStep />}

          {step === 1 && (
            <PermissionStep
              value={draft.permission}
              onChange={(p) => setDraft((d) => ({ ...d, permission: p }))}
              modules={modules}
              loadingModules={modulesLoading}
              availableActions={availableActions}
              derivedCode={derivedCode}
            />
          )}

          {step === 2 && (
            <RoleStep
              value={draft.role}
              onChange={(r) => setDraft((d) => ({ ...d, role: r }))}
              permissionCode={created.permissionCode}
            />
          )}

          {step === 3 && (
            <GrantStep
              value={draft.extraCodes}
              onChange={(codes) => setDraft((d) => ({ ...d, extraCodes: codes }))}
              allPerms={allPerms}
              excludeCode={created.permissionCode}
            />
          )}

          {step === 4 && (
            <UserStep
              value={draft.user}
              onChange={(u) => setDraft((d) => ({ ...d, user: u }))}
              roleSlug={draft.role.slug}
            />
          )}

          {step === 5 && created.userId && (
            <PreviewStep
              userId={created.userId}
              permissions={effective?.permissions || []}
            />
          )}
        </div>

        <div className="card-footer flex items-center justify-between">
          <div className="text-xs text-ink-500">
            Step {step + 1} of {STEPS.length}
          </div>
          <div className="flex gap-2">
            {step > 0 && step < STEPS.length - 1 && (
              <Button variant="ghost" onClick={back}>
                <ChevronLeft size={14} className="mr-1" /> Back
              </Button>
            )}
            {step > 0 && (
              <Button variant="ghost" onClick={reset}>
                <X size={14} className="mr-1" /> Reset
              </Button>
            )}

            {step === 0 && (
              <Button onClick={next}>
                Get started <ChevronRight size={14} className="ml-1" />
              </Button>
            )}
            {step === 1 && (
              <Button
                onClick={submitPermission}
                disabled={createPermission.isPending || !derivedCode}
              >
                {createPermission.isPending ? 'Creating…' : 'Create permission'}
              </Button>
            )}
            {step === 2 && (
              <Button onClick={submitRole} disabled={createRole.isPending}>
                {createRole.isPending ? 'Creating…' : 'Create role'}
              </Button>
            )}
            {step === 3 && (
              <Button onClick={submitGrant} disabled={bulkGrant.isPending}>
                {bulkGrant.isPending ? 'Granting…' : 'Grant & continue'}
              </Button>
            )}
            {step === 4 && (
              <Button onClick={submitUser} disabled={createUser.isPending}>
                {createUser.isPending ? 'Creating…' : 'Create user'}
              </Button>
            )}
            {step === 5 && (
              <Button onClick={finish}>
                <Check size={14} className="mr-1" /> Done
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────
// Sub-steps
// ────────────────────────────────────────────────────────────────
function IntroStep() {
  return (
    <div className="space-y-3 text-sm text-ink-600">
      <p>This builder walks you through the four moving parts of RBAC:</p>
      <ol className="list-decimal list-inside space-y-1">
        <li><strong>Permission</strong> — a canonical capability from the system registry</li>
        <li><strong>Role</strong> — a named set of permissions</li>
        <li><strong>Grant</strong> — optionally add more canonical permissions to the role</li>
        <li><strong>User</strong> — an account assigned that role</li>
        <li><strong>Preview</strong> — see exactly what that user can do</li>
      </ol>
      <p className="text-xs text-ink-500">
        Only modules and actions that exist in the backend can be selected.
      </p>
    </div>
  );
}

function PermissionStep({
  value,
  onChange,
  modules = [],
  loadingModules,
  availableActions = [],
  derivedCode,
}) {
  const set = (k, v) => onChange({ ...value, [k]: v });

  return (
    <div className="space-y-4">
      {/* Module */}
      <div>
        <label className="label">Module</label>
        <select
          className="input"
          value={value.module}
          onChange={(e) => set('module', e.target.value)}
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
          Only modules that exist in the backend are listed.
        </p>
      </div>

      {/* Action */}
      <div>
        <label className="label">Action</label>
        <select
          className="input"
          value={value.action}
          onChange={(e) => set('action', e.target.value)}
          disabled={!value.module}
          required
        >
          <option value="">
            {value.module ? 'Select an action' : 'Select a module first'}
          </option>
          {availableActions.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <p className="helper-text">
          Actions available in the selected module.
        </p>
      </div>

      {/* Code (auto) */}
      <div>
        <label className="label flex items-center gap-1">
          <Lock size={12} /> Code (auto-generated)
        </label>
        <Input value={derivedCode} readOnly disabled placeholder="module.action" />
        <p className="helper-text">
          Derived from module + action. Cannot be edited.
        </p>
      </div>

      {/* Description */}
      <div>
        <label className="label">Description</label>
        <Textarea
          rows={2}
          value={value.description}
          onChange={(e) => set('description', e.target.value)}
          placeholder="What does this permission grant?"
        />
      </div>
    </div>
  );
}

function RoleStep({ value, onChange, permissionCode }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  return (
    <div className="space-y-4">
      {permissionCode && (
        <div className="banner-info">
          <div>
            This role will initially include the permission{' '}
            <span className="chip chip-progress">{permissionCode}</span>.
          </div>
        </div>
      )}
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label className="label">Name</label>
          <Input
            value={value.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="Billing Officer"
          />
        </div>
        <div>
          <label className="label">Slug</label>
          <Input
            value={value.slug}
            onChange={(e) => set('slug', e.target.value)}
            placeholder="billing-officer"
          />
        </div>
      </div>
      <div>
        <label className="label">Description</label>
        <Textarea
          rows={2}
          value={value.description}
          onChange={(e) => set('description', e.target.value)}
        />
      </div>
    </div>
  );
}

function GrantStep({ value, onChange, allPerms = [], excludeCode }) {
  const toggle = (code) =>
    onChange(value.includes(code) ? value.filter((c) => c !== code) : [...value, code]);

  const grouped = allPerms
    .filter((p) => p.code !== excludeCode && p.source !== 'seed')
    .reduce((acc, p) => {
      const mod = p.module || 'other';
      (acc[mod] = acc[mod] || []).push(p);
      return acc;
    }, {});

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-500">
        Optional — add more canonical permissions to this role.
      </p>
      {Object.keys(grouped).length === 0 ? (
        <p className="text-sm text-ink-500">No additional permissions available.</p>
      ) : (
        Object.entries(grouped).map(([mod, list]) => (
          <div key={mod}>
            <div className="text-xs font-semibold text-ink-500 uppercase mb-2">{mod}</div>
            <div className="flex flex-wrap gap-2">
              {list.map((p) => (
                <button
                  key={p.code}
                  type="button"
                  onClick={() => toggle(p.code)}
                  className={`chip ${value.includes(p.code) ? 'chip-progress' : 'chip-archived'}`}
                >
                  {p.code}
                </button>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

function UserStep({ value, onChange, roleSlug }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-500">
        This account will be created with role{' '}
        <span className="chip chip-progress">{roleSlug || '—'}</span>.
      </p>
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label className="label">Full name</label>
          <Input value={value.full_name} onChange={(e) => set('full_name', e.target.value)} />
        </div>
        <div>
          <label className="label">Email</label>
          <Input type="email" value={value.email} onChange={(e) => set('email', e.target.value)} />
        </div>
        <div>
          <label className="label">Phone</label>
          <Input value={value.phone} onChange={(e) => set('phone', e.target.value)} />
        </div>
        <div>
          <label className="label">Password</label>
          <Input type="password" value={value.password} onChange={(e) => set('password', e.target.value)} />
        </div>
      </div>
    </div>
  );
}

function PreviewStep({ userId, permissions }) {
  return (
    <div className="space-y-6">
      <EffectivePermissionsPreview permissions={permissions} />
      <ImpersonationPreview userId={userId} permissions={permissions} />
    </div>
  );
}