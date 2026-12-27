import React, { useMemo, useState } from 'react';
import {
  CARD_CHANNELS,
  CARD_STATUSES,
  GUEST_CATEGORIES,
  INVITE_TYPE_OPTIONS,
} from '../../config/constants';
import { computeAdultCount, normalizePhone } from '../../lib/logic';
import { Car, Check, Users } from 'lucide-react';

/**
 * Unified Baraat + Reception / Walima Entry Form.
 * STRICT RULE: Adults only (minimum >= 1). No child fields anywhere.
 */
export default function UnifiedGuestForm({
  initialData = null,
  vehicles = [],
  defaultSentBy = '',
  publicMode = false,
  allowSeatControls = false,
  submitting = false,
  onSubmit,
  onCancel,
}) {
  const [form, setForm] = useState({
    Name: initialData?.Name || '',
    Phone: initialData?.Phone || '',
    Category: initialData?.Category || 'Family',
    Invite_Type: initialData?.Invite_Type || 'Couple',
    Manual_Count: initialData?.Manual_Count !== '' && initialData?.Manual_Count !== undefined ? String(initialData.Manual_Count) : '',
    Baraat_Going: initialData?.Baraat_Going === 'YES',
    Baraat_Count: initialData?.Baraat_Count ? String(initialData.Baraat_Count) : '',
    Walima_RSVP: initialData ? initialData.Walima_RSVP === 'YES' : true,
    Walima_Count: initialData?.Walima_Count ? String(initialData.Walima_Count) : '',
    Card_Channel: initialData?.Card_Channel || 'WhatsApp',
    Card_Status: initialData?.Card_Status || 'Pending',
    Sent_By: initialData?.Sent_By || defaultSentBy || '',
    Seat_Mode: initialData?.Seat_Mode || 'AUTO',
    Assigned_Vehicle: initialData?.Assigned_Vehicle || '',
  });
  const [error, setError] = useState('');

  const finalAdultCount = useMemo(
    () => computeAdultCount(form.Invite_Type, form.Manual_Count),
    [form.Invite_Type, form.Manual_Count]
  );

  const handleChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanName = form.Name.trim();
    const cleanPhone = normalizePhone(form.Phone);
    if (!cleanName) {
      setError('Please enter guest / household name.');
      return;
    }
    if (cleanPhone.length < 10) {
      setError('Please enter a valid 10-digit phone number.');
      return;
    }
    if (form.Manual_Count !== '' && (parseInt(form.Manual_Count, 10) < 1 || Number.isNaN(parseInt(form.Manual_Count, 10)))) {
      setError('Manual adult count must be at least 1.');
      return;
    }

    const baraatCount = form.Baraat_Going
      ? Math.max(1, parseInt(form.Baraat_Count, 10) || finalAdultCount)
      : 0;
    const walimaCount = form.Walima_RSVP
      ? Math.max(1, parseInt(form.Walima_Count, 10) || finalAdultCount)
      : 0;

    if (form.Seat_Mode === 'MANUAL' && form.Baraat_Going && !form.Assigned_Vehicle) {
      setError('Please choose a vehicle when Seat Mode is set to MANUAL.');
      return;
    }

    const payload = {
      Name: cleanName,
      Phone: cleanPhone,
      Category: form.Category,
      Invite_Type: form.Invite_Type,
      Manual_Count: form.Manual_Count !== '' ? parseInt(form.Manual_Count, 10) : '',
      Final_Adult_Count: finalAdultCount,
      Baraat_Going: form.Baraat_Going ? 'YES' : 'NO',
      Baraat_Count: baraatCount,
      Walima_RSVP: form.Walima_RSVP ? 'YES' : 'NO',
      Walima_Count: walimaCount,
      Card_Channel: form.Card_Channel,
      Card_Status: publicMode ? 'Pending' : form.Card_Status,
      Sent_By: form.Sent_By.trim(),
      Seat_Mode: allowSeatControls ? form.Seat_Mode : initialData?.Seat_Mode || 'AUTO',
      Assigned_Vehicle:
        !form.Baraat_Going
          ? ''
          : allowSeatControls
          ? form.Seat_Mode === 'MANUAL'
            ? form.Assigned_Vehicle
            : initialData?.Assigned_Vehicle || ''
          : initialData?.Assigned_Vehicle || '',
    };

    await onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Basic Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Guest / Family Name *
          </label>
          <input
            type="text"
            value={form.Name}
            onChange={(e) => handleChange('Name', e.target.value)}
            placeholder="e.g., Farooq Ansari & Family"
            className="w-full px-3.5 py-2.5 rounded-xl border border-sand-200 focus:outline-none focus:ring-2 focus:ring-burgundy-200 focus:border-burgundy-600"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Phone Number (10 digits) *
          </label>
          <input
            type="tel"
            value={form.Phone}
            onChange={(e) => handleChange('Phone', e.target.value)}
            placeholder="9876543210"
            className="w-full px-3.5 py-2.5 rounded-xl border border-sand-200 focus:outline-none focus:ring-2 focus:ring-burgundy-200 focus:border-burgundy-600"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Side / Category
          </label>
          <select
            value={form.Category}
            onChange={(e) => handleChange('Category', e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-sand-200 bg-white focus:outline-none focus:ring-2 focus:ring-burgundy-200 focus:border-burgundy-600"
          >
            {GUEST_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Invite Type Presets + Manual Override (Strict Adults Only) */}
      <div className="p-3.5 rounded-2xl bg-sand-50 border border-sand-200 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-700">
            <Users className="w-3.5 h-3.5 text-burgundy-700" />
            Invite Type (Adults Only)
          </div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-burgundy-700 text-white">
            Final: {finalAdultCount} {finalAdultCount === 1 ? 'Adult' : 'Adults'}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {INVITE_TYPE_OPTIONS.map((opt) => {
            const selected = form.Invite_Type === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleChange('Invite_Type', opt.value)}
                className={`py-2.5 px-2 rounded-xl border text-center transition-all ${
                  selected
                    ? 'bg-burgundy-700 text-white border-burgundy-700 shadow-sm'
                    : 'bg-white text-stone-700 border-sand-200 hover:border-burgundy-300'
                }`}
              >
                <div className="text-xs font-semibold">{opt.label}</div>
                <div className={`text-[10px] mt-0.5 ${selected ? 'text-gold-200' : 'text-stone-400'}`}>
                  Default: {opt.preset} {opt.preset === 1 ? 'adult' : 'adults'}
                </div>
              </button>
            );
          })}
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-600 mb-1">
            Manual Adult Count Override (optional, minimum 1)
          </label>
          <input
            type="number"
            min="1"
            step="1"
            value={form.Manual_Count}
            onChange={(e) => handleChange('Manual_Count', e.target.value)}
            placeholder={`Leave blank to use preset (${INVITE_TYPE_OPTIONS.find((o) => o.value === form.Invite_Type)?.preset})`}
            className="w-full px-3.5 py-2 rounded-xl border border-sand-200 bg-white focus:outline-none focus:ring-2 focus:ring-burgundy-200 focus:border-burgundy-600"
          />
        </div>
      </div>

      {/* Unified Baraat + Reception/Walima RSVP Checkboxes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Baraat */}
        <div
          className={`p-3.5 rounded-2xl border transition-all ${
            form.Baraat_Going
              ? 'bg-burgundy-50/70 border-burgundy-200'
              : 'bg-white border-sand-200'
          }`}
        >
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={form.Baraat_Going}
              onChange={(e) => handleChange('Baraat_Going', e.target.checked)}
              className="w-4 h-4 accent-burgundy-700 rounded"
            />
            <div>
              <div className="text-sm font-semibold text-stone-900">Baraat Going?</div>
              <div className="text-[11px] text-stone-500">Auto-assigns Innova seat</div>
            </div>
          </label>
          {form.Baraat_Going && (
            <div className="mt-2.5">
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Baraat Adult Count (min 1)
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={form.Baraat_Count}
                onChange={(e) => handleChange('Baraat_Count', e.target.value)}
                placeholder={`Default: ${finalAdultCount}`}
                className="w-full px-3 py-2 rounded-xl border border-burgundy-200 bg-white focus:outline-none focus:ring-2 focus:ring-burgundy-200"
              />
            </div>
          )}
        </div>

        {/* Walima / Reception */}
        <div
          className={`p-3.5 rounded-2xl border transition-all ${
            form.Walima_RSVP
              ? 'bg-emerald-50/70 border-emerald-200'
              : 'bg-white border-sand-200'
          }`}
        >
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={form.Walima_RSVP}
              onChange={(e) => handleChange('Walima_RSVP', e.target.checked)}
              className="w-4 h-4 accent-emerald-700 rounded"
            />
            <div>
              <div className="text-sm font-semibold text-stone-900">Reception / Walima?</div>
              <div className="text-[11px] text-stone-500">Synced to catering count</div>
            </div>
          </label>
          {form.Walima_RSVP && (
            <div className="mt-2.5">
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Reception Adult Count (min 1)
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={form.Walima_Count}
                onChange={(e) => handleChange('Walima_Count', e.target.value)}
                placeholder={`Default: ${finalAdultCount}`}
                className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-200"
              />
            </div>
          )}
        </div>
      </div>

      {/* Optional Seat Assignment Override (Admin / Baraat Coordinator) */}
      {allowSeatControls && form.Baraat_Going && vehicles.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-gold-50/70 border border-gold-200 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold-700">
            <Car className="w-3.5 h-3.5" />
            Baraat Seat Assignment Mode
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select
              value={form.Seat_Mode}
              onChange={(e) => handleChange('Seat_Mode', e.target.value)}
              className="px-3 py-2 rounded-xl border border-gold-200 bg-white text-sm"
            >
              <option value="AUTO">AUTO (First available Innova)</option>
              <option value="MANUAL">MANUAL (Locked — never overwritten)</option>
            </select>
            {form.Seat_Mode === 'MANUAL' && (
              <select
                value={form.Assigned_Vehicle}
                onChange={(e) => handleChange('Assigned_Vehicle', e.target.value)}
                className="px-3 py-2 rounded-xl border border-gold-200 bg-white text-sm"
              >
                <option value="">Select vehicle…</option>
                {vehicles.map((v) => (
                  <option key={v.Vehicle_ID} value={v.Vehicle_ID}>
                    {v.Vehicle_ID} — {v.Vehicle_Name} ({v.Available_Seats} left)
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}

      {/* Card Tracking Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Card Channel
          </label>
          <select
            value={form.Card_Channel}
            onChange={(e) => handleChange('Card_Channel', e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-sand-200 bg-white focus:outline-none focus:ring-2 focus:ring-burgundy-200"
          >
            {CARD_CHANNELS.map((ch) => (
              <option key={ch.value} value={ch.value}>
                {ch.label}
              </option>
            ))}
          </select>
        </div>

        {!publicMode && (
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Card Status
            </label>
            <select
              value={form.Card_Status}
              onChange={(e) => handleChange('Card_Status', e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-sand-200 bg-white focus:outline-none focus:ring-2 focus:ring-burgundy-200"
            >
              {CARD_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className={publicMode ? 'sm:col-span-2' : ''}>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Sent By / Invited By
          </label>
          <input
            type="text"
            value={form.Sent_By}
            onChange={(e) => handleChange('Sent_By', e.target.value)}
            placeholder="e.g., Tariq / Salman"
            className="w-full px-3 py-2.5 rounded-xl border border-sand-200 focus:outline-none focus:ring-2 focus:ring-burgundy-200"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-sand-200/80">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl text-sm font-medium border border-sand-200 text-stone-700 hover:bg-sand-100"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-burgundy-700 text-white hover:bg-burgundy-800 disabled:opacity-60 shadow-sm transition-colors"
        >
          <Check className="w-4 h-4" />
          {submitting
            ? 'Saving…'
            : initialData
            ? 'Update Guest & Sync'
            : publicMode
            ? 'Submit RSVP'
            : 'Add Guest & Sync All'}
        </button>
      </div>
    </form>
  );
}
