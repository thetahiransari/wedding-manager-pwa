import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Clock,
  Download,
  Edit3,
  Plus,
  Printer,
  Trash2,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DISPATCH_STATUSES, EVENT_PHASES, TASK_TYPES } from '../config/constants';
import { exportToCsv } from '../lib/logic';
import { EmptyState, StatusBadge } from '../components/ui/Badges';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';
import PrintHeader from '../components/ui/PrintHeader';

export default function TasksPage() {
  const { user, data, canEdit, addRow, updateRow, deleteRow, clearDoneTasks } = useApp();
  const [phaseFilter, setPhaseFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const tasks = data.Tasks_Dispatch || [];

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (phaseFilter !== 'All' && t.Phase !== phaseFilter) return false;
      if (typeFilter !== 'All' && t.Type !== typeFilter) return false;
      if (statusFilter !== 'All' && t.Dispatch_Status !== statusFilter) return false;
      return true;
    });
  }, [tasks, phaseFilter, typeFilter, statusFilter]);

  const handleSave = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      Title: String(fd.get('Title') || '').trim(),
      Type: fd.get('Type'),
      Phase: fd.get('Phase'),
      Assigned_To: String(fd.get('Assigned_To') || '').trim(),
      Dispatch_Status: fd.get('Dispatch_Status'),
      Due_Time: String(fd.get('Due_Time') || '').trim(),
      Priority: fd.get('Priority') || 'Normal',
      Notes: String(fd.get('Notes') || '').trim(),
    };
    setBusy(true);
    try {
      if (editing) {
        await updateRow('Tasks_Dispatch', editing.Task_ID, payload, 'Task updated.');
      } else {
        await addRow('Tasks_Dispatch', payload, 'Manual task added to sheet.');
      }
      setModalOpen(false);
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  const cycleStatus = async (task) => {
    const idx = DISPATCH_STATUSES.indexOf(task.Dispatch_Status);
    const next = DISPATCH_STATUSES[(idx + 1) % DISPATCH_STATUSES.length];
    await updateRow('Tasks_Dispatch', task.Task_ID, { Dispatch_Status: next }, `Status: ${next}`);
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteRow('Tasks_Dispatch', deleting.Task_ID, 'Task deleted.');
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    exportToCsv(
      'wedding-tasks-dispatch.csv',
      ['Task_ID', 'Title', 'Type', 'Phase', 'Assigned_To', 'Dispatch_Status', 'Due_Time', 'Notes', 'Created_At'],
      filtered
    );
  };

  return (
    <div className="space-y-4">
      <PrintHeader
        title="Tasks & Dispatch Checklist"
        subtitle={`${filtered.length} items · Phase: ${phaseFilter} · Type: ${typeFilter}`}
      />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div>
          <h1 className="font-serif text-2xl font-bold text-stone-900">Tasks &amp; Dispatch</h1>
          <p className="text-xs sm:text-sm text-stone-500">
            Pre-Wedding, Baraat &amp; Reception tasks and logistics (full manual + sheet CRUD)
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
            Print Sheet
          </button>
          {canEdit && (
            <>
              {user?.Role === 'Admin' && tasks.some((t) => t.Dispatch_Status === 'Done') && (
                <button
                  type="button"
                  onClick={clearDoneTasks}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-sand-200 text-stone-600 hover:bg-red-50 hover:text-red-700"
                >
                  Clear Done
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-burgundy-700 text-white hover:bg-burgundy-800 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Add Custom Task
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-sand-200 p-3 grid grid-cols-3 gap-2 no-print">
        <select
          value={phaseFilter}
          onChange={(e) => setPhaseFilter(e.target.value)}
          className="px-2.5 py-2 rounded-xl border border-sand-200 bg-white text-xs font-medium"
        >
          <option value="All">All Phases</option>
          {EVENT_PHASES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-2.5 py-2 rounded-xl border border-sand-200 bg-white text-xs font-medium"
        >
          <option value="All">All Types</option>
          {TASK_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-2.5 py-2 rounded-xl border border-sand-200 bg-white text-xs font-medium"
        >
          <option value="All">All Statuses</option>
          {DISPATCH_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No tasks found"
          description="Add unlimited manual custom tasks, dispatches, or logistics items."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((t) => (
            <div
              key={t.Task_ID}
              className={`bg-white rounded-2xl border p-4 shadow-soft space-y-2.5 print-break-inside-avoid ${
                t.Dispatch_Status === 'Done' || t.Dispatch_Status === 'Delivered'
                  ? 'border-emerald-200 bg-emerald-50/20'
                  : 'border-sand-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-sand-100 text-stone-600">
                      {t.Phase}
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-burgundy-50 text-burgundy-700">
                      {t.Type}
                    </span>
                    {t.Priority === 'High' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">
                        HIGH
                      </span>
                    )}
                  </div>
                  <h3 className={`font-semibold text-stone-900 leading-snug ${t.Dispatch_Status === 'Done' ? 'line-through text-stone-500' : ''}`}>
                    {t.Title}
                  </h3>
                </div>

                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => cycleStatus(t)}
                    title="Tap to cycle status"
                    className="shrink-0"
                  >
                    <StatusBadge value={t.Dispatch_Status} />
                  </button>
                ) : (
                  <StatusBadge value={t.Dispatch_Status} />
                )}
              </div>

              {t.Notes && <p className="text-xs text-stone-600 leading-relaxed">{t.Notes}</p>}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-sand-100 text-xs text-stone-500">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="inline-flex items-center gap-1 truncate">
                    <User className="w-3.5 h-3.5" />
                    {t.Assigned_To || 'Unassigned'}
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <Clock className="w-3.5 h-3.5" />
                    {t.Due_Time || '—'}
                  </span>
                </div>

                {canEdit && (
                  <div className="flex items-center gap-1 no-print shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(t);
                        setModalOpen(true);
                      }}
                      className="p-1.5 rounded-lg text-stone-600 hover:bg-sand-100"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(t)}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit Task / Dispatch' : 'Add Manual Task / Dispatch'}
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Task / Dispatch Title *</label>
            <input
              name="Title"
              required
              defaultValue={editing?.Title || ''}
              placeholder="e.g., Confirm generator fuel & lighting test"
              className="w-full px-3.5 py-2.5 rounded-xl border border-sand-200"
            />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Type</label>
              <select
                name="Type"
                defaultValue={editing?.Type || 'Task'}
                className="w-full px-2.5 py-2 rounded-xl border border-sand-200 bg-white text-sm"
              >
                {TASK_TYPES.map((x) => (
                  <option key={x} value={x}>{x}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Phase</label>
              <select
                name="Phase"
                defaultValue={editing?.Phase || 'Pre-Wedding'}
                className="w-full px-2.5 py-2 rounded-xl border border-sand-200 bg-white text-sm"
              >
                {EVENT_PHASES.map((x) => (
                  <option key={x} value={x}>{x}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Status</label>
              <select
                name="Dispatch_Status"
                defaultValue={editing?.Dispatch_Status || 'Pending'}
                className="w-full px-2.5 py-2 rounded-xl border border-sand-200 bg-white text-sm"
              >
                {DISPATCH_STATUSES.map((x) => (
                  <option key={x} value={x}>{x}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Assigned To</label>
              <input
                name="Assigned_To"
                defaultValue={editing?.Assigned_To || user?.Name || ''}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Due Time</label>
              <input
                name="Due_Time"
                defaultValue={editing?.Due_Time || ''}
                placeholder="e.g., Day -1 / 04:00 PM"
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">Priority</label>
              <select
                name="Priority"
                defaultValue={editing?.Priority || 'Normal'}
                className="w-full px-3 py-2 rounded-xl border border-sand-200 bg-white text-sm"
              >
                <option value="Normal">Normal</option>
                <option value="High">High (Urgent)</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Notes</label>
            <textarea
              name="Notes"
              rows={3}
              defaultValue={editing?.Notes || ''}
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
              {busy ? 'Saving…' : 'Save Task'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        busy={busy}
        title="Delete Task"
        message={`Delete "${deleting?.Title}" from Tasks_Dispatch?`}
      />
    </div>
  );
}
