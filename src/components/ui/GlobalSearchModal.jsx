import React, { useEffect, useRef, useState } from 'react';
import { CalendarClock, Car, CheckSquare, Search, Users, Wallet } from 'lucide-react';
import Modal from './Modal';
import { apiGlobalSearch } from '../../lib/api';

const ICONS = {
  guests: Users,
  vehicles: Car,
  tasks: CheckSquare,
  vendors: Wallet,
  runsheet: CalendarClock,
};

export default function GlobalSearchModal({ open, onClose, onJump }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      setQuery('');
      setResults([]);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !query.trim()) {
      setResults([]);
      return undefined;
    }
    const id = setTimeout(async () => {
      setBusy(true);
      try {
        const res = await apiGlobalSearch(query.trim());
        setResults(res.results || []);
      } catch {
        setResults([]);
      } finally {
        setBusy(false);
      }
    }, 200);
    return () => clearTimeout(id);
  }, [open, query]);

  return (
    <Modal open={open} onClose={onClose} title="Quick Search" subtitle="Search guests, Innova drivers, tasks, vendors & schedule" maxWidth="max-w-lg">
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type guest name, phone, Innova_01, driver, vendor…"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-sand-200 focus:outline-none focus:ring-2 focus:ring-burgundy-200"
          />
        </div>

        {busy && <p className="text-xs text-stone-400 text-center py-4">Searching…</p>}

        {!busy && query.trim() && results.length === 0 && (
          <p className="text-xs text-stone-500 text-center py-6">No matches found for “{query}”.</p>
        )}

        <div className="divide-y divide-sand-100 max-h-72 overflow-y-auto">
          {results.map((r, i) => {
            const Icon = ICONS[r.section] || Search;
            return (
              <button
                key={`${r.section}-${i}`}
                type="button"
                onClick={() => {
                  onJump(r.section);
                  onClose();
                }}
                className="w-full flex items-center gap-3 py-2.5 px-2 rounded-xl text-left hover:bg-sand-50 transition-colors"
              >
                <div className="p-2 rounded-lg bg-burgundy-50 text-burgundy-700 shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-stone-900 truncate">{r.title}</div>
                  <div className="text-xs text-stone-500 truncate">{r.subtitle}</div>
                </div>
                <span className="text-[10px] uppercase font-bold text-stone-400">{r.section}</span>
              </button>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
