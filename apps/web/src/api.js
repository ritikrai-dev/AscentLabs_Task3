const base = import.meta.env.VITE_API_BASE_URL || '';
let csrfToken;

async function readCsrf() {
  const response = await fetch(`${base}/api/v1/auth/csrf`, { credentials: 'include' });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error?.message || 'Could not start a secure session.');
  csrfToken = payload.data.csrfToken;
}

export async function api(path, { method = 'GET', body, formData } = {}) {
  const options = { method, credentials: 'include', headers: {} };
  if (method !== 'GET' && method !== 'HEAD') { if (!csrfToken) await readCsrf(); options.headers['x-csrf-token'] = csrfToken; }
  if (formData) options.body = formData;
  else if (body !== undefined) { options.headers['Content-Type'] = 'application/json'; options.body = JSON.stringify(body); }
  const response = await fetch(`${base}/api/v1${path}`, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) { if (response.status === 403 && payload.error?.code === 'CSRF_INVALID') csrfToken = undefined; throw new Error(payload.error?.message || 'Request failed.'); }
  if (path === '/auth/login' || path === '/auth/register') { csrfToken = undefined; await readCsrf(); }
  if (path === '/auth/logout') csrfToken = undefined;
  return payload.data;
}
export const formatMoney = (minor = 0, currency = 'INR') => new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(minor / 100);
export const formatDate = (value, timezone) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', ...(timezone ? { timeZone: timezone } : {}) }).format(new Date(value));
