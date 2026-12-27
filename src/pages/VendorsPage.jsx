import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Phone,
  Plus,
  Printer,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { VENDOR_CATEGORIES, VENDOR_STATUSES } from '../config/constants';
import { exportToCsv, formatCurrency } from '../lib/logic';
import { EmptyState, StatusBadge } from '../components/ui/Badges';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';
import PrintHeader from '../components/ui/PrintHeader';

export default function VendorsPage() {
  const { data, canEdit, addRow, updateRow, deleteRow, recordVendorPayment } = useApp();
  const [catFilter, setCatFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [payVendor, setPayVendor] = useState(null);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [totalInput, setTotalInput] = useState('');
  const [advanceInput, setAdvanceInput] = useState('');
  const [busy, setBusy] = useState(false);

  const vendors = data.Vendors_Budget || [];
  const filtered = useMemo(() => {
    if (catFilter === 'All') return vendors;
    return vendors.filter((v) => v.Category === catFilter);
  }, [vendors, catFilter]);

  const totals = useMemo(() => {
    const total = vendors.reduce((s, v) => s + (Number(v.Total_Amount) || 0), 0);
    const paid = vendors.reduce((s, v) => s + (Number(v.Advance_Paid) || 0), 0);
    return { total, paid, balance: Math.max(0, total - paid) };
  }, [vendors]);

  const openModal = (vendor = null) => {
    setEditing(vendor);
    setTotalInput(vendor ? String(vendor.Total_Amount) : '');
    setAdvanceInput(vendor ? String(vendor.Advance_Paid) : '0');
    setModalOpen(true);
  };

  const liveBalance = Math.max(0, (Number(totalInput) || 0) - (Number(advanceInput) || 0));

  const handleSave = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const total = Math.max(0, Number(totalInput) || 0);
    const advance = Math.max(0, Number(advanceInput) || 0);
    const balance = Math.max(0, total - advance);
    const payload = {
      Category: fd.get('Category'),
      Vendor_Name: String(fd.get('Vendor_Name') || '').trim(),
      Phone: String(fd.get('Phone') || '').trim(),
      Total_Amount: total,
      Advance_Paid: advance,
      Balance_Due: balance,
      Due_Date: String(fd.get('Due_Date') || '').trim(),
      Status: fd.get('Status') || (balance === 0 && total > 0 ? 'Paid' : advance > 0 ? 'Partial' : 'Pending'),
    };
    setBusy(true);
    try {
      if (editing) {
        await updateRow('Vendors_Budget', editing.Vendor_ID, payload, 'Vendor updated.');
      } else {
        await addRow('Vendors_Budget', payload, 'Vendor added to budget.');
      }
      setModalOpen(false);
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payVendor) return;
    const fd = new FormData(e.currentTarget);
    const amount = Number(fd.get('amount')) || 0;
    const note = String(fd.get('note') || '').trim();
    const date = String(fd.get('date') || new Date().toISOString().slice(0, 10));
    if (amount <= 0) return;
    setBusy(true);
    try {
      await recordVendorPayment(payVendor.Vendor_ID, { amount, note, date });
      setPayVendor(null);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteRow('Vendors_Budget', deleting.Vendor_ID, 'Vendor deleted.');
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    exportToCsv(
      'wedding-vendors-budget.csv',
      ['Vendor_ID', 'Category', 'Vendor_Name', 'Phone', 'Total_Amount', 'Advance_Paid', 'Balance_Due', 'Due_Date', 'Status'],
      filtered
    );
  };

  return (
    <div className="space-y-4">
      <PrintHeader
        title="Vendors & Budget Summary"
        subtitle={`Total: ${formatCurrency(totals.total)} · Advance Paid: ${formatCurrency(totals.paid)} · Balance Due: ${formatCurrency(totals.balance)}`}
      />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div>
          <h1 className="font-serif text-2xl font-bold text-stone-900">Vendors &amp; Budget</h1>
          <p className="text-xs sm:text-sm text-stone-500">
            Catering, Hall, Decor, Photography, Sound &amp; Innova Rentals · Auto-calculated Balance Due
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
            Print
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => openModal(null)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-burgundy-700 text-white hover:bg-burgundy-800 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Add Vendor
            </button>
          )}
        </div>
      </div>

      {/* KPI Totals */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="bg-white rounded-2xl border border-sand-200 p-3.5">
          <div className="text-[11px] font-semibold text-stone-500">Total Budget</div>
          <div className="font-serif text-lg sm:text-2xl font-bold text-stone-900 tabular-nums">
            {formatCurrency(totals.total)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-emerald-200 p-3.5">
          <div className="text-[11px] font-semibold text-emerald-700">Advance Paid</div>
          <div className="font-serif text-lg sm:text-2xl font-bold text-emerald-800 tabular-nums">
            {formatCurrency(totals.paid)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-amber-200 p-3.5">
          <div className="text-[11px] font-semibold text-amber-700">Balance Due</div>
          <div className="font-serif text-lg sm:text-2xl font-bold text-amber-800 tabular-nums">
            {formatCurrency(totals.balance)}
          </div>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-print">
        {['All', ...VENDOR_CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap ${
              catFilter === cat
                ? 'bg-stone-900 text-white border-stone-900'
                : 'bg-white text-stone-700 border-sand-200 hover:bg-sand-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No vendors in this category"
          description="Add vendor quotes, advance payments, and due dates."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((v) => {
            const pct = v.Total_Amount > 0 ? Math.min(100, Math.round((v.Advance_Paid / v.Total_Amount) * 100)) : 0;
            return (
              <div key={v.Vendor_ID} className="bg-white rounded-2xl border border-sand-200 p-4 shadow-soft space-y-3 print-break-inside-avoid">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-burgundy-700">
                      {v.Category}
                    </span>
                    <h3 className="font-semibold text-stone-900 leading-snug">{v.Vendor_Name}</h3>
                    <div className="text-xs text-stone-500 mt-0.5">Due: {v.Due_Date || '—'}</div>
                  </div>
                  <StatusBadge value={v.Status} />
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs bg-sand-50 rounded-xl p-2.5 border border-sand-200/70">
                  <div>
                    <div className="text-[10px] text-stone-500">Total</div>
                    <div className="font-bold text-stone-900 tabular-nums">{formatCurrency(v.Total_Amount)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-emerald-700">Paid</div>
                    <div className="font-bold text-emerald-800 tabular-nums">{formatCurrency(v.Advance_Paid)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-amber-700">Balance</div>
                    <div className="font-bold text-amber-800 tabular-nums">{formatCurrency(v.Balance_Due)}</div>
                  </div>
                </div>

                <div className="w-full h-2 bg-sand-100 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                </div>

                <div className="flex items-center justify-between pt-1">
                  {v.Phone ? (
                    <a
                      href={`tel:${v.Phone}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-stone-700 hover:text-burgundy-700"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      {v.Phone}
                    </a>
                  ) : (
                    <span />
                  )}

                  {canEdit && (
                    <div className="flex items-center gap-1 no-print">
                      <button
                        type="button"
                        onClick={() => setPayVendor(v)}
                        className="px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                      >
                        + Pay
                      </button>
                      <button
                        type="button"
                        onClick={() => openModal(v)}
                        className="p-1.5 rounded-lg text-stone-600 hover:bg-sand-100"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(v)}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Vendor Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit Vendor & Payment' : 'Add Vendor'}
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Category</label>
              <select
                name="Category"
                defaultValue={editing?.Category || 'Catering'}
                className="w-full px-3 py-2 rounded-xl border border-sand-200 bg-white"
              >
                {VENDOR_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Status</label>
              <select
                name="Status"
                defaultValue={editing?.Status || 'Pending'}
                className="w-full px-3 py-2 rounded-xl border border-sand-200 bg-white"
              >
                {VENDOR_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">Vendor Name *</label>
              <input
                name="Vendor_Name"
                required
                defaultValue={editing?.Vendor_Name || ''}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Phone</label>
              <input
                name="Phone"
                type="tel"
                defaultValue={editing?.Phone || ''}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Due Date</label>
              <input
                name="Due_Date"
                type="date"
                defaultValue={editing?.Due_Date || ''}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Total Amount (₹) *</label>
              <input
                type="number"
                min="0"
                required
                value={totalInput}
                onChange={(e) => setTotalInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Advance Paid (₹)</label>
              <input
                type="number"
                min="0"
                value={advanceInput}
                onChange={(e) => setAdvanceInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between text-sm">
            <span className="font-semibold text-amber-900">Auto-Calculated Balance Due</span>
            <span className="font-serif font-bold text-lg text-amber-800 tabular-nums">
              {formatCurrency(liveBalance)}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-sand-200">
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
              {busy ? 'Saving…' : 'Save Vendor'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(payVendor)}
        onClose={() => setPayVendor(null)}
        title={`Record Payment — ${payVendor?.Vendor_Name || ''}`}
        subtitle={`Current Balance Due: ${formatCurrency(payVendor?.Balance_Due || 0)}`}
        maxWidth="max-w-md"
      >
        {payVendor && (
          <form onSubmit={handleRecordPayment} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Amount Paid (₹) *</label>
              <input
                name="amount"
                type="number"
                min="1"
                required
                defaultValue={payVendor.Balance_Due > 0 ? payVendor.Balance_Due : ''}
                className="w-full px-3 py-2.5 rounded-xl border border-sand-200"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Date</label>
                <input
                  name="date"
                  type="date"
                  defaultValue={new Date().toISOString().slice(0, 10)}
                  className="w-full px-3 py-2 rounded-xl border border-sand-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Method / Note</label>
                <input
                  name="note"
                  placeholder="UPI / Cash / Cheque"
                  className="w-full px-3 py-2 rounded-xl border border-sand-200"
                />
              </div>
            </div>

            {(payVendor.Payment_Log || []).length > 0 && (
              <div className="pt-2 border-t border-sand-200 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Payment History</div>
                <div className="max-h-32 overflow-y-auto divide-y divide-sand-100 text-xs">
                  {payVendor.Payment_Log.map((p) => (
                    <div key={p.id} className="flex items-center justify-between py-1.5">
                      <span className="text-stone-600">{p.date} · {p.note || 'Installment'}</span>
                      <strong className="text-emerald-700 tabular-nums">{formatCurrency(p.amount)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-sand-200">
              <button
                type="button"
                onClick={() => setPayVendor(null)}
                className="px-4 py-2 rounded-xl text-sm border border-sand-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-700 text-white"
              >
                {busy ? 'Saving…' : 'Record Payment'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        busy={busy}
        title="Delete Vendor"
        message={`Delete "${deleting?.Vendor_Name}" from Vendors_Budget?`}
      />
    </div>
  );
}
