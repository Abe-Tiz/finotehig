import { Sparkles } from 'lucide-react';
import { Button } from '../../shared/components/ui/Button';
import { EmptyState } from '../../shared/components/ui/EmptyState'; 
import { Spinner } from '../../shared/components/ui/Spinner'; 

export function SimpleAIFeaturePage({
  title, description, form, result, isLoading = false, isRunning = false, onRun, runLabel = 'Run AI', error, children,
}) {
  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        {description && <p className="text-sm text-slate-500 mt-1">{description}</p>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-3">
          <div className="text-sm font-bold text-slate-700">Input</div>
          {form}
          <div className="pt-2">
            <Button onClick={onRun} disabled={isRunning} className="w-full bg-brand-500 hover:bg-brand-600 text-white">
              <Sparkles size={16} className="mr-2" />
              {isRunning ? 'Running…' : runLabel}
            </Button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
          <div className="text-sm font-bold text-slate-700 mb-3">Result</div>
          
          {/* ✅ Replaced Skeleton with Spinner */}
          {isLoading || isRunning ? (
            <div className="flex flex-col items-center justify-center py-12 animate-in fade-in duration-300">
              <Spinner size={40} />
              <p className="mt-4 text-sm text-slate-500 font-medium">Generating result...</p>
            </div>
          ) : error ? (
            <div className="text-sm text-rose-600">{String(error)}</div>
          ) : result ? (
            children
          ) : (
            <EmptyState title="Nothing yet" description="Fill in the form and click Run AI." />
          )}
        </div>
      </div>
    </div>
  );
}