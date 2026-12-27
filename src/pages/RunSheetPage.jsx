import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Edit3,
  ExternalLink,
  MapPin,
  Phone,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmptyState } from '../components/ui/Badges';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';
import PrintHeader from '../components/ui/PrintHeader';

export default function RunSheetPage() {
  const { user, data, config, addRow, updateRow, deleteRow } = useApp();
  const isAdmin = user?.Role === 'Admin';
  const [phaseFilter, setPhaseFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const items = data.Run_Sheet || [];
  const filtered = useMemo(() => {
    if (phaseFilter === 'All') return items;
    return items.filter((i) => i.Phase === phaseFilter);
  }, [items, phaseFilter]);

  const handleSave = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      Phase: fd.get('Phase'),
      Time: String(fd.get('Time') || '').trim(),
      Title: String(fd.get('Title') || '').trim(),
      Incharge: String(fd.get('Incharge') || '').trim(),
      Venue_Map_Link: String(fd.get('Venue_Map_Link') || '').trim(),
      Contact: String(fd.get('Contact') || '').trim(),
    };
    setBusy(true);
    try {
      if (editing) {
        await updateRow('Run_Sheet', editing.Item_ID, payload, 'Run-sheet item updated.');
      } else {
        await addRow('Run_Sheet', payload, 'Added to run-sheet.');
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
      await deleteRow('Run_Sheet', deleting.Item_ID, 'Run-sheet item deleted.');
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <PrintHeader
        title="Event Run-Sheet & Venue Directory"
        subtitle={`Baraat Venue: ${config.baraatVenue} | Reception/Walima Venue: ${config.walimaVenue}`}
      />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div>
          <h1 className="font-serif text-2xl font-bold text-stone-900">Run-Sheet &amp; Venue Links</h1>
          <p className="text-xs sm:text-sm text-stone-500">
            Minute-to-minute schedule with Google Maps links &amp; emergency contacts
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-sand-200 text-stone-700 hover:bg-sand-100"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-burgundy-700 text-white hover:bg-burgundy-800 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Add Slot
            </button>
          )}
        </div>
      </div>

      {/* Venue Quick Links & Emergency Call */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <a
          href={config.baraatMapLink || '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-white rounded-2xl border border-burgundy-200 p-4 flex items-start gap-3 hover:border-burgundy-400 transition-colors shadow-soft"
        >
          <div className="p-2.5 rounded-xl bg-burgundy-50 text-burgundy-700 shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-burgundy-700">Baraat Venue</div>
            <div className="text-sm font-semibold text-stone-900 truncate">{config.baraatVenue}</div>
            <span className="inline-flex items-center gap-1 text-xs text-sky-700 font-semibold mt-0.5">
              Open Google Maps <ExternalLink className="w-3 h-3" />
            </span>
          </div>
        </a>

        <a
          href={config.walimaMapLink || '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-white rounded-2xl border border-emerald-200 p-4 flex items-start gap-3 hover:border-emerald-400 transition-colors shadow-soft"
        >
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Reception / Walima</div>
            <div className="text-sm font-semibold text-stone-900 truncate">{config.walimaVenue}</div>
            <span className="inline-flex items-center gap-1 text-xs text-sky-700 font-semibold mt-0.5">
              Open Google Maps <ExternalLink className="w-3 h-3" />
            </span>
          </div>
        </a>

        <a
          href={`tel:${config.emergencyPhone || ''}`}
          className="bg-red-50 rounded-2xl border border-red-200 p-4 flex items-start gap-3 hover:bg-red-100 transition-colors shadow-soft"
        >
          <div className="p-2.5 rounded-xl bg-red-600 text-white shrink-0">
            <Phone className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-red-700">Emergency Helpline</div>
            <div className="text-sm font-bold text-red-900 mt-0.5">{config.emergencyPhone || '—'}</div>
            <span className="text-xs text-red-700 font-medium">Tap for immediate call</span>
          </div>
        </a>
      </div>

      {/* Phase Filter */}
      <div className="flex items-center gap-2 no-print">
        {['All', 'Baraat', 'Reception'].map((ph) => (
          <button
            key={ph}
            type="button"
            onClick={() => setPhaseFilter(ph)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              phaseFilter === ph
                ? 'bg-burgundy-700 text-white border-burgundy-700'
                : 'bg-white text-stone-700 border-sand-200 hover:bg-sand-100'
            }`}
          >
            {ph}
          </button>
        ))}
      </div>

      {/* Timeline */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No schedule items yet"
          description="Add minute-to-minute Baraat & Reception slots."
        />
      ) : (
        <div className="relative space-y-3 pl-5 before:absolute before:left-2 before:top-3 before:bottom-3 before:w-0.5 before:bg-sand-300">
          {filtered.map((item) => (
            <div
              key={item.Item_ID}
              className="relative bg-white rounded-2xl border border-sand-200 p-4 shadow-soft print-break-inside-avoid"
            >
              <span
                className={`absolute -left-[19px] top-5 w-3.5 h-3.5 rounded-full border-2 border-white shadow-sm ${
                  item.Phase === 'Baraat' ? 'bg-burgundy-700' : 'bg-emerald-600'
                }`}
              />
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-burgundy-700">{item.Time}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sand-100 text-stone-600">
                      {item.Phase}
                    </span>
                  </div>
                  <h3 className="font-semibold text-stone-900 mt-1">{item.Title}</h3>
                  <div className="text-xs text-stone-500 mt-0.5">Incharge: {item.Incharge || '—'}</div>
                </div>

                <div className="flex flex-wrap items-center gap-2 no-print">
                  {item.Venue_Map_Link && (
                    <a
                      href={item.Venue_Map_Link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-sky-50 border border-sky-200 text-sky-800 hover:bg-sky-100"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Map
                    </a>
                  )}
                  {item.Contact && (
                    <a
                      href={`tel:${item.Contact}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Call
                    </a>
                  )}
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(item);
                          setModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-stone-600 hover:bg-sand-100"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(item)}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Run-Sheet Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit Schedule Slot' : 'Add Schedule Slot'}
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Phase</label>
              <select
                name="Phase"
                defaultValue={editing?.Phase || 'Baraat'}
                className="w-full px-3 py-2 rounded-xl border border-sand-200 bg-white"
              >
                <option value="Baraat">Baraat</option>
                <option value="Reception">Reception</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Time *</label>
              <input
                name="Time"
                required
                defaultValue={editing?.Time || ''}
                placeholder="e.g., 05:15 PM"
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Event Title *</label>
            <input
              name="Title"
              required
              defaultValue={editing?.Title || ''}
              className="w-full px-3 py-2 rounded-xl border border-sand-200"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Incharge</label>
              <input
                name="Incharge"
                defaultValue={editing?.Incharge || ''}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Contact Phone</label>
              <input
                name="Contact"
                type="tel"
                defaultValue={editing?.Contact || ''}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Google Maps Link</label>
            <input
              name="Venue_Map_Link"
              type="url"
              defaultValue={editing?.Venue_Map_Link || ''}
              placeholder="https://maps.google.com/..."
              className="w-full px-3 py-2 rounded-xl border border-sand-200"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-sand-200">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm border border-sand-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-burgundy-700 text-white"
            >
              {busy ? 'Saving…' : 'Save Slot'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        busy={busy}
        title="Delete Schedule Slot"
        message={`Remove "${deleting?.Title}" from Run_Sheet?`}
      />
    </div>
  );
}
