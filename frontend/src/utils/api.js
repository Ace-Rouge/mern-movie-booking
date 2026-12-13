const LOCAL_API_URL = 'http://localhost:5000';

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || LOCAL_API_URL
).replace(/\/+$/, '');

export function resolveMediaUrl(url) {
  if (typeof url !== 'string') return url;
  return url.replace(LOCAL_API_URL, API_BASE_URL);
}
