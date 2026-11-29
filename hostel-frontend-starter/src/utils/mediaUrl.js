import { API_BASE_URL } from '../config/api';

/** Turn API-relative media paths into absolute URLs on the API host. */
export function resolveMediaUrl(fileUrl) {
  if (!fileUrl) return null;
  if (/^https?:\/\//i.test(fileUrl)) return fileUrl;
  const base = API_BASE_URL.replace(/\/$/, '');
  const path = fileUrl.startsWith('/') ? fileUrl : `/${fileUrl}`;
  return `${base}${path}`;
}