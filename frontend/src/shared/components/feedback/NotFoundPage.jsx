import { Link } from 'react-router-dom';
import { Button } from '../ui/Button';

export function NotFoundPage({ message = 'Page not found.' }) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-6">
      <h1 className="text-4xl font-bold text-navy-900">404</h1>
      <p className="mt-2 text-ink-500">{message}</p>
      <Link to="/" className="mt-6">
        <Button>Go home</Button>
      </Link>
    </div>
  );
}