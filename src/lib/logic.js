import { INVITE_PRESETS, ROLE_META } from '../config/constants';

export function computeAdultCount(inviteType, manualCount) {
  const num = parseInt(manualCount, 10);
  if (!Number.isNaN(num) && num >= 1) return num;
  return INVITE_PRESETS[inviteType] || 1;
}

export function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function formatPhoneForWhatsApp(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return '91' + digits;
  return digits;
}

export function buildPersonalizedCardUrl(baseUrl, guestName) {
  const raw = String(baseUrl || '').trim();
  if (!raw) return '';
  if (!guestName) return raw;
  try {
    const u = new URL(raw);
    u.searchParams.set('to', String(guestName).trim());
    return u.toString();
  } catch {
    const sep = raw.includes('?') ? '&' : '?';
    return `${raw}${sep}to=${encodeURIComponent(String(guestName).trim())}`;
  }
}

export function buildWhatsAppLink(guest, config) {
  const waPhone = formatPhoneForWhatsApp(guest.Phone);
  const adultLabel = Number(guest.Final_Adult_Count || 1) === 1 ? '1 adult' : `${guest.Final_Adult_Count} adults`;
  const personalizedCard = buildPersonalizedCardUrl(config.cardUrl, guest.Name);
  const baraatLine =
    guest.Baraat_Going === 'YES'
      ? `• Baraat Pickup: ${formatShortDate(config.baraatDate)} from ${config.baraatVenue} (${guest.Baraat_Count} adults)${
          guest.Assigned_Vehicle ? ` — Vehicle: ${guest.Assigned_Vehicle}` : ''
        }\n`
      : '';
  const walimaLine =
    guest.Walima_RSVP === 'YES'
      ? `• Walima / Reception: ${formatShortDate(config.walimaDate)}\n  Venue: ${config.walimaVenue} (${guest.Walima_Count} adults)\n`
      : '';
  const cardLine = personalizedCard ? `\nDigital Wedding Card:\n${personalizedCard}\n` : '';
  const mapLine = config.walimaMapLink ? `\nVenue Google Maps: ${config.walimaMapLink}\n` : '';
  const contactLine = [config.emergencyPhone, config.secondaryPhone].filter(Boolean).join(' / ');

  const message =
    `Assalamu Alaikum ${guest.Name},\n\n` +
    `${config.hostsName ? `${config.hostsName} cordially invite` : 'You are cordially invited'} you to the celebration of *${config.coupleNames}*!\n` +
    (config.islamicDate ? `(${config.islamicDate})\n` : '') +
    `Invite reserved for: ${adultLabel}\n\n` +
    baraatLine +
    walimaLine +
    cardLine +
    mapLine +
    (contactLine ? `\nContact: ${contactLine}\n` : '\n') +
    `We look forward to welcoming you!\n— ${config.eventTitle}`;

  return `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`;
}

export function isYes(val) {
  return String(val || '').trim().toUpperCase() === 'YES';
}

export function getAllowedSections(user) {
  if (!user) return [];
  if (user.Role === 'Admin') return ROLE_META.Admin.defaultSections;
  const raw = String(user.Assigned_Sections || '').trim();
  if (!raw) return ROLE_META[user.Role]?.defaultSections || ['dashboard'];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function canUserEdit(user) {
  if (!user) return false;
  if (user.Role === 'Admin') return true;
  return isYes(user.Can_Edit);
}

export function recalcVehiclesAndAutoAssign(vehiclesInput, guestsInput, rebalanceAuto = false) {
  const vehicles = vehiclesInput.map((v) => ({
    ...v,
    Total_Adult_Seats: Math.max(1, parseInt(v.Total_Adult_Seats, 10) || 6),
    Filled_Seats: 0,
    Available_Seats: Math.max(1, parseInt(v.Total_Adult_Seats, 10) || 6),
  }));
  const guests = guestsInput.map((g) => ({ ...g }));

  const vehicleMap = {};
  const filledMap = {};
  vehicles.forEach((v) => {
    vehicleMap[v.Vehicle_ID] = v;
    filledMap[v.Vehicle_ID] = 0;
  });

  // Pass 1: preserve ALL MANUAL assignments and existing valid AUTO assignments
  guests.forEach((g) => {
    const going = isYes(g.Baraat_Going);
    const count = Math.max(0, parseInt(g.Baraat_Count, 10) || 0);
    const mode = String(g.Seat_Mode || 'AUTO').toUpperCase();

    if (!going) {
      g.Assigned_Vehicle = '';
      g.Seat_Number = '';
      return;
    }

    if (mode === 'MANUAL' && g.Assigned_Vehicle && vehicleMap[g.Assigned_Vehicle]) {
      const start = filledMap[g.Assigned_Vehicle] + 1;
      filledMap[g.Assigned_Vehicle] += count;
      g.Seat_Number = count > 1 ? `${start}-${filledMap[g.Assigned_Vehicle]}` : `${start}`;
    } else if (mode === 'AUTO') {
      if (rebalanceAuto) {
        g.Assigned_Vehicle = '';
        g.Seat_Number = '';
      } else if (
        g.Assigned_Vehicle &&
        vehicleMap[g.Assigned_Vehicle] &&
        vehicleMap[g.Assigned_Vehicle].Vehicle_Type === 'Innova'
      ) {
        const v = vehicleMap[g.Assigned_Vehicle];
        if (v.Total_Adult_Seats - filledMap[v.Vehicle_ID] >= count) {
          const start = filledMap[v.Vehicle_ID] + 1;
          filledMap[v.Vehicle_ID] += count;
          g.Seat_Number = count > 1 ? `${start}-${filledMap[v.Vehicle_ID]}` : `${start}`;
        } else {
          g.Assigned_Vehicle = '';
          g.Seat_Number = '';
        }
      } else {
        g.Assigned_Vehicle = '';
        g.Seat_Number = '';
      }
    }
  });

  // Pass 2: auto-assign remaining AUTO guests to Innovas ONLY (NEVER Dulha_Car!)
  const innovas = vehicles.filter(
    (v) => v.Vehicle_Type === 'Innova' && v.Vehicle_ID !== 'Dulha_Car'
  );

  let assigned = 0;
  let unassigned = 0;

  guests.forEach((g) => {
    const going = isYes(g.Baraat_Going);
    const mode = String(g.Seat_Mode || 'AUTO').toUpperCase();
    const count = Math.max(0, parseInt(g.Baraat_Count, 10) || 0);
    if (!going || mode === 'MANUAL' || g.Assigned_Vehicle) return;

    const chosen = innovas.find((inv) => inv.Total_Adult_Seats - filledMap[inv.Vehicle_ID] >= count);
    if (chosen) {
      const start = filledMap[chosen.Vehicle_ID] + 1;
      filledMap[chosen.Vehicle_ID] += count;
      g.Assigned_Vehicle = chosen.Vehicle_ID;
      g.Seat_Number = count > 1 ? `${start}-${filledMap[chosen.Vehicle_ID]}` : `${start}`;
      assigned++;
    } else {
      g.Assigned_Vehicle = '';
      g.Seat_Number = '';
      unassigned++;
    }
  });

  vehicles.forEach((v) => {
    v.Filled_Seats = filledMap[v.Vehicle_ID] || 0;
    v.Available_Seats = Math.max(0, v.Total_Adult_Seats - v.Filled_Seats);
  });

  return { vehicles, guests, stats: { assigned, unassigned } };
}

export function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: iso.includes('T') ? 'numeric' : undefined,
    minute: iso.includes('T') ? '2-digit' : undefined,
  });
}

export function generateId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 6).toUpperCase()}${Date.now()
    .toString(36)
    .slice(-3)
    .toUpperCase()}`;
}

export function exportToCsv(filename, headers, rows) {
  const escape = (val) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.map(escape).join(','),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function getDriveThumbnailUrl(driveUrl) {
  if (!driveUrl) return '';
  if (driveUrl.startsWith('data:')) return driveUrl;
  const match = driveUrl.match(/\/d\/([a-zA-Z0-9_-]+)/) || driveUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w1000`;
  }
  return driveUrl;
}
