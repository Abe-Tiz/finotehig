// src/platform/pages/search/FavoritesPage.jsx
import { Card } from '../../../shared/components/ui/Card';
import { Heart } from 'lucide-react';
import { EmptyState } from '../../../shared/components/ui/EmptyState';

export default function FavoritesPage() {
  return (
    <div className="max-w-4xl mx-auto py-8">
      <h1 className="text-2xl font-bold text-navy-900 mb-6">Saved Lawyers</h1>
      <Card>
        <EmptyState
          icon={Heart}
          title="Coming Soon"
          description="The favorites feature is currently being built."
        />
      </Card>
    </div>
  );
}