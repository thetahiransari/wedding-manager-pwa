const TOKEN_KEY = 'wm_cloudrun_token_v2';
const BASE_OVERRIDE_KEY = 'wm_api_base_override';

export function getApiBase() {
  const override = localStorage.getItem(BASE_OVERRIDE_KEY);
  if (override !== null && override.trim() !== '') return override.trim().replace(/\/+$/, '');
  return (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
}

export function setApiBaseOverride(url) {
  const clean = (url || '').trim().replace(/\/+$/, '');
  if (clean) localStorage.setItem(BASE_OVERRIDE_KEY, clean);
  else localStorage.removeItem(BASE_OVERRIDE_KEY);
}

export function getToken() {
  return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || '';
}

export function saveToken(token, remember = true) {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  if (!token) return;
  if (remember) localStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

const SLUG_MAP = {
  Guests_Master: 'guests',
  Baraat_Vehicles: 'vehicles',
  Tasks_Dispatch: 'tasks',
  Vendors_Budget: 'vendors',
  Run_Sheet: 'runsheet',
  Users_Roles: 'users',
  Photos_Log: 'photos',
};

async function apiRequest(endpoint, options = {}) {
  const base = getApiBase();
  const headers = { ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${base}${endpoint}`, {
    ...options,
    headers,
    body: options.body && !(options.body instanceof FormData) ? JSON.stringify(options.body) : options.body,
  });

  const contentType = res.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok || (payload && payload.ok === false)) {
    const err = new Error(payload?.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return payload;
}

export function subscribeLiveEvents(onEvent, onStatus) {
  const base = getApiBase();
  const es = new EventSource(`${base}/api/events`);
  es.onopen = () => onStatus?.(true);
  es.onmessage = (msg) => {
    try {
      const parsed = JSON.parse(msg.data);
      if (parsed.type === 'data_changed') onEvent?.(parsed);
    } catch {
      // ignore heartbeat/invalid frames
    }
  };
  es.onerror = () => onStatus?.(false);
  return () => es.close();
}

export async function apiHealth() {
  return apiRequest('/healthz');
}

export async function apiGetPublicConfig() {
  return apiRequest('/api/config');
}

export async function apiBootstrap() {
  return apiRequest('/api/bootstrap');
}

export async function apiLogin(phone, pin) {
  return apiRequest('/api/login', {
    method: 'POST',
    body: { phone, pin },
  });
}

export async function apiPublicSubmitGuest(row) {
  return apiRequest('/api/public/rsvp', {
    method: 'POST',
    body: row,
  });
}

export async function apiAddRow(sheet, row) {
  const slug = SLUG_MAP[sheet];
  return apiRequest(`/api/${slug}`, { method: 'POST', body: row });
}

export async function apiUpdateRow(sheet, id, row) {
  const slug = SLUG_MAP[sheet];
  return apiRequest(`/api/${slug}/${encodeURIComponent(id)}`, { method: 'PUT', body: row });
}

export async function apiDeleteRow(sheet, id) {
  const slug = SLUG_MAP[sheet];
  if (sheet === 'Photos_Log') {
    return apiRequest(`/api/photos/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }
  return apiRequest(`/api/${slug}/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function apiBulkImportGuests(guests, skipDuplicates = true) {
  return apiRequest('/api/guests/bulk', {
    method: 'POST',
    body: { guests, skipDuplicates },
  });
}

export async function apiBulkUpdateCardStatus(guestIds, status) {
  return apiRequest('/api/guests/bulk-status', {
    method: 'PATCH',
    body: { guestIds, status },
  });
}

export async function apiAutoAllocate(rebalanceAuto = false) {
  return apiRequest('/api/vehicles/auto-allocate', {
    method: 'POST',
    body: { rebalanceAuto },
  });
}

export async function apiSaveAttendance(guestId, present) {
  return apiRequest('/api/attendance', {
    method: 'POST',
    body: { guestId, present },
  });
}

export async function apiRecordVendorPayment(vendorId, { amount, note, date }) {
  return apiRequest(`/api/vendors/${encodeURIComponent(vendorId)}/payment`, {
    method: 'POST',
    body: { amount, note, date },
  });
}

export async function apiClearDoneTasks() {
  return apiRequest('/api/tasks/clear-done', { method: 'POST' });
}

export async function apiUploadPhotos(files, { uploaderName, eventTag }) {
  const form = new FormData();
  form.append('uploaderName', uploaderName || 'Guest');
  form.append('eventTag', eventTag || 'General');
  files.forEach((f) => form.append('photos', f));
  return apiRequest('/api/photos/upload', { method: 'POST', body: form });
}

export async function apiSaveConfig(config) {
  return apiRequest('/api/config', { method: 'PUT', body: { config } });
}

export async function apiGlobalSearch(q) {
  return apiRequest(`/api/search?q=${encodeURIComponent(q)}`);
}

export async function apiDownloadBackup() {
  const base = getApiBase();
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${base}/api/backup`, { headers });
  if (!res.ok) throw new Error('Backup download failed.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `wedding-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
