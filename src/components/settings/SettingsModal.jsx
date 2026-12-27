import React, { useEffect, useState } from 'react';
import Modal from '../ui/Modal';
import { useApp } from '../../context/AppContext';
import { apiDownloadBackup, apiHealth, setApiBaseOverride } from '../../lib/api';
import { Cloud, Download, MessageSquare, Save } from 'lucide-react';

export default function SettingsModal({ open, onClose }) {
  const { user, config, saveConfig, cloudMeta, apiBase, sseConnected, refreshData, notify } = useApp();
  const isAdmin = user?.Role === 'Admin';
  const [form, setForm] = useState(config);
  const [baseInput, setBaseInput] = useState(apiBase || '');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(config);
      setBaseInput(apiBase || '');
    }
  }, [open, config, apiBase]);

  const handleTest = async () => {
    setTesting(true);
    try {
      const h = await apiHealth();
      notify(`Healthy! storage=${h.storage}, media=${h.media}, liveClients=${h.sseClients}`);
    } catch (err) {
      notify(err.message || 'Health check failed.', 'error');
    } finally {
      setTesting(false);
    }
  };

  const handleBackup = async () => {
    try {
      await apiDownloadBackup();
      notify('JSON backup downloaded.');
    } catch (err) {
      notify(err.message || 'Backup failed.', 'error');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (baseInput.trim() !== (apiBase || '')) {
        setApiBaseOverride(baseInput.trim());
      }
      if (isAdmin) {
        await saveConfig(form);
      }
      if (baseInput.trim() !== (apiBase || '')) {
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
      title="Cloud Settings & Wedding Config"
      subtitle="Stored in Google Cloud Firestore and synced live across all devices."
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {/* Cloud Health & Backend Status */}
        <div className="p-3.5 rounded-2xl bg-sand-50 border border-sand-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-700">
              <Cloud className="w-3.5 h-3.5 text-burgundy-700" />
              Google Cloud Run Status
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                sseConnected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {sseConnected ? 'REAL-TIME LIVE' : 'RECONNECTING'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
            <div className="p-2 rounded-xl bg-white border border-sand-200">
              <div className="text-stone-400 font-semibold">Database</div>
              <div className="font-bold text-stone-900 uppercase mt-0.5">{cloudMeta?.storageMode || 'local'}</div>
            </div>
            <div className="p-2 rounded-xl bg-white border border-sand-200">
              <div className="text-stone-400 font-semibold">Media Storage</div>
              <div className="font-bold text-stone-900 uppercase mt-0.5">{cloudMeta?.mediaMode || 'local'}</div>
            </div>
            <div className="p-2 rounded-xl bg-white border border-sand-200">
              <div className="text-stone-400 font-semibold">Auth Mode</div>
              <div className="font-bold text-stone-900 mt-0.5">{cloudMeta?.requireLogin ? 'PIN Strict' : 'Open Access'}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="url"
              value={baseInput}
              onChange={(e) => setBaseInput(e.target.value)}
              placeholder="Same-origin /api (leave blank on Cloud Run)"
              className="flex-1 px-3 py-1.5 rounded-xl border border-sand-200 bg-white text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-white border border-sand-200 text-burgundy-700 hover:bg-sand-100 whitespace-nowrap"
            >
              {testing ? 'Checking…' : 'Health Check'}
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
              <label className="block text-xs font-semibold text-stone-700 mb-1">Baraat Pickup Venue</label>
              <input
                type="text"
                value={form.baraatVenue || ''}
                onChange={(e) => setForm({ ...form, baraatVenue: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Walima / Reception Venue</label>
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
              <label className="block text-xs font-semibold text-stone-700 mb-1">Hosts Line</label>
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

            {/* Custom WhatsApp Template */}
            <div className="sm:col-span-2 space-y-1">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-700" />
                Custom WhatsApp Invite Template
              </label>
              <textarea
                rows={4}
                value={form.whatsappTemplate || ''}
                onChange={(e) => setForm({ ...form, whatsappTemplate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-sand-200 text-xs font-mono"
              />
              <p className="text-[10px] text-stone-500">
                Variables: <code>{'{name}'}</code> <code>{'{couple}'}</code> <code>{'{hosts}'}</code> <code>{'{adults}'}</code> <code>{'{baraat}'}</code> <code>{'{walima}'}</code> <code>{'{cardUrl}'}</code> <code>{'{mapLink}'}</code> <code>{'{contacts}'}</code>
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-sand-200">
          {isAdmin ? (
            <button
              type="button"
              onClick={handleBackup}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-sand-200 bg-sand-50 text-stone-700 hover:bg-sand-100"
            >
              <Download className="w-3.5 h-3.5" />
              Download JSON Backup
            </button>
          ) : (
            <span />
          )}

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
