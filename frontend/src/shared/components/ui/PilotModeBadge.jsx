// src/shared/components/ui/PilotModeBadge.jsx
import { Badge } from './Badge';

export function PilotModeBadge({ show = true, className = '' }) {
  if (!show) return null;
  return (
    <Badge tone="info" className={className}>
      Free (Pilot)
    </Badge>
  );
}

export default PilotModeBadge;