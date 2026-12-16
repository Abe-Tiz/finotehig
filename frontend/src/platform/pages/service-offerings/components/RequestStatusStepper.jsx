import { CheckCircle2, Circle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const STEPS = ['requested', 'accepted', 'in_progress', 'delivered', 'completed'];

export function RequestStatusStepper({ currentStatus }) {
  const { t } = useTranslation();
  const currentIndex = STEPS.indexOf(currentStatus);

  return (
    <div className="flex items-center justify-between w-full max-w-2xl mx-auto my-6">
      {STEPS.map((step, index) => {
        const isActive = index <= currentIndex;
        const isCurrent = index === currentIndex;

        return (
          <div key={step} className="flex flex-col items-center relative flex-1">
            {/* Connecting Line */}
            {index !== 0 && (
              <div className={`absolute top-3 left-[-50%] right-[50%] h-0.5 ${isActive ? 'bg-brand-500' : 'bg-slate-200'}`} />
            )}
            
            {/* Icon */}
            <div className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center ${isActive ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-300'}`}>
              {isActive ? <CheckCircle2 size={16} /> : <Circle size={16} />}
            </div>
            
            {/* Label */}
            <span className={`text-[10px] uppercase font-bold mt-2 tracking-wider ${isCurrent ? 'text-brand-700' : 'text-slate-400'}`}>
              {t(`serviceRequests.status.${step}`)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
