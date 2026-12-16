// src/shared/components/form/FieldArray.jsx
/**
 * FieldArray
 * ──────────
 * Render-prop helper for repeatable field groups (line items, phone numbers, etc.).
 *
 * Usage:
 *   <FieldArray
 *     items={lineItems}
 *     onChange={setLineItems}
 *     blank={() => ({ description: '', qty: 1, unit_price_minor: 0 })}
 *     renderItem={(item, i, update, remove) => (
 *       <div className="flex gap-2">
 *         <Input value={item.description}
 *           onChange={(e) => update(i, { description: e.target.value })} />
 *         <Button variant="ghost" onClick={() => remove(i)}>×</Button>
 *       </div>
 *     )}
 *     renderAdd={(add) => (
 *       <Button variant="ghost" onClick={() => add()}>+ Add row</Button>
 *     )}
 *   />
 */
export function FieldArray({
  items = [],
  onChange,
  renderItem,
  renderAdd,
  blank = () => ({}),
  emptyState = null,
}) {
  const update = (index, patch) => {
    if (typeof patch === 'function') {
      const next = items.slice();
      next[index] = patch(next[index]);
      onChange?.(next);
      return;
    }
    const next = items.slice();
    next[index] = { ...next[index], ...patch };
    onChange?.(next);
  };

  const remove = (index) => {
    const next = items.slice();
    next.splice(index, 1);
    onChange?.(next);
  };

  const add = (value) => {
    onChange?.([...items, value ?? blank()]);
  };

  const move = (from, to) => {
    if (to < 0 || to >= items.length) return;
    const next = items.slice();
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange?.(next);
  };

  if (!items.length && emptyState) {
    return (
      <div className="space-y-3">
        {emptyState}
        {renderAdd && <div>{renderAdd(add)}</div>}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={i} data-index={i}>
          {renderItem(item, i, update, remove, move)}
        </div>
      ))}
      {renderAdd && <div>{renderAdd(add)}</div>}
    </div>
  );
}

export default FieldArray;