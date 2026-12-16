import { Card } from '../../../../shared/components/ui/Card';
import { CaseStatusChip } from './CaseStatusChip';

export function CaseCard({ case: c }) {
  if (!c) return null;
  return (
    <Card>
      <div className="card-body space-y-2">
        <div className="flex items-start justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-lg font-semibold text-navy-900">{c.title}</h2>
            {c.case_number && (
              <div className="text-xs font-mono text-ink-500 mt-1">
                {c.case_number}
              </div>
            )}
          </div>
          <CaseStatusChip status={c.status} />
        </div>
        {c.client_name && (
          <div className="text-sm text-ink-600">Client: {c.client_name}</div>
        )}
      </div>
    </Card>
  );
}