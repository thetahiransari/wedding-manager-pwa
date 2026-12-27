import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  MessageCircle,
  Phone,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CARD_STATUSES, GUEST_CATEGORIES } from '../config/constants';
import { buildWhatsAppLink, exportToCsv, isYes, parseCsvText } from '../lib/logic';
import { EmptyState, StatusBadge } from '../components/ui/Badges';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';
import PrintHeader from '../components/ui/PrintHeader';
import UnifiedGuestForm from '../components/guests/UnifiedGuestForm';

export default function GuestsPage() {
  const { user, data, config, canEdit, addRow, updateRow, deleteRow, bulkImportGuests, notify } = useApp();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [eventFilter, setEventFilter] = useState('All');
  const [cardFilter, setCardFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importRows, setImportRows] = useState([]);
  const [skipDupes, setSkipDupes] = useState(true);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleCsvFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCsvText(String(reader.result || ''));
      setImportRows(parsed);
      if (parsed.length === 0) notify('No valid rows found in CSV.', 'warning');
    };
    reader.readAsText(file);
  };

  const confirmBulkImport = async () => {
    if (!importRows.length) return;
    setBusy(true);
    try {
      await bulkImportGuests(importRows, skipDupes);
      setImportOpen(false);
      setImportRows([]);
    } finally {
      setBusy(false);
    }
  };

  const allowSeatControls = user?.Role === 'Admin' || user?.Role === 'Baraat_Coordinator';
  const showWhatsApp = user?.Role !== 'Catering_Lead' && user?.Role !== 'View_Only';
  const guests = data.Guests_Master || [];
  const vehicles = data.Baraat_Vehicles || [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((g) => {
      if (q && !`${g.Name} ${g.Phone} ${g.Assigned_Vehicle} ${g.Sent_By}`.toLowerCase().includes(q)) {
        return false;
      }
      if (categoryFilter !== 'All' && g.Category !== categoryFilter) return false;
      if (eventFilter === 'Baraat' && !isYes(g.Baraat_Going)) return false;
      if (eventFilter === 'Walima' && !isYes(g.Walima_RSVP)) return false;
      if (cardFilter !== 'All' && g.Card_Status !== cardFilter) return false;
      return true;
    });
  }, [guests, search, categoryFilter, eventFilter, cardFilter]);

  const totals = useMemo(
    () => ({
      finalAdults: filtered.reduce((s, g) => s + (Number(g.Final_Adult_Count) || 0), 0),
      baraatAdults: filtered
        .filter((g) => isYes(g.Baraat_Going))
        .reduce((s, g) => s + (Number(g.Baraat_Count) || 0), 0),
      walimaAdults: filtered
        .filter((g) => isYes(g.Walima_RSVP))
        .reduce((s, g) => s + (Number(g.Walima_Count) || 0), 0),
    }),
    [filtered]
  );

  const handleSave = async (payload) => {
    setBusy(true);
    try {
      if (editing) {
        await updateRow('Guests_Master', editing.Guest_ID, payload, 'Guest updated & synced everywhere.');
      } else {
        await addRow('Guests_Master', payload, 'Guest added & synced to Cards, Totals & Baraat.');
      }
      setModalOpen(false);
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteRow('Guests_Master', deleting.Guest_ID, 'Guest removed & seats recalculated.');
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    exportToCsv(
      'wedding-guests-adults-only.csv',
      [
        'Guest_ID',
        'Name',
        'Phone',
        'Category',
        'Invite_Type',
        'Manual_Count',
        'Final_Adult_Count',
        'Card_Status',
        'Card_Channel',
        'Sent_By',
        'Sent_Date',
        'Walima_RSVP',
        'Walima_Count',
        'Baraat_Going',
        'Baraat_Count',
        'Assigned_Vehicle',
        'Seat_Mode',
        'Seat_Number',
      ],
      filtered
    );
  };

  return (
    <div className="space-y-4">
      <PrintHeader
        title="Guest Master & Reception Final Adult Count"
        subtitle={`Showing ${filtered.length} groups · Baraat: ${totals.baraatAdults} adults · Reception/Walima: ${totals.walimaAdults} adults`}
      />

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div>
          <h1 className="font-serif text-2xl font-bold text-stone-900">Guests Master</h1>
          <p className="text-xs sm:text-sm text-stone-500">
            Unified Baraat &amp; Reception list · Strict adult counts only (min 1)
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
            Print Reception Count
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => {
                  setImportRows([]);
                  setImportOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-sand-200 text-stone-700 hover:bg-sand-100"
              >
                <Upload className="w-3.5 h-3.5" />
                Import CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-burgundy-700 text-white hover:bg-burgundy-800 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Add Guest
              </button>
            </>
          )}
        </div>
      </div>

      {/* Live Totals Strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="bg-white rounded-2xl border border-sand-200 p-3 text-center">
          <div className="text-[11px] font-semibold text-stone-500">Total Adults</div>
          <div className="font-serif text-2xl font-bold text-stone-900 tabular-nums">{totals.finalAdults}</div>
        </div>
        <div className="bg-white rounded-2xl border border-burgundy-200 p-3 text-center">
          <div className="text-[11px] font-semibold text-burgundy-700">Baraat Adults</div>
          <div className="font-serif text-2xl font-bold text-burgundy-800 tabular-nums">{totals.baraatAdults}</div>
        </div>
        <div className="bg-white rounded-2xl border border-emerald-200 p-3 text-center">
          <div className="text-[11px] font-semibold text-emerald-700">Reception Adults</div>
          <div className="font-serif text-2xl font-bold text-emerald-800 tabular-nums">{totals.walimaAdults}</div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white rounded-2xl border border-sand-200 p-3 flex flex-col sm:flex-row gap-2.5 no-print">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, vehicle, sent by…"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-sand-200 text-sm focus:outline-none focus:ring-2 focus:ring-burgundy-200"
          />
        </div>
        <div className="grid grid-cols-3 sm:flex gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-2.5 py-2 rounded-xl border border-sand-200 bg-white text-xs font-medium"
          >
            <option value="All">All Sides</option>
            {GUEST_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="px-2.5 py-2 rounded-xl border border-sand-200 bg-white text-xs font-medium"
          >
            <option value="All">All Events</option>
            <option value="Baraat">Baraat Going</option>
            <option value="Walima">Reception RSVP</option>
          </select>
          <select
            value={cardFilter}
            onChange={(e) => setCardFilter(e.target.value)}
            className="px-2.5 py-2 rounded-xl border border-sand-200 bg-white text-xs font-medium"
          >
            <option value="All">All Cards</option>
            {CARD_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No guests match your filters"
          description="Try clearing filters or add a new guest using the Unified Baraat + Reception form."
        />
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden no-print">
            {filtered.map((g) => (
              <div key={g.Guest_ID} className="bg-white rounded-2xl border border-sand-200 p-4 shadow-soft space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-stone-900 leading-snug">{g.Name}</h3>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-stone-500">
                      <span>{g.Category}</span>
                      <span>·</span>
                      <span>{g.Invite_Type.replace('_', ' ')}</span>
                      <span>·</span>
                      <strong className="text-stone-800">{g.Final_Adult_Count} Adults</strong>
                    </div>
                  </div>
                  <StatusBadge value={g.Card_Status} />
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded-xl bg-burgundy-50/60 border border-burgundy-100">
                    <div className="text-[10px] font-semibold text-burgundy-700">Baraat</div>
                    <div className="font-bold text-stone-900 mt-0.5">
                      {isYes(g.Baraat_Going) ? `YES (${g.Baraat_Count} adults)` : 'NO'}
                    </div>
                    {g.Assigned_Vehicle && (
                      <div className="text-[10px] text-stone-600 mt-0.5">
                        {g.Assigned_Vehicle} · {g.Seat_Mode}
                      </div>
                    )}
                  </div>
                  <div className="p-2 rounded-xl bg-emerald-50/60 border border-emerald-100">
                    <div className="text-[10px] font-semibold text-emerald-700">Reception / Walima</div>
                    <div className="font-bold text-stone-900 mt-0.5">
                      {isYes(g.Walima_RSVP) ? `YES (${g.Walima_Count} adults)` : 'NO'}
                    </div>
                    <div className="text-[10px] text-stone-600 mt-0.5">{g.Card_Channel}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-sand-100">
                  <div className="flex items-center gap-1.5">
                    {g.Phone && (
                      <a
                        href={`tel:${g.Phone}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-sand-100 text-stone-700"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        Call
                      </a>
                    )}
                    {showWhatsApp && g.Phone && (
                      <a
                        href={buildWhatsAppLink(g, config)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WA
                      </a>
                    )}
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(g);
                          setModalOpen(true);
                        }}
                        className="p-2 rounded-lg text-stone-600 hover:bg-sand-100"
                        aria-label="Edit"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(g)}
                        className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                        aria-label="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop & Print Table */}
          <div className="hidden md:block print:block bg-white rounded-2xl border border-sand-200 shadow-soft overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-sand-50 border-b border-sand-200 text-left text-[11px] uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="py-3 px-4">Guest Name</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Invite</th>
                    <th className="py-3 px-3 text-center">Adults</th>
                    <th className="py-3 px-3 text-center">Baraat</th>
                    <th className="py-3 px-3 text-center">Reception</th>
                    <th className="py-3 px-3">Vehicle / Seat</th>
                    <th className="py-3 px-3">Card</th>
                    <th className="py-3 px-4 text-right no-print">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-100">
                  {filtered.map((g) => (
                    <tr key={g.Guest_ID} className="hover:bg-sand-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-stone-900">{g.Name}</div>
                        <div className="text-xs text-stone-500">{g.Phone || '—'}</div>
                      </td>
                      <td className="py-3 px-3 text-xs text-stone-700">{g.Category}</td>
                      <td className="py-3 px-3 text-xs text-stone-700">
                        {g.Invite_Type.replace('_', ' ')}
                        {g.Manual_Count ? <span className="text-burgundy-700"> (Manual)</span> : ''}
                      </td>
                      <td className="py-3 px-3 text-center font-bold tabular-nums">{g.Final_Adult_Count}</td>
                      <td className="py-3 px-3 text-center">
                        {isYes(g.Baraat_Going) ? (
                          <span className="font-semibold text-burgundy-800">{g.Baraat_Count}</span>
                        ) : (
                          <span className="text-stone-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {isYes(g.Walima_RSVP) ? (
                          <span className="font-semibold text-emerald-800">{g.Walima_Count}</span>
                        ) : (
                          <span className="text-stone-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs">
                        {g.Assigned_Vehicle ? (
                          <div>
                            <span className="font-semibold text-stone-800">{g.Assigned_Vehicle}</span>
                            <div className="flex items-center gap-1 mt-0.5">
                              <span className="text-[10px] text-stone-500">Seat {g.Seat_Number || '—'}</span>
                              <StatusBadge value={g.Seat_Mode} className="text-[9px] px-1.5 py-0" />
                            </div>
                          </div>
                        ) : (
                          <span className="text-stone-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge value={g.Card_Status} />
                        <div className="text-[10px] text-stone-500 mt-0.5">{g.Card_Channel}</div>
                      </td>
                      <td className="py-3 px-4 text-right no-print">
                        <div className="inline-flex items-center gap-1">
                          {showWhatsApp && g.Phone && (
                            <a
                              href={buildWhatsAppLink(g, config)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
                              title="Send WhatsApp Card"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                          )}
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditing(g);
                                  setModalOpen(true);
                                }}
                                className="p-1.5 rounded-lg text-stone-600 hover:bg-sand-100"
                                title="Edit"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleting(g)}
                                className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                                title="Delete"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-sand-50 border-t-2 border-sand-200 font-bold text-stone-900">
                  <tr>
                    <td className="py-3 px-4" colSpan={3}>Total ({filtered.length} groups)</td>
                    <td className="py-3 px-3 text-center tabular-nums">{totals.finalAdults}</td>
                    <td className="py-3 px-3 text-center tabular-nums text-burgundy-800">{totals.baraatAdults}</td>
                    <td className="py-3 px-3 text-center tabular-nums text-emerald-800">{totals.walimaAdults}</td>
                    <td colSpan={3} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Unified Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit Guest (Unified Form)' : 'Add Guest (Unified Baraat + Reception)'}
        subtitle="Syncs to Guest Master, Card Tracker, Adult Totals, and Baraat Innova Seating."
        maxWidth="max-w-2xl"
      >
        <UnifiedGuestForm
          initialData={editing}
          vehicles={vehicles}
          defaultSentBy={user?.Name || ''}
          allowSeatControls={allowSeatControls}
          submitting={busy}
          onSubmit={handleSave}
          onCancel={() => {
            setModalOpen(false);
            setEditing(null);
          }}
        />
      </Modal>

      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Bulk Import Guests (CSV)"
        subtitle="Strict adults-only counts — auto-assigns Baraat Innova seats."
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-sand-50 border border-sand-200 text-xs space-y-2">
            <p className="text-stone-600">
              Columns supported: <code>Name, Phone, Category, Invite_Type, Manual_Count, Baraat_Going, Baraat_Count, Walima_RSVP, Walima_Count, Card_Channel, Sent_By</code>
            </p>
            <button
              type="button"
              onClick={() =>
                exportToCsv(
                  'guest-import-template.csv',
                  ['Name', 'Phone', 'Category', 'Invite_Type', 'Manual_Count', 'Baraat_Going', 'Baraat_Count', 'Walima_RSVP', 'Walima_Count', 'Card_Channel', 'Sent_By'],
                  [{ Name: 'Sample Family', Phone: '9000000000', Category: 'Family', Invite_Type: 'With_Family', Manual_Count: '', Baraat_Going: 'YES', Baraat_Count: 4, Walima_RSVP: 'YES', Walima_Count: 6, Card_Channel: 'WhatsApp', Sent_By: user?.Name || '' }]
                )
              }
              className="inline-flex items-center gap-1 text-burgundy-700 font-bold hover:underline"
            >
              <Download className="w-3.5 h-3.5" />
              Download Sample CSV Template
            </button>
          </div>

          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvFile}
            className="block w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-burgundy-700 file:text-white file:font-semibold"
          />

          <label className="flex items-center gap-2 text-xs text-stone-700">
            <input
              type="checkbox"
              checked={skipDupes}
              onChange={(e) => setSkipDupes(e.target.checked)}
              className="w-4 h-4 accent-burgundy-700"
            />
            Skip duplicate phone numbers automatically
          </label>

          {importRows.length > 0 && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
              Ready to import <strong>{importRows.length}</strong> guest group(s).
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-sand-200">
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="px-4 py-2 rounded-xl text-sm border border-sand-200"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!importRows.length || busy}
              onClick={confirmBulkImport}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-burgundy-700 text-white disabled:opacity-50"
            >
              {busy ? 'Importing…' : `Import ${importRows.length || ''} Guests`}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        busy={busy}
        title="Delete Guest"
        message={`Remove "${deleting?.Name}" from Guests_Master? Any assigned Innova seats will be released automatically.`}
      />
    </div>
  );
}
