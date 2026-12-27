import React from 'react';
import { useApp } from '../../context/AppContext';

export default function PrintHeader({ title, subtitle }) {
  const { config } = useApp();
  return (
    <div className="print-only mb-5 pb-3 border-b-2 border-burgundy-800">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-stone-500 font-semibold">
            {config.eventTitle} — {config.coupleNames}
          </p>
          <h1 className="font-serif text-2xl font-bold text-stone-900 mt-0.5">{title}</h1>
          {subtitle && <p className="text-xs text-stone-600 mt-0.5">{subtitle}</p>}
        </div>
        <div className="text-right text-[11px] text-stone-500">
          <div>Adults Only List</div>
          <div>Printed: {new Date().toLocaleString('en-IN')}</div>
        </div>
      </div>
    </div>
  );
}
