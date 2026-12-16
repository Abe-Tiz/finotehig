import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';

export function LineItemsEditor({ items, onChange }) {
  const update = (i, patch) => {
    const next = [...items];
    next[i] = { ...next[i], ...patch };
    onChange(next);
  };
  const add = () => onChange([...items, { description: '', quantity: 1, unit_price_minor: 0 }]);
  const remove = (i) => onChange(items.filter((_, idx) => idx !== i));

  return (
    <div className="space-y-3">
      <div className="text-sm font-medium text-navy-900">Line items</div>
      {items.map((li, i) => (
        <div key={i} className="grid grid-cols-12 gap-2 items-center">
          <div className="col-span-6">
            <Input placeholder="Description" value={li.description}
              onChange={(e) => update(i, { description: e.target.value })} />
          </div>
          <div className="col-span-2">
            <Input type="number" min="1" value={li.quantity}
              onChange={(e) => update(i, { quantity: Number(e.target.value) })} />
          </div>
          <div className="col-span-3">
            <Input type="number" min="0" value={li.unit_price_minor}
              onChange={(e) => update(i, { unit_price_minor: Number(e.target.value) })} />
          </div>
          <div className="col-span-1 text-right">
            <button type="button" className="text-danger-600 text-sm" onClick={() => remove(i)}>✕</button>
          </div>
        </div>
      ))}
      <Button type="button" variant="ghost" onClick={add}>+ Add line</Button>
    </div>
  );
}