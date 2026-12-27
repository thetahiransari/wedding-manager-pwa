import React, { useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ClipboardList,
  Database,
  Lock,
  Phone,
  Shield,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiPing, apiPublicSubmitGuest, isLiveMode, setAppsScriptUrlOverride } from '../lib/api';
import UnifiedGuestForm from '../components/guests/UnifiedGuestForm';
import Modal from '../components/ui/Modal';

export default function LoginPage({ onOpenGuestPhotos, onBack = null, onSuccess = null }) {
  const { login, loading, live, appsScriptUrl, config, notify, setLive } = useApp();
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [remember, setRemember] = useState(true);
  const [rsvpOpen, setRsvpOpen] = useState(false);
  const [rsvpBusy, setRsvpBusy] = useState(false);
  const [rsvpDone, setRsvpDone] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [urlInput, setUrlInput] = useState(appsScriptUrl || '');
  const [testing, setTesting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!phone.trim() || !pin.trim()) return;
    if (!isLiveMode()) {
      setUrlInput(appsScriptUrl || '');
      setConnectOpen(true);
      notify('First connect your Google Apps Script /exec URL.', 'warning');
      return;
    }
    const ok = await login(phone, pin, remember);
    if (ok && onSuccess) onSuccess();
  };

  const handlePublicRsvp = async (payload) => {
    setRsvpBusy(true);
    try {
      await apiPublicSubmitGuest(payload);
      setRsvpDone(true);
      notify('Thank you! Your RSVP has been recorded in Google Sheets.');
    } catch (err) {
      notify(err.message || 'Could not submit RSVP.', 'error');
    } finally {
      setRsvpBusy(false);
    }
  };

  const handleConnectSave = async (e) => {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!cleaned) {
      notify('Please paste your Google Apps Script Web App URL (ends with /exec).', 'error');
      return;
    }
    setTesting(true);
    try {
      const ping = await apiPing(cleaned);
      if (!ping?.ok) throw new Error(ping?.error || 'Could not verify endpoint.');
      setAppsScriptUrlOverride(cleaned);
      setLive(true);
      setConnectOpen(false);
      notify(`Connected to Google Sheet: ${ping.spreadsheet || 'Ready'}!`);
    } catch (err) {
      notify(err.message || 'Connection test failed. Check URL & "Anyone" access.', 'error');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="min-h-screen bg-ivory flex flex-col items-center justify-center p-4 sm:p-6">
      {/* Subtle decorative backdrop */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-burgundy-100/50 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-gold-100/60 blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-md space-y-4">
        {/* Optional Back to Open Dashboard */}
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-burgundy-700 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Open Dashboard
          </button>
        )}

        {/* Header */}
        <div className="text-center space-y-2 mb-2">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-burgundy-700 to-burgundy-900 text-gold-200 flex items-center justify-center font-serif font-bold text-2xl tracking-wider shadow-card border border-gold-400/40">
            W
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900">
            {config.coupleNames}
          </h1>
          <p className="text-xs sm:text-sm text-stone-500">{config.eventTitle} · Family Operations Hub</p>
          <button
            type="button"
            onClick={() => {
              setUrlInput(appsScriptUrl || '');
              setConnectOpen(true);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border bg-white shadow-sm transition-colors ${
              live
                ? 'border-emerald-200 text-emerald-800 hover:border-emerald-400'
                : 'border-amber-300 text-amber-900 hover:border-amber-500'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${live ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {live ? 'Live Google Sheet Connected' : 'Connect Google Sheet (/exec URL)'}
          </button>
        </div>

        {/* Connect Prompt if URL not configured yet */}
        {!live && (
          <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-amber-950">
            <Database className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold">Live Google Sheet Required</div>
              <p className="leading-relaxed text-amber-900/90">
                Paste your deployed Apps Script Web App URL (ends with <code>/exec</code>) or set <code>VITE_APPS_SCRIPT_URL</code> in Netlify to start signing in.
              </p>
              <button
                type="button"
                onClick={() => {
                  setUrlInput(appsScriptUrl || '');
                  setConnectOpen(true);
                }}
                className="font-bold underline text-burgundy-700"
              >
                Connect Google Sheet Now →
              </button>
            </div>
          </div>
        )}

        {/* Login Card */}
        <div className="bg-white rounded-3xl shadow-card border border-sand-200 p-6 sm:p-7">
          <div className="flex items-center gap-2 mb-5">
            <Shield className="w-4 h-4 text-burgundy-700" />
            <h2 className="font-semibold text-stone-900 text-sm">Sign in with Phone &amp; 4-digit PIN</h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Phone Number</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  inputMode="numeric"
                  placeholder="Enter registered mobile number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-sand-200 focus:outline-none focus:ring-2 focus:ring-burgundy-200 focus:border-burgundy-600"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">4-Digit PIN</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="••••"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-sand-200 tracking-[0.3em] font-semibold focus:outline-none focus:ring-2 focus:ring-burgundy-200 focus:border-burgundy-600"
                  required
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-stone-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="w-4 h-4 accent-burgundy-700 rounded"
              />
              Keep me signed in on this device
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-burgundy-700 text-white font-semibold text-sm hover:bg-burgundy-800 disabled:opacity-60 shadow-sm transition-colors"
            >
              {loading ? 'Verifying with Google Sheet…' : 'Sign In'}
            </button>
          </form>

          {/* Public Self-Service Actions */}
          <div className="grid grid-cols-2 gap-2 mt-5 pt-4 border-t border-sand-200/80">
            <button
              type="button"
              onClick={() => {
                setRsvpDone(false);
                setRsvpOpen(true);
              }}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold border border-sand-200 bg-sand-50 text-stone-800 hover:bg-sand-100 transition-colors"
            >
              <ClipboardList className="w-3.5 h-3.5 text-burgundy-700" />
              Guest RSVP Form
            </button>
            {config.allowGuestPhotoUpload && (
              <button
                type="button"
                onClick={onOpenGuestPhotos}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold border border-sand-200 bg-sand-50 text-stone-800 hover:bg-sand-100 transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-gold-600" />
                Upload Photos
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Public Unified Baraat + Reception RSVP Form */}
      <Modal
        open={rsvpOpen}
        onClose={() => setRsvpOpen(false)}
        title="Baraat & Walima RSVP"
        subtitle="Adults only — syncs directly to Google Sheets & Innova seating."
        maxWidth="max-w-xl"
      >
        {rsvpDone ? (
          <div className="text-center py-8 space-y-3">
            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="font-serif text-xl font-bold text-stone-900">RSVP Confirmed!</h3>
            <p className="text-sm text-stone-600 max-w-sm mx-auto">
              JazakAllah Khair! Your attendance has been saved. We look forward to welcoming you at {config.eventTitle}.
            </p>
            <button
              type="button"
              onClick={() => setRsvpOpen(false)}
              className="mt-2 px-5 py-2.5 rounded-xl bg-burgundy-700 text-white text-sm font-semibold"
            >
              Done
            </button>
          </div>
        ) : (
          <UnifiedGuestForm
            publicMode
            submitting={rsvpBusy}
            onSubmit={handlePublicRsvp}
            onCancel={() => setRsvpOpen(false)}
          />
        )}
      </Modal>

      {/* Connect Live Google Sheet Modal */}
      <Modal
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
        title="Connect Live Google Sheet"
        subtitle="Paste your deployed Apps Script Web App URL (ends with /exec)."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConnectSave} className="space-y-4">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 mb-1.5">
              <Database className="w-3.5 h-3.5 text-burgundy-700" />
              Apps Script Web App URL
            </label>
            <input
              type="url"
              required
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full px-3 py-2.5 rounded-xl border border-sand-200 text-xs font-mono"
            />
            <p className="text-[11px] text-stone-500 mt-1.5 leading-relaxed">
              This verifies the live sheet connection using <code>?action=ping</code>. For permanent Netlify config, set <code>VITE_APPS_SCRIPT_URL</code> in Netlify environment variables.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConnectOpen(false)}
              className="px-4 py-2 rounded-xl text-sm border border-sand-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={testing}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-burgundy-700 text-white disabled:opacity-60"
            >
              {testing ? 'Testing…' : 'Verify & Connect'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
