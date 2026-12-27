import React, { useState } from 'react';
import { Edit3, KeyRound, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_SECTIONS, ROLE_META, ROLES } from '../config/constants';
import { EmptyState, RoleBadge, StatusBadge } from '../components/ui/Badges';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';

export default function RolesPage() {
  const { user, data, addRow, updateRow, deleteRow } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [roleVal, setRoleVal] = useState('Card_Distributor');
  const [sectionsVal, setSectionsVal] = useState(ROLE_META.Card_Distributor.defaultSections);
  const [canEditVal, setCanEditVal] = useState(true);
  const [busy, setBusy] = useState(false);

  const users = data.Users_Roles || [];

  const openModal = (u = null) => {
    setEditing(u);
    const r = u?.Role || 'Card_Distributor';
    setRoleVal(r);
    const sec = u?.Assigned_Sections
      ? String(u.Assigned_Sections)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : ROLE_META[r]?.defaultSections || ['dashboard'];
    setSectionsVal(sec);
    setCanEditVal(u ? u.Can_Edit === 'YES' : true);
    setModalOpen(true);
  };

  const handleRoleChange = (newRole) => {
    setRoleVal(newRole);
    setSectionsVal(ROLE_META[newRole]?.defaultSections || ['dashboard']);
    setCanEditVal(newRole === 'Admin' || newRole === 'Card_Distributor' || newRole === 'Baraat_Coordinator');
  };

  const toggleSection = (secId) => {
    setSectionsVal((prev) =>
      prev.includes(secId) ? prev.filter((s) => s !== secId) : [...prev, secId]
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      Name: String(fd.get('Name') || '').trim(),
      Phone: String(fd.get('Phone') || '').trim(),
      PIN: String(fd.get('PIN') || '').trim(),
      Role: roleVal,
      Can_Edit: canEditVal ? 'YES' : 'NO',
      Assigned_Sections: sectionsVal.length ? sectionsVal.join(',') : 'dashboard',
    };
    setBusy(true);
    try {
      if (editing) {
        await updateRow('Users_Roles', editing.User_ID, payload, 'User role updated.');
      } else {
        await addRow('Users_Roles', payload, 'New user added.');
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
      await deleteRow('Users_Roles', deleting.User_ID, 'User removed.');
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold text-stone-900">Users &amp; Role Permissions</h1>
          <p className="text-xs sm:text-sm text-stone-500">
            Manage Phone + 4-digit PIN logins, edit permissions &amp; exact visible modules
          </p>
        </div>

        <button
          type="button"
          onClick={() => openModal(null)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-burgundy-700 text-white hover:bg-burgundy-800 shadow-sm self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add User Role
        </button>
      </div>

      {/* Role Descriptions Reference */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {ROLES.map((r) => (
          <div key={r} className="bg-white rounded-2xl border border-sand-200 p-3 space-y-1">
            <RoleBadge role={r} />
            <p className="text-[11px] text-stone-500 leading-snug">{ROLE_META[r].description}</p>
          </div>
        ))}
      </div>

      {users.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No users found"
          description="Add team members with Phone + 4-digit PIN access."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {users.map((u) => {
            const secs = String(u.Assigned_Sections || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
            return (
              <div key={u.User_ID} className="bg-white rounded-2xl border border-sand-200 p-4 shadow-soft space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-stone-900">{u.Name}</h3>
                      <RoleBadge role={u.Role} />
                    </div>
                    <div className="flex items-center gap-3 text-xs text-stone-500 mt-1">
                      <span className="font-mono">{u.Phone}</span>
                      <span className="inline-flex items-center gap-1 font-mono bg-sand-100 px-1.5 py-0.5 rounded">
                        <KeyRound className="w-3 h-3" />
                        PIN: {u.PIN || '••••'}
                      </span>
                    </div>
                  </div>

                  <StatusBadge value={u.Can_Edit === 'YES' ? 'YES' : 'NO'} />
                </div>

                <div className="flex flex-wrap gap-1">
                  {secs.map((s) => (
                    <span
                      key={s}
                      className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-sand-50 border border-sand-200 text-stone-600"
                    >
                      {s}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-sand-100 text-[11px] text-stone-500">
                  <span>Can Edit: <strong>{u.Can_Edit === 'YES' ? 'YES' : 'Read-only'}</strong></span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openModal(u)}
                      className="p-1.5 rounded-lg text-stone-600 hover:bg-sand-100"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    {u.User_ID !== user?.User_ID && (
                      <button
                        type="button"
                        onClick={() => setDeleting(u)}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* User Role Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? `Edit ${editing.Name}` : 'Add User & Permissions'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">Full Name *</label>
              <input
                name="Name"
                required
                defaultValue={editing?.Name || ''}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Phone (10 digits) *</label>
              <input
                name="Phone"
                type="tel"
                required
                defaultValue={editing?.Phone || ''}
                className="w-full px-3 py-2 rounded-xl border border-sand-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">4-Digit PIN *</label>
              <input
                name="PIN"
                inputMode="numeric"
                required={!editing}
                defaultValue={editing?.PIN || ''}
                placeholder="e.g., 1234"
                className="w-full px-3 py-2 rounded-xl border border-sand-200 font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">Role</label>
              <select
                value={roleVal}
                onChange={(e) => handleRoleChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-sand-200 bg-white"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_META[r].label} ({r})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-sand-50 border border-sand-200 cursor-pointer">
            <input
              type="checkbox"
              checked={canEditVal}
              onChange={(e) => setCanEditVal(e.target.checked)}
              className="w-4 h-4 accent-burgundy-700"
            />
            <div>
              <div className="text-xs font-bold text-stone-800">Can Edit Records (Can_Edit = YES)</div>
              <div className="text-[11px] text-stone-500">Uncheck for view-only access within assigned modules.</div>
            </div>
          </label>

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-stone-600">
              Assigned Visible Modules
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ALL_SECTIONS.map((sec) => {
                const checked = sectionsVal.includes(sec.id);
                return (
                  <label
                    key={sec.id}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                      checked
                        ? 'bg-burgundy-50 border-burgundy-300 text-burgundy-900'
                        : 'bg-white border-sand-200 text-stone-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSection(sec.id)}
                      className="w-3.5 h-3.5 accent-burgundy-700"
                    />
                    <span className="truncate">{sec.shortLabel}</span>
                  </label>
                );
              })}
            </div>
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
              {busy ? 'Saving…' : 'Save User'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        busy={busy}
        title="Delete User"
        message={`Revoke access and remove "${deleting?.Name}" from Users_Roles?`}
      />
    </div>
  );
}
