import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAIAction } from '../../../../hooks/queries/useAISimpleFeature';
import { SimpleAIFeaturePage } from '../../../../shared/ai/SimpleAIFeaturePage';
import { ModuleGuard } from '../../../../shared/ai/ModuleGuard';

export default function TranslationPage() {
  const { id } = useParams();
  const [targetLang, setTargetLang] = useState('am');
  const [text, setText] = useState('');
  const translate = useAIAction('/ai/translate');

  return (
    <ModuleGuard moduleKey="translation">
      <SimpleAIFeaturePage
        title="Translate"
        description="Translate legal text between Amharic and English."
        form={
          <div className="space-y-3">
            <select value={targetLang} onChange={(e) => setTargetLang(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm">
              <option value="am">Amharic</option>
              <option value="en">English</option>
            </select>
            {!id && <textarea value={text} onChange={(e) => setText(e.target.value)} className="w-full border rounded-lg p-2 text-sm min-h-[120px]" placeholder="Paste text here..." />}
          </div>
        }
        result={translate.data}
        isRunning={translate.isPending}
        onRun={() => translate.mutate({ document_id: id, text: id ? undefined : text, target_lang: targetLang })}
        runLabel="Translate"
        error={translate.error?.message}
      >
        {translate.data && <p className="text-sm text-slate-700 whitespace-pre-wrap">{translate.data.translation}</p>}
      </SimpleAIFeaturePage>
    </ModuleGuard>
  );
}