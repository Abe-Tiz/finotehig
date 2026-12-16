export const ALLOWED_MIME = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png',
];

export const MAX_MB = Number(import.meta.env.VITE_MAX_UPLOAD_MB || 25);

export function validateFile(file) {
  if (!file) throw new Error('No file selected');
  if (!ALLOWED_MIME.includes(file.type)) {
    throw new Error('Only PDF, DOCX, JPG, JPEG, PNG files are allowed.');
  }
  if (file.size > MAX_MB * 1024 * 1024) {
    throw new Error(`Maximum file size is ${MAX_MB} MB.`);
  }
  return true;
}

export function humanFileSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function downloadBlobResponse(promise, fileName) {
  const { data } = await promise;
  const url = URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'download';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}


// src/lib/upload.js
import { api } from '../api/client';

export async function uploadFile(file) {
  const fd = new FormData();
  fd.append('file', file);
  const res = await api.post('/documents/upload', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data?.data ?? res.data;
}