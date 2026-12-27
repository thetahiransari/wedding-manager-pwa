import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Camera,
  Car,
  CheckSquare,
  Mail,
  Plus,
  Printer,
  Users,
  Utensils,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency, formatShortDate, isYes } from '../lib/logic';
import { OccupancyBar } from '../components/ui/Badges';
import PrintHeader from '../components/ui/PrintHeader';

function useCountdown(targetIso) {
  const calc = () => {
    const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
    return {
      days: Math.floor(diff / (1000 * 60 * 60 * 24)),
      hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
      mins: Math.floor((diff / (1000 * 60)) % 60),
      secs: Math.floor((diff / 1000) % 60),
    };
  };
  const [time, setTime] = useState(calc);
  useEffect(() => {
    const id = setInterval(() => setTime(calc()), 1000);
    return () => clearInterval(id);
  }, [targetIso]);
  return time;
}

export default function DashboardPage({ onNavigate, onOpenQuickAdd }) {
  const { user, data, config, allowedSections, canEdit } = useApp();
  const countdown = useCountdown(config.baraatDate);
  const role = user?.Role;

  const stats = useMemo(() => {
    const guests = data.Guests_Master || [];
    const vehicles = data.Baraat_Vehicles || [];
    const tasks = data.Tasks_Dispatch || [];
    const vendors = data.Vendors_Budget || [];

    const totalInvitedAdults = guests.reduce((s, g) => s + (Number(g.Final_Adult_Count) || 0), 0);
    const baraatAdults = guests
      .filter((g) => isYes(g.Baraat_Going))
      .reduce((s, g) => s + (Number(g.Baraat_Count) || 0), 0);
    const walimaAdults = guests
      .filter((g) => isYes(g.Walima_RSVP))
      .reduce((s, g) => s + (Number(g.Walima_Count) || 0), 0);
    const confirmedWalimaAdults = guests
      .filter((g) => isYes(g.Walima_RSVP) && g.Card_Status !== 'Pending')
      .reduce((s, g) => s + (Number(g.Walima_Count) || 0), 0);
    const confirmedBaraatAdults = guests
      .filter((g) => isYes(g.Baraat_Going) && g.Card_Status !== 'Pending')
      .reduce((s, g) => s + (Number(g.Baraat_Count) || 0), 0);

    const cardsByStatus = { Pending: 0, Sent: 0, Delivered: 0, Viewed: 0 };
    const cardsByChannel = { WhatsApp: 0, 'Online Link': 0, 'Printed Card': 0 };
    guests.forEach((g) => {
      if (cardsByStatus[g.Card_Status] !== undefined) cardsByStatus[g.Card_Status]++;
      if (cardsByChannel[g.Card_Channel] !== undefined) cardsByChannel[g.Card_Channel]++;
    });
    const sentTotal = guests.length - cardsByStatus.Pending;

    const innovas = vehicles.filter((v) => v.Vehicle_Type === 'Innova' && v.Vehicle_ID !== 'Dulha_Car');
    const innovaTotalSeats = innovas.reduce((s, v) => s + (Number(v.Total_Adult_Seats) || 0), 0);
    const innovaFilledSeats = innovas.reduce((s, v) => s + (Number(v.Filled_Seats) || 0), 0);
    const dulhaCar = vehicles.find((v) => v.Vehicle_ID === 'Dulha_Car');

    const pendingTasks = tasks.filter((t) => t.Dispatch_Status !== 'Done' && t.Dispatch_Status !== 'Delivered').length;
    const totalVendorBudget = vendors.reduce((s, v) => s + (Number(v.Total_Amount) || 0), 0);
    const totalVendorBalance = vendors.reduce((s, v) => s + (Number(v.Balance_Due) || 0), 0);

    const byCategory = {};
    guests.forEach((g) => {
      const cat = g.Category || 'Other';
      if (!byCategory[cat]) byCategory[cat] = { walima: 0, baraat: 0 };
      if (isYes(g.Walima_RSVP)) byCategory[cat].walima += Number(g.Walima_Count) || 0;
      if (isYes(g.Baraat_Going)) byCategory[cat].baraat += Number(g.Baraat_Count) || 0;
    });

    return {
      guestCount: guests.length,
      totalInvitedAdults,
      baraatAdults,
      walimaAdults,
      confirmedWalimaAdults,
      confirmedBaraatAdults,
      cardsByStatus,
      cardsByChannel,
      sentTotal,
      innovaCount: innovas.length,
      innovaTotalSeats,
      innovaFilledSeats,
      dulhaCar,
      pendingTasks,
      totalTasks: tasks.length,
      totalVendorBudget,
      totalVendorBalance,
      byCategory,
    };
  }, [data]);

  const showVehicles = role === 'Admin' || role === 'Baraat_Coordinator';
  const showCards = role === 'Admin' || role === 'Card_Distributor' || role === 'View_Only';
  const showTasks = role === 'Admin' || role === 'Baraat_Coordinator';
  const showVendors = role === 'Admin';
  const isCatering = role === 'Catering_Lead';

  return (
    <div className="space-y-5">
      <PrintHeader
        title={isCatering ? 'Catering Adult Headcount Summary' : 'Wedding Operations Overview'}
        subtitle={`Baraat: ${formatShortDate(config.baraatDate)} | Reception/Walima: ${formatShortDate(config.walimaDate)}`}
      />

      {/* Hero Countdown Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-burgundy-800 via-burgundy-700 to-burgundy-900 text-white p-5 sm:p-7 shadow-card no-print">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-gold-400/15 blur-2xl pointer-events-none" />
        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-gold-200 font-semibold">
              {config.eventTitle}
            </p>
            <h1 className="font-serif text-2xl sm:text-4xl font-bold mt-1 leading-tight">
              {config.coupleNames}
            </h1>
            <p className="text-xs sm:text-sm text-burgundy-100 mt-1.5">
              Baraat: {formatShortDate(config.baraatDate)} · {config.baraatVenue}
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2 sm:gap-2.5 shrink-0">
            {[
              { label: 'Days', val: countdown.days },
              { label: 'Hrs', val: countdown.hours },
              { label: 'Min', val: countdown.mins },
              { label: 'Sec', val: countdown.secs },
            ].map((item) => (
              <div
                key={item.label}
                className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl px-3 py-2.5 text-center min-w-[58px]"
              >
                <div className="font-serif text-xl sm:text-2xl font-bold tabular-nums leading-none">
                  {String(item.val).padStart(2, '0')}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-gold-200 mt-1">
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="relative flex flex-wrap gap-2 mt-5 pt-4 border-t border-white/15">
          {allowedSections.includes('guests') && canEdit && (
            <button
              type="button"
              onClick={onOpenQuickAdd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-gold-400 text-burgundy-900 hover:bg-gold-200 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Guest (Unified Form)
            </button>
          )}
          {allowedSections.includes('cards') && (
            <button
              type="button"
              onClick={() => onNavigate('cards')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              Card Tracker
            </button>
          )}
          {allowedSections.includes('vehicles') && (
            <button
              type="button"
              onClick={() => onNavigate('vehicles')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 transition-colors"
            >
              <Car className="w-3.5 h-3.5" />
              Baraat Innovas
            </button>
          )}
          {allowedSections.includes('photos') && (
            <button
              type="button"
              onClick={() => onNavigate('photos')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 transition-colors"
            >
              <Camera className="w-3.5 h-3.5" />
              Upload Photos
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Summary
          </button>
        </div>
      </div>

      {/* Adult Headcount KPI Row (STRICT: Adults Only) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-sand-200 p-4 shadow-soft print-break-inside-avoid">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500">Baraat Adults</span>
            <Car className="w-4 h-4 text-burgundy-700" />
          </div>
          <div className="font-serif text-3xl font-bold text-stone-900 mt-1.5 tabular-nums">
            {stats.baraatAdults}
          </div>
          <p className="text-[11px] text-stone-500 mt-1">
            Card Confirmed: <strong className="text-emerald-700">{stats.confirmedBaraatAdults}</strong> adults
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-sand-200 p-4 shadow-soft print-break-inside-avoid">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500">Reception / Walima</span>
            <Utensils className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="font-serif text-3xl font-bold text-stone-900 mt-1.5 tabular-nums">
            {stats.walimaAdults}
          </div>
          <p className="text-[11px] text-stone-500 mt-1">
            Card Confirmed: <strong className="text-emerald-700">{stats.confirmedWalimaAdults}</strong> adults
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-sand-200 p-4 shadow-soft print-break-inside-avoid">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500">Total Invited Adults</span>
            <Users className="w-4 h-4 text-gold-600" />
          </div>
          <div className="font-serif text-3xl font-bold text-stone-900 mt-1.5 tabular-nums">
            {stats.totalInvitedAdults}
          </div>
          <p className="text-[11px] text-stone-500 mt-1">
            {stats.guestCount} guest groups (No child counts)
          </p>
        </div>

        {showVendors ? (
          <div
            onClick={() => onNavigate('vendors')}
            className="bg-white rounded-2xl border border-sand-200 p-4 shadow-soft cursor-pointer hover:border-burgundy-300 transition-colors print-break-inside-avoid"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-500">Pending Vendor Due</span>
              <Wallet className="w-4 h-4 text-amber-600" />
            </div>
            <div className="font-serif text-2xl sm:text-3xl font-bold text-amber-700 mt-1.5 tabular-nums">
              {formatCurrency(stats.totalVendorBalance)}
            </div>
            <p className="text-[11px] text-stone-500 mt-1">
              of {formatCurrency(stats.totalVendorBudget)} total
            </p>
          </div>
        ) : showTasks ? (
          <div
            onClick={() => onNavigate('tasks')}
            className="bg-white rounded-2xl border border-sand-200 p-4 shadow-soft cursor-pointer hover:border-burgundy-300 transition-colors print-break-inside-avoid"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-500">Pending Tasks</span>
              <CheckSquare className="w-4 h-4 text-sky-700" />
            </div>
            <div className="font-serif text-3xl font-bold text-stone-900 mt-1.5 tabular-nums">
              {stats.pendingTasks}
            </div>
            <p className="text-[11px] text-stone-500 mt-1">of {stats.totalTasks} tasks &amp; dispatches</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-sand-200 p-4 shadow-soft print-break-inside-avoid">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-500">Confirmed Ratio</span>
              <CalendarClock className="w-4 h-4 text-sky-700" />
            </div>
            <div className="font-serif text-3xl font-bold text-stone-900 mt-1.5 tabular-nums">
              {stats.walimaAdults > 0
                ? `${Math.round((stats.confirmedWalimaAdults / stats.walimaAdults) * 100)}%`
                : '0%'}
            </div>
            <p className="text-[11px] text-stone-500 mt-1">Adults confirmed via card</p>
          </div>
        )}
      </div>

      {/* Catering Lead Dedicated Breakdown (ZERO phone numbers or budget) */}
      {isCatering && (
        <div className="bg-white rounded-2xl border border-sand-200 p-5 shadow-soft print-break-inside-avoid">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-serif text-lg font-bold text-stone-900">
                Adult Headcount Breakdown (Catering View)
              </h2>
              <p className="text-xs text-stone-500">
                Strict adults-only counts. Phone numbers and vendor budgets are restricted for this role.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-sand-200 text-left text-xs uppercase tracking-wider text-stone-500">
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 px-4 text-right">Baraat Adults</th>
                  <th className="py-2.5 pl-4 text-right">Reception / Walima Adults</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {Object.entries(stats.byCategory).map(([cat, vals]) => (
                  <tr key={cat}>
                    <td className="py-2.5 pr-4 font-semibold text-stone-800">{cat}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums">{vals.baraat}</td>
                    <td className="py-2.5 pl-4 text-right tabular-nums font-semibold text-emerald-800">
                      {vals.walima}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-sand-300 font-bold text-stone-900">
                  <td className="py-3 pr-4">Total Expected Adults</td>
                  <td className="py-3 px-4 text-right tabular-nums">{stats.baraatAdults}</td>
                  <td className="py-3 pl-4 text-right tabular-nums text-emerald-800">{stats.walimaAdults}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Middle Analytical Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {showCards && (
          <div className="bg-white rounded-2xl border border-sand-200 p-5 shadow-soft space-y-4 print-break-inside-avoid">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-serif text-lg font-bold text-stone-900">Card Dispatch Progress</h2>
                <p className="text-xs text-stone-500">
                  {stats.sentTotal} of {stats.guestCount} cards dispatched
                </p>
              </div>
              {allowedSections.includes('cards') && (
                <button
                  type="button"
                  onClick={() => onNavigate('cards')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy-700 hover:underline no-print"
                >
                  Open <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="w-full h-3 bg-sand-100 rounded-full overflow-hidden flex border border-sand-200/70">
              {stats.guestCount > 0 && (
                <>
                  <div
                    className="bg-burgundy-700 h-full"
                    style={{ width: `${(stats.cardsByStatus.Viewed / stats.guestCount) * 100}%` }}
                    title={`Viewed: ${stats.cardsByStatus.Viewed}`}
                  />
                  <div
                    className="bg-emerald-500 h-full"
                    style={{ width: `${(stats.cardsByStatus.Delivered / stats.guestCount) * 100}%` }}
                    title={`Delivered: ${stats.cardsByStatus.Delivered}`}
                  />
                  <div
                    className="bg-sky-500 h-full"
                    style={{ width: `${(stats.cardsByStatus.Sent / stats.guestCount) * 100}%` }}
                    title={`Sent: ${stats.cardsByStatus.Sent}`}
                  />
                </>
              )}
            </div>

            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { label: 'Pending', count: stats.cardsByStatus.Pending, dot: 'bg-amber-400' },
                { label: 'Sent', count: stats.cardsByStatus.Sent, dot: 'bg-sky-500' },
                { label: 'Delivered', count: stats.cardsByStatus.Delivered, dot: 'bg-emerald-500' },
                { label: 'Viewed', count: stats.cardsByStatus.Viewed, dot: 'bg-burgundy-700' },
              ].map((st) => (
                <div key={st.label} className="p-2 rounded-xl bg-sand-50 border border-sand-200/80">
                  <div className="flex items-center justify-center gap-1 text-[10px] font-semibold text-stone-500">
                    <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                    {st.label}
                  </div>
                  <div className="font-bold text-lg text-stone-900 mt-0.5 tabular-nums">{st.count}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-sand-100 text-xs text-stone-600">
              <span>WhatsApp: <strong>{stats.cardsByChannel.WhatsApp}</strong></span>
              <span>Online Link: <strong>{stats.cardsByChannel['Online Link']}</strong></span>
              <span>Printed: <strong>{stats.cardsByChannel['Printed Card']}</strong></span>
            </div>
          </div>
        )}

        {showVehicles && (
          <div className="bg-white rounded-2xl border border-sand-200 p-5 shadow-soft space-y-4 print-break-inside-avoid">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-serif text-lg font-bold text-stone-900">Baraat Fleet &amp; Innova Fill</h2>
                <p className="text-xs text-stone-500">
                  {stats.innovaCount} Innovas ({stats.innovaFilledSeats}/{stats.innovaTotalSeats} adult seats filled)
                </p>
              </div>
              {allowedSections.includes('vehicles') && (
                <button
                  type="button"
                  onClick={() => onNavigate('vehicles')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy-700 hover:underline no-print"
                >
                  Manage <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-stone-700">Innovas Combined Occupancy</span>
                <span className="text-burgundy-700 tabular-nums">
                  {stats.innovaFilledSeats} / {stats.innovaTotalSeats} Adults
                </span>
              </div>
              <OccupancyBar filled={stats.innovaFilledSeats} total={stats.innovaTotalSeats} />
            </div>

            {stats.dulhaCar && (
              <div className="p-3 rounded-xl bg-gold-50 border border-gold-200 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-gold-700">Dulha Car (Dedicated — No Auto Assign)</div>
                  <div className="text-sm font-semibold text-stone-900 mt-0.5">
                    {stats.dulhaCar.Vehicle_Name}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-gold-700 tabular-nums">
                    {stats.dulhaCar.Filled_Seats}/{stats.dulhaCar.Total_Adult_Seats}
                  </div>
                  <div className="text-[10px] text-stone-500">Manual Only</div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-sand-100 text-xs text-stone-600">
              <span>Available Innova Seats: <strong className="text-emerald-700">{Math.max(0, stats.innovaTotalSeats - stats.innovaFilledSeats)}</strong></span>
              <span>Pending Tasks/Dispatches: <strong className="text-amber-700">{stats.pendingTasks}</strong></span>
            </div>
          </div>
        )}
      </div>

      {/* Upcoming Schedule Preview */}
      {(data.Run_Sheet || []).length > 0 && allowedSections.includes('runsheet') && (
        <div className="bg-white rounded-2xl border border-sand-200 p-5 shadow-soft print-break-inside-avoid">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-serif text-lg font-bold text-stone-900">Key Event Schedule</h2>
            <button
              type="button"
              onClick={() => onNavigate('runsheet')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy-700 hover:underline no-print"
            >
              Full Run-Sheet <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {data.Run_Sheet.slice(0, 6).map((item) => (
              <div key={item.Item_ID} className="p-3 rounded-xl bg-sand-50 border border-sand-200/80">
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                  <span className="text-burgundy-700">{item.Time}</span>
                  <span className="text-stone-500">{item.Phase}</span>
                </div>
                <div className="text-sm font-semibold text-stone-900 mt-1 leading-snug">{item.Title}</div>
                <div className="text-[11px] text-stone-500 mt-0.5">Incharge: {item.Incharge}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
