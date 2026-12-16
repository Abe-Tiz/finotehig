import { useState } from 'react';
import { Button } from '../../../../shared/components/ui/Button';

export function ChatPanel({ messages, currentUserId, disabled, onSend, sending }) {
  const [text, setText] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (!text.trim() || disabled) return;
    onSend(text.trim());
    setText('');
  };

  return (
    <div className="flex flex-col h-full border border-ink-200 rounded-lg bg-white">
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {messages.map((m, i) => {
          const isMine = m.sender_id === currentUserId || m.sender?.id === currentUserId;
          return (
            <div key={m.id || m._id || i} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] rounded-lg px-3 py-2 ${
                isMine ? 'bg-brand-600 text-white' : 'bg-ink-100 text-navy-900'}`}>
                <div className="text-sm whitespace-pre-wrap">{m.text || m.body}</div>
                <div className={`text-[10px] mt-1 ${isMine ? 'text-white/70' : 'text-ink-500'}`}>
                  {m.created_at ? new Date(m.created_at).toLocaleTimeString() : ''}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <form onSubmit={submit} className="border-t border-ink-200 p-3 flex gap-2">
        <input className="input flex-1"
          placeholder={disabled ? 'Session not active' : 'Type a message…'}
          value={text} onChange={(e) => setText(e.target.value)} disabled={disabled} />
        <Button type="submit" disabled={disabled || !text.trim() || sending}>Send</Button>
      </form>
    </div>
  );
}