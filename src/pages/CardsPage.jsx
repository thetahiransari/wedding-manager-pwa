import React, { useMemo, useState } from 'react';
import {
  Copy,
  ExternalLink,
  Mail,
  MessageCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CARD_CHANNELS, CARD_STATUSES } from '../config/constants';
import { buildPersonalizedCardUrl, buildWhatsAppLink, formatShortDate } from '../lib/logic';
import { EmptyState, StatusBadge } from '../components/ui/Badges';

export default function CardsPage() {
  const { user, data, config, canEdit, updateRow, bulkUpdateCardStatus, notify } = useApp();
  const [statusFilter, setStatusFilter] = useState('All');
  const [channelFilter, setChannelFilter] = useState('All');
  const [search, setSearch] = useState('');

  const isViewOnly = user?.Role === 'View_Only';
  const guests = data.Guests_Master || [];

  const counts = useMemo(() => {
    const map = { All: guests.length, Pending: 0, Sent: 0, Delivered: 0, Viewed: 0 };
    guests.forEach((g) => {
      if (map[g.Card_Status] !== undefined) map[g.Card_Status]++;
    });
    return map;
  }, [guests]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((g) => {
      if (statusFilter !== 'All' && g.Card_Status !== statusFilter) return false;
      if (channelFilter !== 'All' && g.Card_Channel !== channelFilter) return false;
      if (q && !`${g.Name || ''} ${g.Phone || ''} ${g.Sent_By || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [guests, statusFilter, channelFilter, search]);

  const handleStatusChange = async (guest, newStatus) => {
    await updateRow(
      'Guests_Master',
      guest.Guest_ID,
      {
        Card_Status: newStatus,
        Sent_Date: newStatus !== 'Pending' ? new Date().toISOString().slice(0, 10) : '',
        Sent_By: guest.Sent_By || user?.Name || '',
      },
      `${guest.Name} marked ${newStatus}.`
    );
  };

  const handleCopyAllPending = () => {
    const pending = guests.filter((g) => g.Card_Status === 'Pending' && g.Name);
    if (!pending.length) {
      notify('No pending cards left!', 'info');
      return;
    }
    const text = pending
      .map((g) => `${g.Name} (${g.Phone || '-'}): ${buildPersonalizedCardUrl(config.cardUrl, g.Name)}`)
      .join('\n');
    navigator.clipboard?.writeText(text);
    notify(`Copied ${pending.length} pending personalized link(s)!`);
  };

  const handleBulkMarkSent = async () => {
    const ids = filtered.filter((g) => g.Card_Status === 'Pending').map((g) => g.Guest_ID);
    if (!ids.length) {
      notify('No pending cards in current filter.', 'info');
      return;
    }
    await bulkUpdateCardStatus(ids, 'Sent');
  };
  const handleCopyLink = () => {
    if (!config.cardUrl) return;
    navigator.clipboard?.writeText(config.cardUrl);
    notify('Digital card link copied!');
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-serif text-2xl font-bold text-stone-900">Wedding Cards &amp; Dispatch</h1>
        <p className="text-xs sm:text-sm text-stone-500">
          Digital card preview, status tracking &amp; one-click WhatsApp dispatch
        </p>
      </div>

      {/* Digital Wedding Card Preview Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-burgundy-900 via-burgundy-800 to-burgundy-700 text-white p-5 sm:p-6 shadow-card flex flex-col sm:flex-row gap-5 items-center">
        {config.cardImageUrl ? (
          <img
            src={config.cardImageUrl}
            alt="Digital Wedding Card Preview"
            className="w-32 sm:w-36 aspect-[3/4] object-cover rounded-2xl border-2 border-gold-400/50 shadow-lg shrink-0"
          />
        ) : (
          <div className="w-32 sm:w-36 aspect-[3/4] rounded-2xl border-2 border-gold-400/50 bg-burgundy-900/70 flex flex-col items-center justify-center p-3 text-center shrink-0">
            <Sparkles className="w-6 h-6 text-gold-200 mb-2" />
            <div className="font-serif text-sm font-bold text-gold-100 leading-tight">
              {config.coupleNames}
            </div>
            <div className="text-[10px] text-burgundy-200 mt-1">Digital Invite</div>
          </div>
        )}

        <div className="flex-1 text-center sm:text-left space-y-2">
          <div className="text-[11px] uppercase tracking-widest text-gold-200 font-semibold">
            Official Digital Wedding Card
          </div>
          <h2 className="font-serif text-2xl font-bold">{config.coupleNames}</h2>
          <p className="text-xs text-burgundy-100">
            Baraat: {formatShortDate(config.baraatDate)} · {config.baraatVenue}
            <br />
            Walima / Reception: {formatShortDate(config.walimaDate)} · {config.walimaVenue}
          </p>
          <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-2">
            {config.cardUrl && (
              <>
                <a
                  href={config.cardUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gold-400 text-burgundy-900 hover:bg-gold-200"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Card Link
                </a>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy URL
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Summary Counts */}
      <div className="grid grid-cols-5 gap-2">
        {['All', ...CARD_STATUSES].map((st) => {
          const active = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-2xl border p-2.5 text-center transition-all ${
                active
                  ? 'bg-burgundy-700 text-white border-burgundy-700 shadow-sm'
                  : 'bg-white text-stone-700 border-sand-200 hover:border-burgundy-300'
              }`}
            >
              <div className={`text-[10px] font-semibold truncate ${active ? 'text-gold-200' : 'text-stone-500'}`}>
                {st}
              </div>
              <div className="font-serif text-lg sm:text-xl font-bold tabular-nums mt-0.5">{counts[st]}</div>
            </button>
          );
        })}
      </div>

      {isViewOnly ? (
        <div className="bg-white rounded-2xl border border-sand-200 p-6 text-center text-sm text-stone-600">
          You have <strong>View Only</strong> access. Digital card preview and summary counts are visible above; individual guest phone numbers are hidden.
        </div>
      ) : (
        <>
          {/* Channel & Search Filters */}
          <div className="bg-white rounded-2xl border border-sand-200 p-3 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search guest name, phone, sent by…"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-sand-200 text-sm focus:outline-none focus:ring-2 focus:ring-burgundy-200"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {['All', ...CARD_CHANNELS.map((c) => c.value)].map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannelFilter(ch)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors ${
                    channelFilter === ch
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-sand-50 text-stone-700 border-sand-200 hover:bg-sand-100'
                  }`}
                >
                  {ch}
                </button>
              ))}
              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={handleCopyAllPending}
                    className="px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border border-gold-200 bg-gold-50 text-gold-700 hover:bg-gold-100"
                  >
                    Copy Pending Links
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkMarkSent}
                    className="px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                  >
                    Mark Pending Sent
                  </button>
                </>
              )}
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Mail}
              title="No cards match your filter"
              description="Switch the status or channel filter to view other guests."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filtered.map((g) => (
                <div
                  key={g.Guest_ID}
                  className="bg-white rounded-2xl border border-sand-200 p-4 shadow-soft space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-stone-900 truncate">{g.Name}</h3>
                      <div className="text-xs text-stone-500 mt-0.5">
                        {g.Phone} · {g.Final_Adult_Count} Adults · {g.Card_Channel}
                      </div>
                      <div className="text-[11px] text-stone-400 mt-0.5">
                        Sent by: {g.Sent_By || '—'} {g.Sent_Date ? `· ${g.Sent_Date}` : ''}
                      </div>
                    </div>
                    <StatusBadge value={g.Card_Status} />
                  </div>

                  {/* Quick Status Selector */}
                  {canEdit && (
                    <div className="flex flex-wrap gap-1.5">
                      {CARD_STATUSES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleStatusChange(g, st)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                            g.Card_Status === st
                              ? 'bg-burgundy-700 text-white border-burgundy-700'
                              : 'bg-sand-50 text-stone-600 border-sand-200 hover:bg-sand-100'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* One-click WhatsApp Button + Personalized Card Link Copy */}
                  {g.Phone && (
                    <div className="pt-2 border-t border-sand-100 flex items-center gap-2">
                      <a
                        href={buildWhatsAppLink(g, config)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          if (canEdit && g.Card_Status === 'Pending') {
                            handleStatusChange(g, 'Sent');
                          }
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Send Personalized Card on WA
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          const pUrl = buildPersonalizedCardUrl(config.cardUrl, g.Name);
                          navigator.clipboard?.writeText(pUrl);
                          notify(`Copied personalized link for ${g.Name}!`);
                        }}
                        className="p-2.5 rounded-xl border border-sand-200 bg-sand-50 text-stone-700 hover:bg-sand-100"
                        title="Copy personalized ?to=Guest link"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
