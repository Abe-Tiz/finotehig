// src/platform/pages/ai/AskPage.jsx
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useAskAi } from '../../../hooks/queries/useAiQuery';
import { DisclaimerBanner } from './components/DisclaimerBanner';
import { AnswerPanel } from './components/AnswerPanel';
import { AskInput } from './components/AskInput';
import { AiUnavailableFallback } from './components/AiUnavailableFallback';

const SUGGESTIONS = [
  'What is a legal issue?',
  'Explain the concept of due process.',
  'How is a contract enforced in Ethiopia?',
  'What are the elements of a valid contract?',
];

export default function AskPage() {
  const [messages, setMessages] = useState([]);
  const ask = useAskAi();
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const submit = async (question) => {
    setMessages((m) => [...m, { role: 'user', text: question }]);

    try {
      const res = await ask.mutateAsync({ question });
      const data = res?.data ?? {};

      setMessages((m) => [...m, {
        role: 'assistant',
        text: data.answer || '—',
        citations: data.citations || [],
        guardrails: data.guardrails,
        model: data.model,
        latencyMs: data.latency_ms,
        usedGeneralKnowledge:
          data.answer_source === 'general' ||
          data.used_general_knowledge === true ||
          (data.citations?.length === 0 && data.answer?.length > 40),
      }]);
    } catch (err) {
      const code = err?.response?.data?.error?.code;
      setMessages((m) => [...m, {
        role: 'assistant',
        text:
          code === 'gemini_unavailable' ? 'AI is temporarily unavailable.' :
          code === 'ai_rate_limited'   ? 'Rate limit reached. Try again shortly.' :
          'Failed to answer.',
        failed: true,
      }]);
    }
  };

  return (
    <div className="space-y-4 max-w-4xl">
      <header>
        <h1 className="text-2xl font-bold text-navy-900">Ask</h1>
        <p className="text-sm text-ink-500 mt-1">
          Answers grounded in your documents. When there are none, general legal knowledge is used with an extra disclaimer.
        </p>
      </header>

      <DisclaimerBanner />

      <div
        ref={scrollRef}
        className="space-y-3 max-h-[60vh] overflow-y-auto pr-1"
      >
        {messages.length === 0 && (
          <div className="card card-body">
            <div className="text-sm text-ink-500 mb-3">Try one of these:</div>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => submit(s)}
                  className="text-sm px-3 py-1.5 rounded-full border border-ink-200 hover:border-brand-300 hover:bg-brand-50 text-ink-700"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          m.role === 'user' ? (
            <div key={i} className="card card-body bg-ink-50">
              <div className="text-xs uppercase text-ink-500 mb-1 tracking-wide">You</div>
              <div className="whitespace-pre-wrap text-ink-900">{m.text}</div>
            </div>
          ) : m.failed ? (
            <AiUnavailableFallback key={i} message={m.text} />
          ) : (
            <AnswerPanel
              key={i}
              answer={m.text}
              citations={m.citations}
              guardrails={m.guardrails}
              model={m.model}
              latencyMs={m.latencyMs}
              usedGeneralKnowledge={m.usedGeneralKnowledge}
            />
          )
        ))}
      </div>

      <AskInput onSubmit={submit} pending={ask.isPending} />
    </div>
  );
}