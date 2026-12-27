import React from 'react';
import { ROLE_META } from '../../config/constants';

const STATUS_STYLES = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Sent: 'bg-sky-50 text-sky-800 border-sky-200',
  Delivered: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Viewed: 'bg-burgundy-50 text-burgundy-800 border-burgundy-200',
  Packed: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Dispatched: 'bg-sky-50 text-sky-800 border-sky-200',
  Done: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Partial: 'bg-amber-50 text-amber-800 border-amber-200',
  YES: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  NO: 'bg-stone-100 text-stone-600 border-stone-200',
  AUTO: 'bg-sky-50 text-sky-800 border-sky-200',
  MANUAL: 'bg-gold-50 text-gold-700 border-gold-200',
};

export function StatusBadge({ value, className = '' }) {
  const cls = STATUS_STYLES[value] || 'bg-stone-100 text-stone-700 border-stone-200';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${cls} ${className}`}
    >
      {value || '—'}
    </span>
  );
}

export function RoleBadge({ role }) {
  const meta = ROLE_META[role] || { label: role, badgeClass: 'bg-stone-100 text-stone-700 border-stone-200' };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${meta.badgeClass}`}
    >
      {meta.label}
    </span>
  );
}

export function OccupancyBar({ filled, total, isDulha = false }) {
  const pct = total > 0 ? Math.min(100, Math.round((filled / total) * 100)) : 0;
  const barColor = isDulha
    ? 'bg-gradient-to-r from-gold-500 to-gold-400'
    : pct >= 100
    ? 'bg-burgundy-700'
    : pct >= 70
    ? 'bg-amber-500'
    : 'bg-emerald-500';
  return (
    <div className="w-full h-2.5 bg-sand-100 rounded-full overflow-hidden border border-sand-200/70">
      <div
        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4 bg-white rounded-2xl border border-dashed border-sand-300">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-sand-100 text-burgundy-700 flex items-center justify-center mb-3">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h3 className="text-base font-semibold text-stone-800">{title}</h3>
      {description && <p className="text-sm text-stone-500 mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
