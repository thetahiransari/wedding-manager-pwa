import React, { useEffect, useState } from 'react';
import Modal from '../ui/Modal';
import { useApp } from '../../context/AppContext';
import { apiPing, isLiveMode, setAppsScriptUrlOverride } from '../../lib/api';
import { Database, Save } from 'lucide-react';

export default function SettingsModal({ open, onClose }) {
  const { user, config, saveConfig, live, appsScriptUrl, refreshData, setLive, notify } = useApp();
  const isAdmin = user?.Role === 'Admin';
  const [form, setForm] = useState(config);
  const [urlInput, setUrlInput] = useState(appsScriptUrl || '');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await apiPing(urlInput.trim());
      if (!res?.ok) throw new Error(res?.error || 'Connection failed.');
      notify(`Connected to: ${res.spreadsheet || 'Google Sheet'}!`);
    } catch (err) {
      notify(err.message || 'Could not reach Apps Script URL.', 'error');
    } finally {
      setTesting(false);
    }
  };

  useEffect(() => {
    if (open) {
      setForm(config);
      setUrlInput(appsScriptUrl || '');
    }
  }, [open, config, appsScriptUrl]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const prevUrl = appsScriptUrl || '';
      if (urlInput.trim() !== prevUrl) {
        setAppsScriptUrlOverride(urlInput.trim());
        setLive(isLiveMode());
      }
      if (isAdmin) {
        await saveConfig(form);
      } else {
        notify('Connection settings updated.');
      }
      if (urlInput.trim() !== prevUrl) {
        await refreshData(false);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Wedding & Backend Settings"
      subtitle={live ? 'Connected to live Google Sheets & Drive backend.' : 'Connect your Google Apps Script /exec URL.'}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {/* Connection Box */}
        <div className="p-3.5 rounded-2xl bg-sand-50 border border-sand-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-700">
              <Database className="w-3.5 h-3.5 text-burgundy-700" />
              Google Apps Script Web App URL
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                live
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {live ? 'LIVE' : 'OFFLINE'}
            </span>
          </div>
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://script.google.com/macros/s/.../exec"
            className="w-full px-3 py-2 rounded-xl border border-sand-200 bg-white text-xs font-mono"
          />
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-stone-500">
              Also configurable via <code>VITE_APPS_SCRIPT_URL</code> in Netlify env vars.
            </p>
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="text-[11px] font-bold text-burgundy-700 hover:underline whitespace-nowrap"
            >
              {testing ? 'Testing…' : 'Test Link'}
            </button>
          </div>
        </div>

        {/* Admin Wedding Details */}
        {isAdmin && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Couple Names</label>
              <input
                type="text"
                value={form.coupleNames || ''}
                onChange={(e) => setForm({ ...form, coupleNames: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Event Title</label>
              <input
                type="text"
                value={form.eventTitle || ''}
                onChange={(e) => setForm({ ...form, eventTitle: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Baraat Date & Time</label>
              <input
                type="datetime-local"
                value={form.baraatDate || ''}
                onChange={(e) => setForm({ ...form, baraatDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Reception / Walima Date</label>
              <input
                type="datetime-local"
                value={form.walimaDate || ''}
                onChange={(e) => setForm({ ...form, walimaDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Baraat Venue</label>
              <input
                type="text"
                value={form.baraatVenue || ''}
                onChange={(e) => setForm({ ...form, baraatVenue: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Walima Venue</label>
              <input
                type="text"
                value={form.walimaVenue || ''}
                onChange={(e) => setForm({ ...form, walimaVenue: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">Digital Wedding Card URL</label>
              <input
                type="url"
                value={form.cardUrl || ''}
                onChange={(e) => setForm({ ...form, cardUrl: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">Card Preview Image URL (optional)</label>
              <input
                type="url"
                value={form.cardImageUrl || ''}
                onChange={(e) => setForm({ ...form, cardImageUrl: e.target.value })}
                placeholder="https://... (direct image URL)"
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Primary Contact Phone</label>
              <input
                type="tel"
                value={form.emergencyPhone || ''}
                onChange={(e) => setForm({ ...form, emergencyPhone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Secondary Contact Phone</label>
              <input
                type="tel"
                value={form.secondaryPhone || ''}
                onChange={(e) => setForm({ ...form, secondaryPhone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">Hosts Line (Card &amp; WhatsApp)</label>
              <input
                type="text"
                value={form.hostsName || ''}
                onChange={(e) => setForm({ ...form, hostsName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Islamic Date</label>
              <input
                type="text"
                value={form.islamicDate || ''}
                onChange={(e) => setForm({ ...form, islamicDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.allowGuestPhotoUpload)}
                  onChange={(e) => setForm({ ...form, allowGuestPhotoUpload: e.target.checked })}
                  className="w-4 h-4 accent-burgundy-700"
                />
                Allow guest photo uploads
              </label>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-sand-200">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium border border-sand-200 text-stone-700 hover:bg-sand-100"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-burgundy-700 text-white hover:bg-burgundy-800"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving…' : 'Save Settings'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
