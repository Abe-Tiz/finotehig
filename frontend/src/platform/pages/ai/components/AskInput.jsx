import { useState } from 'react';
import { Send } from 'lucide-react';
import { Button } from '../../../../shared/components/ui/Button';

export function AskInput({ onSubmit, pending }) {
  const [value, setValue] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const q = value.trim();
    if (!q || pending) return;
    onSubmit(q);
    setValue('');
  };

  return (
    <form onSubmit={submit} className="card card-body flex gap-2 items-center">
      <input
        className="input flex-1"
        placeholder="Ask a legal question…"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={pending}
        autoFocus
      />
      <Button type="submit" disabled={pending || !value.trim()}>
        {pending ? 'Thinking…' : <><Send size={14} className="mr-1" /> Ask</>}
      </Button>
    </form>
  );
}