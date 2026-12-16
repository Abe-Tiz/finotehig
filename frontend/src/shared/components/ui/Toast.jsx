// src/shared/components/ui/Toast.jsx
import { Toaster } from 'react-hot-toast';

export function Toast() {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 3500,
        style: {
          background: '#fff',
          color: '#0f172a',
          border: '1px solid #e2e8f0',
          fontSize: '14px',
        },
      }}
    />
  );
}

export default Toast;