import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Car,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Crown,
  Download,
  Edit3,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { exportToCsv, formatPhoneForWhatsApp, isYes } from '../lib/logic';
import { OccupancyBar, StatusBadge } from '../components/ui/Badges';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';
import PrintHeader from '../components/ui/PrintHeader';

export default function VehiclesPage() {
  const { data, attendance, canEdit, addRow, updateRow, deleteRow, runAutoAllocate, toggleAttendance, syncing } = useApp();
  const [vehModal, setVehModal] = useState(false);
  const [editingVeh, setEditingVeh] = useState(null);
  const [deletingVeh, setDeletingVeh] = useState(null);
  const [assignGuest, setAssignGuest] = useState(null);
  const [driverEditId, setDriverEditId] = useState(null);
  const [driverDraft, setDriverDraft] = useState({ Driver_Name: '', Driver_Phone: '' });
  const [busy, setBusy] = useState(false);

  const startDriverEdit = (v) => {
    setDriverEditId(v.Vehicle_ID);
    setDriverDraft({
      Driver_Name: v.Driver_Name === 'Update Driver Name' || v.Driver_Name === 'Add Driver Name' ? '' : v.Driver_Name || '',
      Driver_Phone: v.Driver_Phone || '',
    });
  };

  const saveDriverQuick = async (v) => {
    setBusy(true);
    try {
      await updateRow(
        'Baraat_Vehicles',
        v.Vehicle_ID,
        {
          Driver_Name: driverDraft.Driver_Name.trim() || v.Driver_Name || 'Driver',
          Driver_Phone: driverDraft.Driver_Phone.trim(),
        },
        `Driver updated for ${v.Vehicle_ID} & synced to sheet.`
      );
      setDriverEditId(null);
    } finally {
      setBusy(false);
    }
  };

  const vehicles = data.Baraat_Vehicles || [];
  const guests = data.Guests_Master || [];
  const baraatis = useMemo(() => guests.filter((g) => isYes(g.Baraat_Going)), [guests]);
  const unassigned = useMemo(
    () => baraatis.filter((g) => !g.Assigned_Vehicle),
    [baraatis]
  );

  const summary = useMemo(() => {
    const innovas = vehicles.filter((v) => v.Vehicle_Type === 'Innova' && v.Vehicle_ID !== 'Dulha_Car');
    const totalSeats = innovas.reduce((s, v) => s + (Number(v.Total_Adult_Seats) || 0), 0);
    const filledSeats = innovas.reduce((s, v) => s + (Number(v.Filled_Seats) || 0), 0);
    const totalBaraatAdults = baraatis.reduce((s, g) => s + (Number(g.Baraat_Count) || 0), 0);
    const checkedIn = baraatis.filter((g) => attendance[String(g.Guest_ID)]).reduce((s, g) => s + (Number(g.Baraat_Count) || 0), 0);
    return { innovaCount: innovas.length, totalSeats, filledSeats, totalBaraatAdults, checkedIn };
  }, [vehicles, baraatis, attendance]);

  const handleSaveVehicle = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      Vehicle_ID: String(fd.get('Vehicle_ID') || '').trim(),
      Vehicle_Name: String(fd.get('Vehicle_Name') || '').trim(),
      Vehicle_Type: fd.get('Vehicle_Type') === 'Dulha_Car' ? 'Dulha_Car' : 'Innova',
      Total_Adult_Seats: Math.max(1, parseInt(fd.get('Total_Adult_Seats'), 10) || 6),
      Driver_Name: String(fd.get('Driver_Name') || '').trim(),
      Driver_Phone: String(fd.get('Driver_Phone') || '').trim(),
      Incharge_Person: String(fd.get('Incharge_Person') || '').trim(),
      Pickup_Point: String(fd.get('Pickup_Point') || '').trim(),
      Departure_Time: String(fd.get('Departure_Time') || '').trim(),
    };
    setBusy(true);
    try {
      if (editingVeh) {
        await updateRow('Baraat_Vehicles', editingVeh.Vehicle_ID, payload, 'Vehicle updated & occupancy recalculated.');
      } else {
        await addRow('Baraat_Vehicles', payload, 'Vehicle added to Baraat fleet.');
      }
      setVehModal(false);
      setEditingVeh(null);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteVehicle = async () => {
    if (!deletingVeh) return;
    setBusy(true);
    try {
      await deleteRow('Baraat_Vehicles', deletingVeh.Vehicle_ID, 'Vehicle removed.');
      setDeletingVeh(null);
    } finally {
      setBusy(false);
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignGuest) return;
    const fd = new FormData(e.currentTarget);
    const mode = fd.get('Seat_Mode');
    const vehicleId = fd.get('Assigned_Vehicle');
    setBusy(true);
    try {
      await updateRow(
        'Guests_Master',
        assignGuest.Guest_ID,
        {
          Seat_Mode: mode,
          Assigned_Vehicle: mode === 'MANUAL' ? vehicleId : '',
        },
        mode === 'MANUAL'
          ? `${assignGuest.Name} locked to ${vehicleId} (MANUAL).`
          : `${assignGuest.Name} switched back to AUTO allocation.`
      );
      setAssignGuest(null);
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    const rows = baraatis.map((g) => {
      const v = vehicles.find((x) => x.Vehicle_ID === g.Assigned_Vehicle);
      return {
        Vehicle_ID: g.Assigned_Vehicle || 'UNASSIGNED',
        Vehicle_Name: v?.Vehicle_Name || '',
        Pickup_Point: v?.Pickup_Point || '',
        Departure_Time: v?.Departure_Time || '',
        Driver_Name: v?.Driver_Name || '',
        Driver_Phone: v?.Driver_Phone || '',
        Guest_Name: g.Name,
        Phone: g.Phone,
        Baraat_Adults: g.Baraat_Count,
        Seat_Mode: g.Seat_Mode,
        Seat_Number: g.Seat_Number,
        Present: attendance[String(g.Guest_ID)] ? 'YES' : 'NO',
      };
    });
    exportToCsv(
      'baraat-innova-seat-list.csv',
      [
        'Vehicle_ID',
        'Vehicle_Name',
        'Pickup_Point',
        'Departure_Time',
        'Driver_Name',
        'Driver_Phone',
        'Guest_Name',
        'Phone',
        'Baraat_Adults',
        'Seat_Mode',
        'Seat_Number',
        'Present',
      ],
      rows
    );
  };

  return (
    <div className="space-y-4">
      <PrintHeader
        title="Baraat Vehicle & Innova Seat List"
        subtitle={`Fleet: 1 Dulha Car + ${summary.innovaCount} Innovas · Total Baraat Adults: ${summary.totalBaraatAdults} · Checked In: ${summary.checkedIn}`}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div>
          <h1 className="font-serif text-2xl font-bold text-stone-900">Baraat &amp; Vehicles</h1>
          <p className="text-xs sm:text-sm text-stone-500">
            1 Dulha Car (manual only) + {summary.innovaCount} Innovas · Auto-allocator never overwrites MANUAL
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-sand-200 text-stone-700 hover:bg-sand-100"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-sand-200 text-stone-700 hover:bg-sand-100"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Innova List
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => runAutoAllocate(false)}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-gold-50 border border-gold-200 text-gold-700 hover:bg-gold-100"
                title="Assign unassigned AUTO guests without moving existing cars"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                Auto-Assign
              </button>
              <button
                type="button"
                onClick={() => runAutoAllocate(true)}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-gold-200 text-gold-700 hover:bg-gold-50"
                title="Re-pack AUTO guests cleanly while preserving Dulha_Car & MANUAL rows"
              >
                Rebalance
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingVeh(null);
                  setVehModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-burgundy-700 text-white hover:bg-burgundy-800 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Add Car
              </button>
            </>
          )}
        </div>
      </div>

      {/* Fleet KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="bg-white rounded-2xl border border-sand-200 p-3.5">
          <div className="text-[11px] font-semibold text-stone-500">Baraat Adults</div>
          <div className="font-serif text-2xl font-bold text-burgundy-800 tabular-nums">{summary.totalBaraatAdults}</div>
        </div>
        <div className="bg-white rounded-2xl border border-sand-200 p-3.5">
          <div className="text-[11px] font-semibold text-stone-500">Innova Seats Filled</div>
          <div className="font-serif text-2xl font-bold text-stone-900 tabular-nums">
            {summary.filledSeats}/{summary.totalSeats}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-sand-200 p-3.5">
          <div className="text-[11px] font-semibold text-stone-500">Attendance Checked</div>
          <div className="font-serif text-2xl font-bold text-emerald-700 tabular-nums">
            {summary.checkedIn}
          </div>
        </div>
        <div className={`rounded-2xl border p-3.5 ${unassigned.length > 0 ? 'bg-amber-50 border-amber-300' : 'bg-white border-sand-200'}`}>
          <div className="text-[11px] font-semibold text-stone-500">Unassigned Groups</div>
          <div className={`font-serif text-2xl font-bold tabular-nums ${unassigned.length > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
            {unassigned.length}
          </div>
        </div>
      </div>

      {/* Unassigned Alert */}
      {unassigned.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 space-y-2 print-break-inside-avoid">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
            <AlertTriangle className="w-4 h-4" />
            Unassigned Baraati Guests ({unassigned.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {unassigned.map((g) => (
              <button
                key={g.Guest_ID}
                type="button"
                disabled={!canEdit}
                onClick={() => setAssignGuest(g)}
                className="px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-xs font-semibold text-stone-800 hover:bg-amber-100"
              >
                {g.Name} ({g.Baraat_Count} adults) → Assign
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Vehicle Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {vehicles.map((v) => {
          const isDulha = v.Vehicle_Type === 'Dulha_Car' || v.Vehicle_ID === 'Dulha_Car';
          const passengers = baraatis.filter((g) => g.Assigned_Vehicle === v.Vehicle_ID);

          return (
            <div
              key={v.Vehicle_ID}
              className={`rounded-2xl border p-4 shadow-soft space-y-3 print-break-inside-avoid ${
                isDulha ? 'bg-gradient-to-br from-gold-50 via-white to-gold-50/60 border-gold-300' : 'bg-white border-sand-200'
              }`}
            >
              {/* Top Row */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <div
                      className={`p-2 rounded-xl shrink-0 ${
                        isDulha ? 'bg-gold-500 text-white' : 'bg-burgundy-50 text-burgundy-700'
                      }`}
                    >
                      {isDulha ? <Crown className="w-4 h-4" /> : <Car className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="font-serif font-bold text-base text-stone-900 truncate">
                          {v.Vehicle_Name}
                        </h3>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sand-100 text-stone-600">
                          {v.Vehicle_ID}
                        </span>
                      </div>
                      {isDulha && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gold-700">
                          Dedicated Dulha Car — Excluded from Auto-Assign
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {canEdit && (
                  <div className="flex items-center gap-1 no-print shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingVeh(v);
                        setVehModal(true);
                      }}
                      className="p-1.5 rounded-lg text-stone-500 hover:bg-sand-100"
                      title="Edit vehicle"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {!isDulha && (
                      <button
                        type="button"
                        onClick={() => setDeletingVeh(v)}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                        title="Delete vehicle"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Seat Occupancy Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-stone-600">Adult Seat Occupancy</span>
                  <span className="tabular-nums text-stone-900">
                    {v.Filled_Seats} / {v.Total_Adult_Seats} filled ·{' '}
                    <span className="text-emerald-700">{v.Available_Seats} left</span>
                  </span>
                </div>
                <OccupancyBar filled={v.Filled_Seats} total={v.Total_Adult_Seats} isDulha={isDulha} />
              </div>

              {/* Driver & Pickup Info (Inline Quick-Edit for Driver Name & Phone) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-white/85 rounded-xl p-3 border border-sand-200/80">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase font-bold text-stone-400">Driver</span>
                    {canEdit && driverEditId !== v.Vehicle_ID && (
                      <button
                        type="button"
                        onClick={() => startDriverEdit(v)}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-burgundy-700 hover:underline no-print"
                      >
                        <Edit3 className="w-3 h-3" />
                        Edit Driver
                      </button>
                    )}
                  </div>

                  {driverEditId === v.Vehicle_ID ? (
                    <div className="space-y-1.5 no-print">
                      <input
                        type="text"
                        value={driverDraft.Driver_Name}
                        onChange={(e) => setDriverDraft((p) => ({ ...p, Driver_Name: e.target.value }))}
                        placeholder="Driver Name"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-burgundy-200 bg-white text-xs"
                      />
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={driverDraft.Driver_Phone}
                        onChange={(e) => setDriverDraft((p) => ({ ...p, Driver_Phone: e.target.value }))}
                        placeholder="Driver 10-digit Mobile"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-burgundy-200 bg-white text-xs font-mono"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => saveDriverQuick(v)}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-burgundy-700 text-white text-[11px] font-bold"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setDriverEditId(null)}
                          className="p-1.5 rounded-lg border border-sand-200 text-stone-600"
                          aria-label="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="font-semibold text-stone-900 truncate">{v.Driver_Name || '—'}</div>
                      {v.Driver_Phone ? (
                        <div className="flex items-center gap-2 flex-wrap">
                          <a
                            href={`tel:${v.Driver_Phone}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold hover:bg-emerald-100"
                          >
                            <Phone className="w-3 h-3" />
                            {v.Driver_Phone}
                          </a>
                          <a
                            href={`https://wa.me/${formatPhoneForWhatsApp(v.Driver_Phone)}?text=${encodeURIComponent(
                              `Assalamu Alaikum ${v.Driver_Name || ''},\nCar: ${v.Vehicle_ID} (${v.Vehicle_Name})\nPickup: ${v.Pickup_Point}\nTime: ${v.Departure_Time}\nPassengers (${passengers.length} groups / ${v.Filled_Seats} adults):\n${
                                passengers.map((p) => `- ${p.Name} (${p.Baraat_Count} adults, Seat ${p.Seat_Number || '-'})`).join('\n') || '- To be assigned'
                              }`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 text-white font-semibold no-print"
                            title="Send passenger manifest to driver on WhatsApp"
                          >
                            <MessageCircle className="w-3 h-3" />
                            Send List
                          </a>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => canEdit && startDriverEdit(v)}
                          className="text-[11px] font-semibold text-amber-700 hover:underline no-print"
                        >
                          + Add driver number
                        </button>
                      )}
                    </>
                  )}
                </div>
                <div className="space-y-1 sm:border-l sm:border-sand-200/80 sm:pl-2.5">
                  <div className="flex items-center gap-1 text-stone-700">
                    <MapPin className="w-3 h-3 text-burgundy-600 shrink-0" />
                    <span className="truncate" title={v.Pickup_Point}>{v.Pickup_Point || '—'}</span>
                  </div>
                  <div className="flex items-center gap-1 text-stone-700">
                    <Clock className="w-3 h-3 text-gold-600 shrink-0" />
                    <span>{v.Departure_Time || '—'}</span>
                  </div>
                  <div className="text-[11px] text-stone-500 truncate">Incharge: {v.Incharge_Person || '—'}</div>
                </div>
              </div>

              {/* Passenger List */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  Assigned Baraatis ({passengers.length})
                </div>
                {passengers.length === 0 ? (
                  <p className="text-xs text-stone-400 italic py-2">No passengers assigned yet.</p>
                ) : (
                  <div className="divide-y divide-sand-100 rounded-xl border border-sand-200/80 bg-white overflow-hidden">
                    {passengers.map((g) => {
                      const isPresent = Boolean(attendance[String(g.Guest_ID)]);
                      return (
                        <div key={g.Guest_ID} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              onClick={() => canEdit && toggleAttendance(g.Guest_ID, !isPresent)}
                              className={`shrink-0 no-print ${isPresent ? 'text-emerald-600' : 'text-stone-300 hover:text-stone-500'}`}
                              title={isPresent ? 'Present (click to uncheck)' : 'Mark present'}
                            >
                              {isPresent ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                            </button>
                            <div className="min-w-0">
                              <div className={`font-semibold truncate ${isPresent ? 'text-emerald-800' : 'text-stone-800'}`}>
                                {g.Name}
                              </div>
                              <div className="text-[10px] text-stone-500">
                                {g.Baraat_Count} adults · Seat {g.Seat_Number || '—'}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <StatusBadge value={g.Seat_Mode} className="text-[9px] px-1.5 py-0" />
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => setAssignGuest(g)}
                                className="px-2 py-1 rounded-lg text-[10px] font-semibold bg-sand-100 text-stone-700 hover:bg-burgundy-50 hover:text-burgundy-700 no-print"
                              >
                                Move
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add/Edit Vehicle Modal */}
      <Modal
        open={vehModal}
        onClose={() => {
          setVehModal(false);
          setEditingVeh(null);
        }}
        title={editingVeh ? `Edit ${editingVeh.Vehicle_ID}` : 'Add Baraat Vehicle'}
      >
        <form onSubmit={handleSaveVehicle} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Vehicle ID *</label>
              <input
                name="Vehicle_ID"
                defaultValue={editingVeh?.Vehicle_ID || `Innova_${String(vehicles.length).padStart(2, '0')}`}
                readOnly={Boolean(editingVeh)}
                required
                className="w-full px-3 py-2 rounded-xl border border-sand-200 bg-sand-50 read-only:text-stone-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Type</label>
              <select
                name="Vehicle_Type"
                defaultValue={editingVeh?.Vehicle_Type || 'Innova'}
                className="w-full px-3 py-2 rounded-xl border border-sand-200 bg-white"
              >
                <option value="Innova">Innova (Auto-assign eligible)</option>
                <option value="Dulha_Car">Dulha_Car (Manual only)</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">Vehicle Name *</label>
              <input
                name="Vehicle_Name"
                defaultValue={editingVeh?.Vehicle_Name || ''}
                placeholder="e.g., Innova Crysta 10"
                required
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Total Adult Seats *</label>
              <input
                type="number"
                min="1"
                name="Total_Adult_Seats"
                defaultValue={editingVeh?.Total_Adult_Seats || 6}
                required
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Departure Time</label>
              <input
                name="Departure_Time"
                defaultValue={editingVeh?.Departure_Time || '05:15 PM'}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Driver Name</label>
              <input
                name="Driver_Name"
                defaultValue={editingVeh?.Driver_Name || ''}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Driver Phone</label>
              <input
                name="Driver_Phone"
                type="tel"
                defaultValue={editingVeh?.Driver_Phone || ''}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Coordinator / Incharge</label>
              <input
                name="Incharge_Person"
                defaultValue={editingVeh?.Incharge_Person || ''}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Pickup Point</label>
              <input
                name="Pickup_Point"
                defaultValue={editingVeh?.Pickup_Point || ''}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-sand-200">
            <button
              type="button"
              onClick={() => setVehModal(false)}
              className="px-4 py-2 rounded-xl text-sm border border-sand-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-burgundy-700 text-white"
            >
              {busy ? 'Saving…' : 'Save Vehicle'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Manual Seat Re-assignment Modal */}
      <Modal
        open={Boolean(assignGuest)}
        onClose={() => setAssignGuest(null)}
        title={`Assign Seat — ${assignGuest?.Name || ''}`}
        subtitle={`${assignGuest?.Baraat_Count || 0} adult seat(s) required`}
        maxWidth="max-w-md"
      >
        {assignGuest && (
          <form onSubmit={handleAssignSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Seat Mode</label>
              <select
                name="Seat_Mode"
                defaultValue={assignGuest.Seat_Mode || 'MANUAL'}
                className="w-full px-3 py-2.5 rounded-xl border border-sand-200 bg-white"
              >
                <option value="MANUAL">MANUAL (Lock to selected vehicle)</option>
                <option value="AUTO">AUTO (First available Innova only)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Select Vehicle (for MANUAL mode)
              </label>
              <select
                name="Assigned_Vehicle"
                defaultValue={assignGuest.Assigned_Vehicle || 'Innova_01'}
                className="w-full px-3 py-2.5 rounded-xl border border-sand-200 bg-white"
              >
                {vehicles.map((v) => (
                  <option key={v.Vehicle_ID} value={v.Vehicle_ID}>
                    {v.Vehicle_ID} — {v.Vehicle_Name} ({v.Available_Seats} seats left)
                  </option>
                ))}
              </select>
            </div>
            <p className="text-[11px] text-stone-500">
              MANUAL rows are protected and will never be overwritten when Auto-Assign runs.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-sand-200">
              <button
                type="button"
                onClick={() => setAssignGuest(null)}
                className="px-4 py-2 rounded-xl text-sm border border-sand-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-burgundy-700 text-white"
              >
                {busy ? 'Updating…' : 'Save Assignment'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deletingVeh)}
        onClose={() => setDeletingVeh(null)}
        onConfirm={handleDeleteVehicle}
        busy={busy}
        title="Delete Vehicle"
        message={`Delete ${deletingVeh?.Vehicle_ID}? Any AUTO passengers inside will be reallocated to available Innovas.`}
      />
    </div>
  );
}
