import React, { useState } from 'react';
import {
  CalendarClock,
  Camera,
  Car,
  CheckSquare,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  Menu,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ALL_SECTIONS } from '../../config/constants';
import { useApp } from '../../context/AppContext';
import { RoleBadge } from '../ui/Badges';

const SECTION_ICONS = {
  dashboard: LayoutDashboard,
  guests: Users,
  vehicles: Car,
  cards: Mail,
  photos: Camera,
  tasks: CheckSquare,
  vendors: Wallet,
  runsheet: CalendarClock,
  roles: ShieldCheck,
};

export default function AppShell({ activeSection, onSelectSection, onOpenSettings, onOpenLogin, onOpenSearch, children }) {
  const { auth, user, config, allowedSections, cloudMeta, sseConnected, syncing, refreshData, logout } = useApp();
  const statusLabel =
    cloudMeta?.storageMode === 'firestore'
      ? sseConnected
        ? 'Cloud Run · Live'
        : 'Firestore Sync'
      : sseConnected
      ? 'Local Cloud · Live'
      : 'Connecting…';
  const [moreOpen, setMoreOpen] = useState(false);

  const visibleSections = ALL_SECTIONS.filter((s) => allowedSections.includes(s.id));
  const showMore = visibleSections.length > 5;
  const mobilePrimary = showMore ? visibleSections.slice(0, 4) : visibleSections;
  const mobileOverflow = showMore ? visibleSections.slice(4) : [];

  const handleNav = (id) => {
    onSelectSection(id);
    setMoreOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-ivory text-stone-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 xl:w-[272px] lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-sand-200 z-30 no-print">
        <div className="px-5 py-5 border-b border-sand-200/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-burgundy-700 to-burgundy-900 text-gold-200 flex items-center justify-center font-serif font-bold text-lg shadow-sm shrink-0 border border-gold-400/30">
              W
            </div>
            <div className="min-w-0">
              <div className="font-serif font-bold text-base text-stone-900 truncate">
                {config.coupleNames}
              </div>
              <div className="text-[11px] font-medium text-stone-500 truncate">
                Wedding Manager
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                sseConnected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${sseConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
              {statusLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenSearch}
            className="mt-3 w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-sand-50 border border-sand-200 text-xs text-stone-500 hover:border-gold-400 transition-colors"
          >
            <span className="inline-flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5" />
              Quick Search…
            </span>
            <kbd className="text-[10px] font-mono bg-white border border-sand-200 px-1.5 py-0.5 rounded">Ctrl K</kbd>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleSections.map((sec) => {
            const Icon = SECTION_ICONS[sec.id] || LayoutDashboard;
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => handleNav(sec.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-burgundy-700 text-white shadow-sm'
                    : 'text-stone-600 hover:bg-sand-100 hover:text-stone-900'
                }`}
              >
                <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-gold-200' : 'text-stone-400'}`} />
                <span className="truncate">{sec.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-sand-200/80 space-y-2 bg-sand-50/70">
          <div className="px-2.5 py-2 rounded-xl bg-white border border-sand-200">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-stone-900 truncate">{user?.Name}</span>
              <RoleBadge role={user?.Role} />
            </div>
            <div className="text-[11px] text-stone-500 mt-0.5">{user?.Phone}</div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => refreshData(false)}
              disabled={syncing}
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold bg-white border border-sand-200 text-stone-700 hover:bg-sand-100 transition-colors"
              title="Sync now"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Sync
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="p-2 rounded-xl bg-white border border-sand-200 text-stone-700 hover:bg-sand-100 transition-colors"
              title="Settings"
              aria-label="Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
            {auth ? (
              <button
                type="button"
                onClick={logout}
                className="p-2 rounded-xl bg-white border border-sand-200 text-red-600 hover:bg-red-50 transition-colors"
                title="Logout (return to Open Access)"
                aria-label="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="p-2 rounded-xl bg-white border border-sand-200 text-burgundy-700 hover:bg-burgundy-50 transition-colors"
                title="Optional Role Login (Phone + PIN)"
                aria-label="Role Login"
              >
                <LogIn className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64 xl:pl-[272px]">
        {/* Mobile Sticky Top Header */}
        <header className="lg:hidden sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-sand-200 px-4 py-2.5 pt-safe no-print">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-burgundy-700 to-burgundy-900 text-gold-200 flex items-center justify-center font-serif font-bold text-sm shrink-0 border border-gold-400/30">
                W
              </div>
              <div className="min-w-0">
                <div className="font-serif font-bold text-sm text-stone-900 truncate leading-tight">
                  {config.coupleNames}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${sseConnected ? 'bg-emerald-500' : 'bg-amber-500'}`}
                  />
                  <span className="text-[10px] font-medium text-stone-500 truncate">
                    {statusLabel} · {user?.Role?.replace('_', ' ')}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onOpenSearch}
                className="p-2 rounded-lg text-stone-600 hover:bg-sand-100"
                aria-label="Search"
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => refreshData(false)}
                disabled={syncing}
                className="p-2 rounded-lg text-stone-600 hover:bg-sand-100"
                aria-label="Sync"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin text-burgundy-700' : ''}`} />
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="p-2 rounded-lg text-stone-600 hover:bg-sand-100"
                aria-label="Settings"
              >
                <Settings className="w-4 h-4" />
              </button>
              {auth ? (
                <button
                  type="button"
                  onClick={logout}
                  className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                  aria-label="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="p-2 rounded-lg text-burgundy-700 hover:bg-burgundy-50"
                  aria-label="Role Login"
                >
                  <LogIn className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-sand-200 pb-safe no-print">
        <div className="flex items-stretch justify-around px-1 pt-1">
          {mobilePrimary.map((sec) => {
            const Icon = SECTION_ICONS[sec.id] || LayoutDashboard;
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => handleNav(sec.id)}
                className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl transition-colors ${
                  active ? 'text-burgundy-700' : 'text-stone-500'
                }`}
              >
                <div
                  className={`px-3 py-1 rounded-full transition-colors ${
                    active ? 'bg-burgundy-50' : ''
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" />
                </div>
                <span className={`text-[10px] leading-tight truncate max-w-[68px] ${active ? 'font-bold' : 'font-medium'}`}>
                  {sec.shortLabel}
                </span>
              </button>
            );
          })}

          {showMore && (
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl transition-colors ${
                mobileOverflow.some((s) => s.id === activeSection) ? 'text-burgundy-700' : 'text-stone-500'
              }`}
            >
              <div
                className={`px-3 py-1 rounded-full ${
                  mobileOverflow.some((s) => s.id === activeSection) ? 'bg-burgundy-50' : ''
                }`}
              >
                <Menu className="w-[18px] h-[18px]" />
              </div>
              <span className="text-[10px] font-medium leading-tight">More</span>
            </button>
          )}
        </div>
      </nav>

      {/* Mobile "More" Drawer Sheet */}
      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end no-print">
          <div className="fixed inset-0 bg-stone-900/45" onClick={() => setMoreOpen(false)} />
          <div className="relative z-10 w-full bg-white rounded-t-2xl border-t border-sand-200 p-4 pb-safe animate-slide-up">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-serif font-semibold text-stone-900">More Modules</h3>
                <p className="text-xs text-stone-500">{user?.Name} · {user?.Role?.replace('_', ' ')}</p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="p-1.5 rounded-lg text-stone-500 hover:bg-sand-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {mobileOverflow.map((sec) => {
                const Icon = SECTION_ICONS[sec.id] || LayoutDashboard;
                const active = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => handleNav(sec.id)}
                    className={`flex items-center gap-2.5 p-3 rounded-xl border text-left text-sm font-medium transition-colors ${
                      active
                        ? 'bg-burgundy-700 text-white border-burgundy-700'
                        : 'bg-sand-50 text-stone-800 border-sand-200 hover:bg-sand-100'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-gold-200' : 'text-burgundy-700'}`} />
                    <span className="truncate">{sec.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
