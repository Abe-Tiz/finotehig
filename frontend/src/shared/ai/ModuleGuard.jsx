import { useAIModules } from '../../hooks/queries/useAIModules';
import { EmptyState } from '../../shared/components/ui/EmptyState'; // Adjust if your ui folder is elsewhere
import { Skeleton } from '../../shared/components/ui/Skeleton';
import { Spinner } from '../components/ui';

export function ModuleGuard({ moduleKey, children }) {
  const { data, isLoading } = useAIModules();
  if (isLoading) return <Spinner size={40} />;
  const available = (data?.modules || []).some((m) => m.key === moduleKey);
  if (!available) {
    return (
      <EmptyState
        title="This AI tool isn't available"
        description="The administrator has disabled it for your role."
      />
    );
  }
  return children;
}