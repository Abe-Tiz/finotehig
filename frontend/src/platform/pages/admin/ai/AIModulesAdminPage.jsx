import { useEffect, useState, useCallback, useMemo } from 'react';
import { api } from '../../../../api/client';
import { Button } from '../../../../shared/components/ui/Button';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';
import { 
  ChevronDown, 
  RotateCcw, 
  Settings2, 
  Loader2, 
  ShieldCheck, 
  Users,
  Save
} from 'lucide-react';
import toast from 'react-hot-toast';

const SCOPES = ['global', 'role', 'org', 'user'];
const ROLES = ['lawyer', 'customer', 'admin', 'support'];

export default function AIModulesAdminPage() {
  const [scopeType, setScopeType] = useState('global');
  const [scopeId, setScopeId] = useState('');
  const [modules, setModules] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [savingFields, setSavingFields] = useState({});
  const [openAccordions, setOpenAccordions] = useState({});

  // 1. Fetch config
  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const r = await api.get('/admin/ai/modules', {
        params: { scope_type: scopeType, scope_id: scopeId || undefined },
      });
      setModules(r.data?.data?.modules || []);
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || 'Failed to load AI modules');
    } finally {
      setIsLoading(false);
    }
  }, [scopeType, scopeId]);

  useEffect(() => { load(); }, [load]);

  // 2. Toggle Enable/Disable (Optimistic)
  const toggle = async (key, enabled) => {
    // Update UI instantly
    setModules((prev) =>
      prev.map((m) => m.key === key ? { ...m, resolved: { ...m.resolved, enabled } } : m)
    );

    try {
      await api.patch(`/admin/ai/modules/${key}`, {
        scope_type: scopeType, scope_id: scopeId || null, enabled,
      });
      toast.success(`${key} ${enabled ? 'enabled' : 'disabled'}`);
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || 'Update failed');
      load(); // Revert on failure
    }
  };

  // 3. Update specific config key
  const updateConfig = async (moduleKey, field, value) => {
    const fieldId = `${moduleKey}.${field}`;
    setSavingFields((prev) => ({ ...prev, [fieldId]: true }));

    try {
      await api.patch(`/admin/ai/modules/${moduleKey}`, {
        scope_type: scopeType, scope_id: scopeId || null, config: { [field]: value },
      });
      toast.success('Setting saved', { id: fieldId });
      load(); 
    } catch (err) {
      toast.error(err?.response?.data?.error?.message || 'Update failed', { id: fieldId });
    } finally {
      setSavingFields((prev) => ({ ...prev, [fieldId]: false }));
    }
  };

  // 4. Reset to defaults
  const reset = async (key) => {
    if (!window.confirm(`Reset ${key} to default settings for ${scopeType} scope?`)) return;
    try {
      await api.delete(`/admin/ai/modules/${key}`, {
        params: { scope_type: scopeType, scope_id: scopeId || undefined },
      });
      toast.success('Reverted to default');
      load();
    } catch (err) {
      toast.error('Failed to reset');
    }
  };

  const toggleAccordion = (key) => {
    setOpenAccordions(prev => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto min-h-screen pb-24">
      
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Settings2 className="text-brand-700" />
          AI Module Configuration
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Enable, disable, and tune AI capabilities across the platform.
        </p>
      </div>

      {/* Scope Selector Bar */}
      <div className="flex flex-wrap items-center gap-4 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center gap-2 border-r border-slate-200 pr-4">
          <span className="text-sm font-bold text-slate-700">Target Scope</span>
        </div>
        
        <div className="flex bg-slate-100 p-1 rounded-xl">
          {SCOPES.map((s) => (
            <button
              key={s}
              onClick={() => { setScopeType(s); setScopeId(''); }}
              className={`px-4 py-1.5 text-sm font-semibold rounded-lg capitalize transition-all ${
                scopeType === s ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        {scopeType === 'role' && (
          <select
            value={scopeId}
            onChange={(e) => setScopeId(e.target.value)}
            className="border border-slate-300 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none bg-white font-medium"
          >
            <option value="">Select Role...</option>
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        )}

        {(scopeType === 'org' || scopeType === 'user') && (
          <input
            value={scopeId}
            onChange={(e) => setScopeId(e.target.value)}
            placeholder={`Enter ${scopeType} ID (ObjectId)`}
            className="border border-slate-300 rounded-xl px-3 py-2 text-sm w-80 focus:ring-2 focus:ring-brand-500 outline-none"
          />
        )}
      </div>

      {/* Modules List */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
      ) : modules.length === 0 ? (
        <div className="text-center p-12 bg-white border border-slate-200 rounded-2xl">
          <ShieldCheck className="mx-auto text-slate-300 mb-3" size={40} />
          <h3 className="text-lg font-bold text-slate-700">No modules found</h3>
          <p className="text-slate-500 text-sm mt-1">Try running the seed script to populate the database.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {modules.map((m) => {
            const isOpen = openAccordions[m.key];
            const schemaKeys = Object.keys(m.schema || {});

            return (
              <div key={m.key} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden transition-all duration-200">
                
                {/* Module Card Header */}
                <div className="p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  
                  {/* Left: Info */}
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-slate-900 text-lg">{m.label}</h3>
                      <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                        {m.key}
                      </span>
                    </div>
                    <p className="text-sm text-slate-500 mt-1 max-w-2xl">{m.description}</p>
                    
                    <div className="flex items-center gap-2 mt-3 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg">
                        <Users size={12} className="text-slate-400" /> Roles: <span className="capitalize text-slate-800">{m.allowed_roles?.join(', ')}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg">
                        <ShieldCheck size={12} className="text-slate-400" /> Perm: <span className="font-mono text-slate-800">{m.required_permission}</span>
                      </span>
                    </div>
                  </div>

                  {/* Right: Controls */}
                  <div className="flex items-center gap-4 shrink-0">
                    <Button
                      variant="ghost"
                      onClick={() => reset(m.key)}
                      className="text-rose-600 hover:bg-rose-50 border border-rose-200 h-9 px-3"
                    >
                      <RotateCcw size={14} className="mr-1.5" /> Reset
                    </Button>

                    {/* Custom Toggle Switch */}
                    <label className="flex items-center gap-3 cursor-pointer">
                      <div 
                        onClick={() => toggle(m.key, !m.resolved?.enabled)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                          m.resolved?.enabled ? 'bg-emerald-500' : 'bg-slate-300'
                        }`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                          m.resolved?.enabled ? 'translate-x-6' : 'translate-x-1'
                        }`} />
                      </div>
                      <span className={`text-sm font-bold ${m.resolved?.enabled ? 'text-emerald-700' : 'text-slate-500'}`}>
                        {m.resolved?.enabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </label>
                  </div>
                </div>

                {/* Advanced Settings Accordion */}
                {schemaKeys.length > 0 && (
                  <div className="border-t border-slate-100 bg-slate-50/50">
                    <button
                      onClick={() => toggleAccordion(m.key)}
                      className="w-full flex items-center justify-between px-5 py-3 text-sm font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Settings2 size={16} /> Advanced Settings ({schemaKeys.length})
                      </span>
                      <ChevronDown 
                        size={18} 
                        className={`transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} 
                      />
                    </button>

                    <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isOpen ? 'max-h-[1000px] opacity-100' : 'max-h-0 opacity-0'}`}>
                      <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 bg-white border-t border-slate-100">
                        {Object.entries(m.schema || {}).map(([field, spec]) => {
                          const value = m.resolved?.[field] ?? spec.default;
                          const isSaving = savingFields[`${m.key}.${field}`];

                          return (
                            <div key={field} className="space-y-1.5">
                              <label className="flex items-center justify-between text-xs font-bold text-slate-700 uppercase tracking-wide">
                                <span>{field.replace(/_/g, ' ')}</span>
                                {isSaving && <Loader2 size={12} className="text-brand-700 animate-spin" />}
                              </label>

                              {spec.type === 'bool' ? (
                                <div className="h-10 flex items-center">
                                  <input
                                    type="checkbox"
                                    checked={!!value}
                                    onChange={(e) => updateConfig(m.key, field, e.target.checked)}
                                    className="w-5 h-5 rounded border-slate-300 text-brand-700 focus:ring-brand-500 cursor-pointer"
                                  />
                                </div>
                              ) : spec.type === 'enum' ? (
                                <select
                                  value={value}
                                  onChange={(e) => updateConfig(m.key, field, e.target.value)}
                                  className="w-full h-10 border border-slate-200 rounded-xl px-3 text-sm focus:ring-2 focus:ring-brand-500 outline-none bg-white cursor-pointer"
                                >
                                  {spec.enum?.map((opt) => (
                                    <option key={opt} value={opt}>{opt}</option>
                                  ))}
                                </select>
                              ) : spec.type === 'list' ? (
                                <input
                                  defaultValue={Array.isArray(value) ? value.join(', ') : value}
                                  onBlur={(e) => {
                                    const arr = e.target.value.split(',').map((s) => s.trim()).filter(Boolean);
                                    updateConfig(m.key, field, arr);
                                  }}
                                  placeholder="Comma separated values"
                                  className="w-full h-10 border border-slate-200 rounded-xl px-3 text-sm focus:ring-2 focus:ring-brand-500 outline-none bg-white"
                                />
                              ) : (
                                <input
                                  type={spec.type === 'int' || spec.type === 'float' ? 'number' : 'text'}
                                  defaultValue={value}
                                  onBlur={(e) => {
                                    const v = spec.type === 'int' ? parseInt(e.target.value, 10)
                                            : spec.type === 'float' ? parseFloat(e.target.value)
                                            : e.target.value;
                                    updateConfig(m.key, field, v);
                                  }}
                                  className="w-full h-10 border border-slate-200 rounded-xl px-3 text-sm focus:ring-2 focus:ring-brand-500 outline-none bg-white"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}