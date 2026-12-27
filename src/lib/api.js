import { normalizePhone } from './logic';

const CUSTOM_URL_KEY = 'wm_apps_script_url_override';

export function getAppsScriptUrl() {
  const override = localStorage.getItem(CUSTOM_URL_KEY);
  if (override !== null && override.trim() !== '') return override.trim();
  return (import.meta.env.VITE_APPS_SCRIPT_URL || '').trim();
}

export function setAppsScriptUrlOverride(url) {
  const trimmed = (url || '').trim();
  if (trimmed) {
    localStorage.setItem(CUSTOM_URL_KEY, trimmed);
  } else {
    localStorage.removeItem(CUSTOM_URL_KEY);
  }
}

export function isLiveMode() {
  return Boolean(getAppsScriptUrl());
}

function requireAppsScriptUrl() {
  const url = getAppsScriptUrl();
  if (!url) {
    throw new Error(
      'Google Sheet is not connected yet. Tap "Connect Google Sheet" and paste your Apps Script /exec URL.'
    );
  }
  return url;
}

/* -------------------------------------------------------------------------- */
/* NETWORK HELPER (CORS-SAFE TEXT/PLAIN POST FOR APPS SCRIPT)                 */
/* -------------------------------------------------------------------------- */

async function postToAppsScript(payload) {
  const url = requireAppsScriptUrl();
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Apps Script HTTP error (${res.status})`);
  }
  const json = await res.json();
  if (!json.ok) {
    throw new Error(json.error || 'Google Sheets request failed.');
  }
  return json;
}

/* -------------------------------------------------------------------------- */
/* LIVE GOOGLE SHEETS & DRIVE API METHODS                                     */
/* -------------------------------------------------------------------------- */

export async function apiPing(overrideUrl) {
  const url = (overrideUrl || getAppsScriptUrl()).trim();
  if (!url) throw new Error('Please enter a valid Google Apps Script /exec URL.');
  const res = await fetch(`${url}?action=ping`);
  if (!res.ok) throw new Error(`HTTP ${res.status} — check Web App access is set to "Anyone".`);
  return res.json();
}

export async function apiLogin(phone, pin) {
  return postToAppsScript({
    action: 'login',
    phone: normalizePhone(phone),
    pin: String(pin).trim(),
  });
}

export async function apiGetAll(auth) {
  return postToAppsScript({ action: 'getAll', auth: auth || null });
}

export async function apiGetPublicConfig() {
  if (!isLiveMode()) {
    return { ok: true, config: null, attendance: {} };
  }
  return postToAppsScript({ action: 'getConfig' });
}

export async function apiPublicSubmitGuest(row) {
  return postToAppsScript({ action: 'publicSubmitGuest', row });
}

export async function apiAddRow(auth, sheet, row) {
  return postToAppsScript({ action: 'add', auth: auth || null, sheet, row });
}

export async function apiUpdateRow(auth, sheet, id, row) {
  return postToAppsScript({ action: 'update', auth: auth || null, sheet, id, row });
}

export async function apiDeleteRow(auth, sheet, id) {
  return postToAppsScript({ action: 'delete', auth: auth || null, sheet, id });
}

export async function apiAutoAllocate(auth, rebalanceAuto = false) {
  return postToAppsScript({ action: 'autoAllocate', auth: auth || null, rebalanceAuto });
}

export async function apiUploadPhoto(auth, { base64Data, mimeType, fileName, uploaderName, eventTag }) {
  return postToAppsScript({
    action: 'uploadPhoto',
    phone: auth?.phone,
    pin: auth?.pin,
    base64Data,
    mimeType,
    fileName,
    uploaderName,
    eventTag,
  });
}

export async function apiSaveConfig(auth, config) {
  return postToAppsScript({ action: 'saveConfig', auth: auth || null, config });
}

export async function apiSaveAttendance(auth, guestId, present) {
  return postToAppsScript({ action: 'saveAttendance', auth: auth || null, guestId, present });
}
