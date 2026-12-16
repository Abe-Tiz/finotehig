import { useNavigate } from 'react-router-dom';
import { Star } from 'lucide-react';
import { Button } from './Button';

export function RateActionButton({ interactionType, interactionId, variant = 'default' }) {
  const navigate = useNavigate();

  if (!interactionId) return null;

  const handleRateClick = () => {
    navigate(`/app/ratings/submit?type=${interactionType}&id=${interactionId}`);
  };

  // Match the exact height and padding of your other table actions (h-8)
  const baseStyles = "h-8 px-3 text-sm font-medium transition-colors inline-flex items-center justify-center";
  
  const styleVariants = {
    default: "bg-amber-500 hover:bg-amber-600 text-white shadow-sm",
    ghost: "border border-amber-200 text-amber-700 hover:bg-amber-50 bg-white",
  };

  return (
    <Button 
      type="button"
      onClick={handleRateClick}
      variant={variant === 'ghost' ? 'ghost' : 'default'} 
      className={`${baseStyles} ${styleVariants[variant] || styleVariants.default}`}
    >
      <Star size={14} className="mr-1.5" /> Rate Lawyer
    </Button>
  );
}