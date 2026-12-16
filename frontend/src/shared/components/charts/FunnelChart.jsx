// src/shared/components/charts/FunnelChart.jsx
export function FunnelChart({ data }) {
  if (!data?.length) return null;
  const maxVal = data[0].value;

  return (
    <div className="flex flex-col gap-1 w-full mt-4">
      {data.map((step, idx) => {
        const widthPercent = (step.value / maxVal) * 100;
        return (
          <div key={idx} className="relative flex items-center justify-center group cursor-pointer" style={{ height: '32px' }}>
            <div 
              className={`h-full flex items-center justify-between px-3 text-xs text-white font-medium transition-all duration-300 group-hover:brightness-110`}
              style={{ 
                width: `${widthPercent}%`, 
                backgroundColor: step.color,
                clipPath: idx === data.length - 1 ? 'none' : 'polygon(0 0, 100% 0, 95% 100%, 5% 100%)' 
              }}
            >
              <span className="truncate">{step.name}</span>
              <span>{step.value}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}