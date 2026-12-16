import { useState } from 'react';
import { validateFile } from '../lib/upload';

export function useFileUpload() {
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);

  const pick = (f) => {
    setError(null);
    try {
      validateFile(f);
      setFile(f);
    } catch (e) {
      setError(e.message);
      setFile(null);
    }
  };

  const reset = () => {
    setFile(null);
    setError(null);
  };

  return { file, error, pick, reset };
}