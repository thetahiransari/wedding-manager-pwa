export const INVITE_PRESETS = {
  Single: 1,
  Couple: 2,
  With_Family: 6,
};

export const ROLE_DEFAULT_SECTIONS = {
  Admin: 'dashboard,guests,vehicles,cards,photos,tasks,vendors,runsheet,roles',
  Card_Distributor: 'dashboard,cards,guests,photos',
  Baraat_Coordinator: 'dashboard,vehicles,guests,runsheet,photos',
  Catering_Lead: 'dashboard',
  View_Only: 'dashboard,runsheet,cards',
};

export const DEFAULT_CONFIG = {
  eventTitle: 'Walima & Wedding Celebration',
  coupleNames: 'Wedding Manager',
  groomFullName: '',
  brideFullName: '',
  hostsName: '',
  islamicDate: '',
  baraatDate: '2027-01-10T17:00',
  walimaDate: '2027-01-10T19:00',
  dinnerTime: '8:00 PM Onwards',
  baraatVenue: 'Main Pickup Point (Configure in Settings)',
  walimaVenue: 'Wedding Venue (Configure in Settings)',
  baraatMapLink: 'https://maps.google.com',
  walimaMapLink: 'https://maps.google.com',
  cardUrl: '',
  cardImageUrl: '',
  emergencyPhone: '',
  secondaryPhone: '',
  allowGuestPhotoUpload: true,
  whatsappTemplate:
    'Assalamu Alaikum {name},\n\n{hosts}You are cordially invited to celebrate *{couple}*!\n{islamicDate}Invite reserved for: {adults}\n\n{baraat}{walima}{cardUrl}{mapLink}{contacts}\nWe look forward to welcoming you!\n— {eventTitle}',
};

export const OPEN_ACCESS_USER = {
  User_ID: 'OPEN',
  Name: 'Open Access',
  Phone: '',
  Role: 'Admin',
  Can_Edit: 'YES',
  Assigned_Sections: ROLE_DEFAULT_SECTIONS.Admin,
};

export const DEFAULT_VEHICLES = [
  ['Dulha_Car', 'Dulha Royal Car', 'Dulha_Car', 4, 'Coordinator 1', 'Main Pickup Point', '05:00 PM'],
  ['Innova_01', 'Innova Crysta 01', 'Innova', 7, 'Coordinator 1', 'Main Pickup Point', '05:15 PM'],
  ['Innova_02', 'Innova Crysta 02', 'Innova', 7, 'Coordinator 2', 'Main Pickup Point', '05:15 PM'],
  ['Innova_03', 'Innova Crysta 03', 'Innova', 7, 'Coordinator 2', 'Main Pickup Point', '05:20 PM'],
  ['Innova_04', 'Innova Crysta 04', 'Innova', 7, 'Coordinator 3', 'Main Pickup Point', '05:20 PM'],
  ['Innova_05', 'Innova Crysta 05', 'Innova', 6, 'Coordinator 3', 'Main Pickup Point', '05:25 PM'],
  ['Innova_06', 'Innova Crysta 06', 'Innova', 6, 'Coordinator 4', 'Main Pickup Point', '05:25 PM'],
  ['Innova_07', 'Innova Crysta 07', 'Innova', 6, 'Coordinator 4', 'Main Pickup Point', '05:30 PM'],
  ['Innova_08', 'Innova Crysta 08', 'Innova', 6, 'Coordinator 5', 'Main Pickup Point', '05:30 PM'],
  ['Innova_09', 'Innova Crysta 09', 'Innova', 6, 'Coordinator 5', 'Main Pickup Point', '05:35 PM'],
].map(([id, name, type, seats, incharge, pickup, dep]) => ({
  Vehicle_ID: id,
  Vehicle_Name: name,
  Vehicle_Type: type,
  Total_Adult_Seats: seats,
  Filled_Seats: 0,
  Available_Seats: seats,
  Driver_Name: '',
  Driver_Phone: '',
  Incharge_Person: incharge,
  Pickup_Point: pickup,
  Departure_Time: dep,
}));

export const DEFAULT_RUNSHEET = [
  {
    Item_ID: 'RUN-001',
    Phase: 'Baraat',
    Time: '04:30 PM',
    Title: 'Baraati Assembly & Innova Boarding',
    Incharge: 'Baraat Coordinator',
    Venue_Map_Link: 'https://maps.google.com',
    Contact: '',
  },
  {
    Item_ID: 'RUN-002',
    Phase: 'Baraat',
    Time: '05:15 PM',
    Title: 'Dulha Car & Innova Convoy Departure',
    Incharge: 'Wedding Admin',
    Venue_Map_Link: 'https://maps.google.com',
    Contact: '',
  },
  {
    Item_ID: 'RUN-003',
    Phase: 'Reception',
    Time: '07:00 PM',
    Title: 'Reception & Warm Welcome',
    Incharge: 'Reception Host',
    Venue_Map_Link: 'https://maps.google.com',
    Contact: '',
  },
  {
    Item_ID: 'RUN-004',
    Phase: 'Reception',
    Time: '08:00 PM',
    Title: 'Dinner Service Opens',
    Incharge: 'Catering Lead',
    Venue_Map_Link: 'https://maps.google.com',
    Contact: '',
  },
];

export function generateId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 6).toUpperCase()}${Date.now()
    .toString(36)
    .slice(-3)
    .toUpperCase()}`;
}

export function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function isYes(val) {
  const s = String(val || '').trim().toUpperCase();
  return s === 'YES' || s === 'TRUE' || s === '1';
}

export function normalizeYesNo(val, fallback = 'NO') {
  return isYes(val ?? fallback) ? 'YES' : 'NO';
}

export function computeAdultCount(inviteType, manualCount) {
  const num = parseInt(manualCount, 10);
  if (!Number.isNaN(num) && num >= 1) return num;
  return INVITE_PRESETS[inviteType] || 1;
}

/** Strict Adults-Only Guest Normalizer (NO child fields anywhere) */
export function prepareGuest(row, existing = null) {
  const out = { ...(existing || {}), ...(row || {}) };
  if (!out.Guest_ID) out.Guest_ID = generateId('GST');
  out.Name = String(out.Name || '').trim();
  out.Phone = normalizePhone(out.Phone);
  out.Category = out.Category || 'Family';
  out.Invite_Type = INVITE_PRESETS[out.Invite_Type] ? out.Invite_Type : 'Single';

  const manual = parseInt(out.Manual_Count, 10);
  out.Manual_Count = !Number.isNaN(manual) && manual >= 1 ? manual : '';
  out.Final_Adult_Count = computeAdultCount(out.Invite_Type, out.Manual_Count);

  out.Card_Status = ['Pending', 'Sent', 'Delivered', 'Viewed'].includes(out.Card_Status)
    ? out.Card_Status
    : 'Pending';
  out.Card_Channel = out.Card_Channel || 'WhatsApp';
  out.Sent_By = String(out.Sent_By || '').trim();
  out.Sent_Date = out.Sent_Date || '';
  if (out.Card_Status !== 'Pending' && !out.Sent_Date) {
    out.Sent_Date = new Date().toISOString().slice(0, 10);
  }

  out.Walima_RSVP = normalizeYesNo(out.Walima_RSVP, 'YES');
  const wc = parseInt(out.Walima_Count, 10);
  out.Walima_Count = out.Walima_RSVP === 'YES' ? (!Number.isNaN(wc) && wc >= 1 ? wc : out.Final_Adult_Count) : 0;

  out.Baraat_Going = normalizeYesNo(out.Baraat_Going, 'NO');
  const bc = parseInt(out.Baraat_Count, 10);
  out.Baraat_Count = out.Baraat_Going === 'YES' ? (!Number.isNaN(bc) && bc >= 1 ? bc : out.Final_Adult_Count) : 0;

  out.Seat_Mode = String(out.Seat_Mode || existing?.Seat_Mode || 'AUTO').toUpperCase() === 'MANUAL'
    ? 'MANUAL'
    : 'AUTO';
  out.Notes = String(out.Notes || '').trim();

  if (out.Baraat_Going !== 'YES') {
    out.Assigned_Vehicle = '';
    out.Seat_Number = '';
  }
  out.Updated_At = new Date().toISOString();
  return out;
}

export function prepareVehicle(row, existing = null) {
  const out = { ...(existing || {}), ...(row || {}) };
  if (!out.Vehicle_ID) out.Vehicle_ID = generateId('VEH');
  out.Vehicle_Type = out.Vehicle_Type === 'Dulha_Car' || out.Vehicle_ID === 'Dulha_Car' ? 'Dulha_Car' : 'Innova';
  out.Total_Adult_Seats = Math.max(1, parseInt(out.Total_Adult_Seats, 10) || 6);
  out.Driver_Name = String(out.Driver_Name || '').trim();
  out.Driver_Phone = normalizePhone(out.Driver_Phone);
  out.Incharge_Person = String(out.Incharge_Person || '').trim();
  out.Pickup_Point = String(out.Pickup_Point || '').trim();
  out.Departure_Time = String(out.Departure_Time || '').trim();
  if (!existing) {
    out.Filled_Seats = 0;
    out.Available_Seats = out.Total_Adult_Seats;
  }
  return out;
}

export function prepareTask(row, existing = null) {
  const out = { ...(existing || {}), ...(row || {}) };
  if (!out.Task_ID) out.Task_ID = generateId('TSK');
  out.Title = String(out.Title || '').trim();
  out.Type = ['Task', 'Dispatch', 'Logistics'].includes(out.Type) ? out.Type : 'Task';
  out.Phase = ['Pre-Wedding', 'Baraat', 'Reception'].includes(out.Phase) ? out.Phase : 'Pre-Wedding';
  out.Dispatch_Status = ['Pending', 'Packed', 'Dispatched', 'Delivered', 'Done'].includes(out.Dispatch_Status)
    ? out.Dispatch_Status
    : 'Pending';
  out.Priority = ['High', 'Normal', 'Low'].includes(out.Priority) ? out.Priority : 'Normal';
  out.Assigned_To = String(out.Assigned_To || '').trim();
  out.Due_Time = String(out.Due_Time || '').trim();
  out.Notes = String(out.Notes || '').trim();
  if (!out.Created_At) out.Created_At = new Date().toISOString();
  return out;
}

export function prepareVendor(row, existing = null) {
  const out = { ...(existing || {}), ...(row || {}) };
  if (!out.Vendor_ID) out.Vendor_ID = generateId('VND');
  out.Category = out.Category || 'Other';
  out.Vendor_Name = String(out.Vendor_Name || '').trim();
  out.Phone = normalizePhone(out.Phone);
  const total = Math.max(0, Number(out.Total_Amount) || 0);
  const advance = Math.max(0, Number(out.Advance_Paid) || 0);
  out.Total_Amount = total;
  out.Advance_Paid = advance;
  out.Balance_Due = Math.max(0, total - advance);
  out.Due_Date = String(out.Due_Date || '').trim();
  out.Status =
    out.Balance_Due === 0 && total > 0 ? 'Paid' : advance > 0 ? 'Partial' : out.Status || 'Pending';
  out.Payment_Log = Array.isArray(out.Payment_Log) ? out.Payment_Log : [];
  return out;
}

export function prepareRunSheetItem(row, existing = null) {
  const out = { ...(existing || {}), ...(row || {}) };
  if (!out.Item_ID) out.Item_ID = generateId('RUN');
  out.Phase = out.Phase === 'Reception' ? 'Reception' : 'Baraat';
  out.Time = String(out.Time || '').trim();
  out.Title = String(out.Title || '').trim();
  out.Incharge = String(out.Incharge || '').trim();
  out.Venue_Map_Link = String(out.Venue_Map_Link || '').trim();
  out.Contact = normalizePhone(out.Contact);
  return out;
}

export function sanitizeUser(u) {
  return {
    User_ID: u.User_ID,
    Name: u.Name,
    Phone: u.Phone,
    Role: u.Role,
    Can_Edit: normalizeYesNo(u.Can_Edit, u.Role === 'Admin' ? 'YES' : 'NO'),
    Assigned_Sections: u.Assigned_Sections || ROLE_DEFAULT_SECTIONS[u.Role] || 'dashboard',
  };
}

export function canWriteCollection(user, collection) {
  if (!user) return false;
  if (user.Role === 'Admin') return true;
  if (!isYes(user.Can_Edit)) return false;
  if (user.Role === 'Card_Distributor') {
    return collection === 'guests' || collection === 'photos';
  }
  if (user.Role === 'Baraat_Coordinator') {
    return collection === 'guests' || collection === 'vehicles' || collection === 'photos';
  }
  return false;
}

/**
 * Recalculates vehicle occupancy and auto-assigns AUTO-mode Baraati guests
 * into Innovas ONLY (never Dulha_Car, never overwrites MANUAL rows).
 */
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

  // Pass 2: auto-assign remaining AUTO guests to Innovas ONLY (exclude Dulha_Car)
  const innovas = vehicles.filter((v) => v.Vehicle_Type === 'Innova' && v.Vehicle_ID !== 'Dulha_Car');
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

export function filterDataForRole(all, user) {
  const role = user?.Role || 'View_Only';
  if (role === 'Admin') {
    return {
      Users_Roles: (all.Users_Roles || []).map(sanitizeUser),
      Guests_Master: all.Guests_Master || [],
      Baraat_Vehicles: all.Baraat_Vehicles || [],
      Tasks_Dispatch: all.Tasks_Dispatch || [],
      Vendors_Budget: all.Vendors_Budget || [],
      Photos_Log: all.Photos_Log || [],
      Run_Sheet: all.Run_Sheet || [],
    };
  }
  if (role === 'Card_Distributor') {
    return {
      Users_Roles: [],
      Guests_Master: all.Guests_Master || [],
      Baraat_Vehicles: [],
      Tasks_Dispatch: [],
      Vendors_Budget: [],
      Photos_Log: all.Photos_Log || [],
      Run_Sheet: all.Run_Sheet || [],
    };
  }
  if (role === 'Baraat_Coordinator') {
    return {
      Users_Roles: [],
      Guests_Master: all.Guests_Master || [],
      Baraat_Vehicles: all.Baraat_Vehicles || [],
      Tasks_Dispatch: all.Tasks_Dispatch || [],
      Vendors_Budget: [],
      Photos_Log: all.Photos_Log || [],
      Run_Sheet: all.Run_Sheet || [],
    };
  }
  if (role === 'Catering_Lead') {
    return {
      Users_Roles: [],
      Guests_Master: (all.Guests_Master || []).map((g) => ({
        Guest_ID: g.Guest_ID,
        Category: g.Category,
        Final_Adult_Count: g.Final_Adult_Count,
        Card_Status: g.Card_Status,
        Walima_RSVP: g.Walima_RSVP,
        Walima_Count: g.Walima_Count,
        Baraat_Going: g.Baraat_Going,
        Baraat_Count: g.Baraat_Count,
      })),
      Baraat_Vehicles: [],
      Tasks_Dispatch: [],
      Vendors_Budget: [],
      Photos_Log: [],
      Run_Sheet: all.Run_Sheet || [],
    };
  }
  return {
    Users_Roles: [],
    Guests_Master: (all.Guests_Master || []).map((g) => ({
      Guest_ID: g.Guest_ID,
      Final_Adult_Count: g.Final_Adult_Count,
      Card_Status: g.Card_Status,
      Walima_RSVP: g.Walima_RSVP,
      Walima_Count: g.Walima_Count,
      Baraat_Going: g.Baraat_Going,
      Baraat_Count: g.Baraat_Count,
    })),
    Baraat_Vehicles: [],
    Tasks_Dispatch: [],
    Vendors_Budget: [],
    Photos_Log: all.Photos_Log || [],
    Run_Sheet: all.Run_Sheet || [],
  };
}
