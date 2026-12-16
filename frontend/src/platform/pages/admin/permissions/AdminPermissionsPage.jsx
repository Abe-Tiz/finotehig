import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { usePermissions } from '../../../../hooks/queries/usePermissionsQuery';
import { Button } from '../../../../shared/components/ui/Button';
import { Skeleton } from '../../../../shared/components/ui/Skeleton';
import { PermissionEditorDialog } from './PermissionEditorDialog';
import { Search } from 'lucide-react';

export default function AdminPermissionsPage() {
  const { t } = useTranslation();
  const { data: perms = [], isLoading } = usePermissions();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

//   const grouped = perms.reduce((acc, p) => {
//     const mod = p.module || 'other';
//     (acc[mod] = acc[mod] || []).push(p);
//     return acc;
//   }, {});



  const [query, setQuery] = useState('');
const filtered = perms.filter((p) =>
  !query || p.code.toLowerCase().includes(query.toLowerCase())
);
const grouped = filtered.reduce((acc, p) => {
  const mod = p.module || 'other';
  (acc[mod] = acc[mod] || []).push(p);
  return acc;
}, {});


  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">{t('adminAccess.permissions_title')}</h1>
          <p className="text-sm text-ink-500">{t('adminAccess.permissions_subtitle')}</p>
        </div>
        <Button onClick={() => { setEditing(null); setOpen(true); }}>
          <Plus size={16} className="mr-1" /> {t('adminAccess.new_permission')}
        </Button>
      </div>

      <div className="relative">
  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
  <input
    className="input pl-9"
    placeholder={t('adminAccess.permission_search')}
    value={query}
    onChange={(e) => setQuery(e.target.value)}
  />
</div>

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([mod, list]) => (
            <div key={mod} className="card">
              <div className="card-header font-semibold text-navy-900">{mod}</div>
              <div className="card-body flex flex-wrap gap-2">
                {list.map((p) => (
                  <button
                    key={p._id}
                    onClick={() => { setEditing(p); setOpen(true); }}
                    className="chip chip-archived hover:chip-progress"
                  >
                    {p.code}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <PermissionEditorDialog open={open} onClose={() => setOpen(false)} permission={editing} />
    </div>
  );
}
