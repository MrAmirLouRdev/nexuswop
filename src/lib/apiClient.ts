const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';
const API_BASE = RAW_API_BASE.replace(/\/+$/, '');

let inMemoryCsrfToken = '';
let unauthorizedListener: (() => void) | null = null;

export function setCsrfToken(token: string): void {
  inMemoryCsrfToken = token || '';
}

export function getCsrfToken(): string {
  return inMemoryCsrfToken;
}

export function onApiUnauthorized(cb: (() => void) | null): void {
  unauthorizedListener = cb;
}

export function buildApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const url = buildApiUrl(input);
  const method = (init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers);

  if (
    ['POST', 'PATCH', 'PUT', 'DELETE'].includes(method) &&
    inMemoryCsrfToken &&
    !headers.has('X-CSRF-Token')
  ) {
    headers.set('X-CSRF-Token', inMemoryCsrfToken);
  }

  const res = await fetch(url, {
    ...init,
    method,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && unauthorizedListener && !input.startsWith('/api/auth/login') && !input.startsWith('/api/auth/me')) {
    inMemoryCsrfToken = '';
    unauthorizedListener();
  }

  return res;
}
