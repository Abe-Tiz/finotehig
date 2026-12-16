import { Check } from 'lucide-react';

export function EffectivePermissionsPreview({ permissions = [] }) {
  if (!permissions.length) {
    return <p className="text-sm text-ink-500">No permissions assigned.</p>;
  }
  const grouped = permissions.reduce((acc, code) => {
    const mod = code.split('.')[0] || 'other';
    (acc[mod] = acc[mod] || []).push(code);
    return acc;
  }, {});
  return (
    <div className="space-y-4">
      <h3 className="font-semibold text-navy-900">Effective Permissions</h3>
      {Object.entries(grouped).map(([mod, list]) => (
        <div key={mod}>
          <div className="text-xs font-semibold text-ink-500 uppercase mb-2">{mod}</div>
          <ul className="grid md:grid-cols-2 gap-2">
            {list.map((code) => (
              <li key={code} className="flex items-center gap-2 text-sm text-ink-700">
                <Check size={14} className="text-success-600" /> {code}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}