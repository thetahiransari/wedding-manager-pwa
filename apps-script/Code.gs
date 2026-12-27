/**
 * ============================================================================
 * WEDDING & WALIMA MANAGER PWA
 * GOOGLE APPS SCRIPT BACKEND (Code.gs) — 100% SHEET-BASED
 * ============================================================================
 * ZERO-CONFIG PRIVACY-SAFE TEMPLATE:
 *   - All personal names, phone numbers, venues, and card URLs live ONLY in
 *     your private Google Sheet (`Settings` and `Users_Roles` tabs).
 *   - Nothing personal is hardcoded here or in GitHub.
 *
 * SETUP:
 *   1. Open a new Google Sheet -> Extensions -> Apps Script.
 *   2. Paste this entire file into Code.gs and Save (Ctrl+S).
 *      - Automatically attaches to the active Google Sheet (or uses SPREADSHEET_ID if set).
 *      - Automatically creates a Drive folder "Wedding Photos" (or uses DRIVE_FOLDER_ID if set).
 *   3. Run `initSheets()` ONCE (creates all 8 styled tabs).
 *   4. Update your real names, phones, PINs, venues, and card URL directly inside the Google Sheet.
 *   5. Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone.
 *   6. Paste the `/exec` URL into Netlify `VITE_APPS_SCRIPT_URL` (or Login -> Connect Sheet).
 * ============================================================================
 */

// Optional: leave as-is for ZERO-CONFIG (auto-detects active Sheet & auto-creates Drive folder!)
const SPREADSHEET_ID = 'YOUR_GOOGLE_SHEET_ID_HERE';
const DRIVE_FOLDER_ID = 'YOUR_GOOGLE_DRIVE_FOLDER_ID_HERE';
const AUTO_DRIVE_FOLDER_NAME = 'Wedding Manager Photos';

// Open Access Mode:
//   false = Dashboard & API open directly without Phone+PIN login (login stays optional for role switching)
//   true  = Strictly require Phone+PIN login against Users_Roles sheet
const REQUIRE_LOGIN = false;

const SCHEMAS = {
  Users_Roles: {
    pk: 'User_ID',
    prefix: 'USR',
    headers: ['User_ID', 'Name', 'Phone', 'PIN', 'Role', 'Can_Edit', 'Assigned_Sections'],
  },
  Guests_Master: {
    pk: 'Guest_ID',
    prefix: 'GST',
    headers: [
      'Guest_ID',
      'Name',
      'Phone',
      'Category',
      'Invite_Type',
      'Manual_Count',
      'Final_Adult_Count',
      'Card_Status',
      'Card_Channel',
      'Sent_By',
      'Sent_Date',
      'Walima_RSVP',
      'Walima_Count',
      'Baraat_Going',
      'Baraat_Count',
      'Assigned_Vehicle',
      'Seat_Mode',
      'Seat_Number',
    ],
  },
  Baraat_Vehicles: {
    pk: 'Vehicle_ID',
    prefix: 'VEH',
    headers: [
      'Vehicle_ID',
      'Vehicle_Name',
      'Vehicle_Type',
      'Total_Adult_Seats',
      'Filled_Seats',
      'Available_Seats',
      'Driver_Name',
      'Driver_Phone',
      'Incharge_Person',
      'Pickup_Point',
      'Departure_Time',
    ],
  },
  Tasks_Dispatch: {
    pk: 'Task_ID',
    prefix: 'TSK',
    headers: [
      'Task_ID',
      'Title',
      'Type',
      'Phase',
      'Assigned_To',
      'Dispatch_Status',
      'Due_Time',
      'Notes',
      'Created_At',
    ],
  },
  Vendors_Budget: {
    pk: 'Vendor_ID',
    prefix: 'VND',
    headers: [
      'Vendor_ID',
      'Category',
      'Vendor_Name',
      'Phone',
      'Total_Amount',
      'Advance_Paid',
      'Balance_Due',
      'Due_Date',
      'Status',
    ],
  },
  Photos_Log: {
    pk: 'Photo_ID',
    prefix: 'PHT',
    headers: ['Photo_ID', 'Uploader_Name', 'Event_Tag', 'File_Name', 'Drive_URL', 'Uploaded_At'],
  },
  Run_Sheet: {
    pk: 'Item_ID',
    prefix: 'RUN',
    headers: ['Item_ID', 'Phase', 'Time', 'Title', 'Incharge', 'Venue_Map_Link', 'Contact'],
  },
  Settings: {
    pk: 'Key',
    prefix: 'SET',
    headers: ['Key', 'Value'],
  },
};

const INVITE_PRESETS = {
  Single: 1,
  Couple: 2,
  With_Family: 6,
};

const ROLE_DEFAULT_SECTIONS = {
  Admin: 'dashboard,guests,vehicles,cards,photos,tasks,vendors,runsheet,roles',
  Card_Distributor: 'dashboard,cards,guests,photos',
  Baraat_Coordinator: 'dashboard,vehicles,guests,runsheet,photos',
  Catering_Lead: 'dashboard',
  View_Only: 'dashboard,runsheet,cards',
};

const DEFAULT_CONFIG = {
  eventTitle: 'Walima & Wedding Celebration',
  coupleNames: 'Bride & Groom',
  groomFullName: 'Groom Name',
  brideFullName: 'Bride Name',
  hostsName: 'Host Family',
  islamicDate: '',
  baraatDate: '2027-01-10T17:00',
  walimaDate: '2027-01-10T19:00',
  dinnerTime: '8:00 PM Onwards',
  baraatVenue: 'Family Residence / Pickup Point (Edit in Settings Sheet)',
  walimaVenue: 'Wedding Venue / Banquet Hall (Edit in Settings Sheet)',
  baraatMapLink: 'https://maps.google.com',
  walimaMapLink: 'https://maps.google.com',
  cardUrl: '',
  cardImageUrl: '',
  emergencyPhone: '',
  secondaryPhone: '',
  allowGuestPhotoUpload: true,
};

/* -------------------------------------------------------------------------- */
/* HTTP ENTRY POINTS                                                          */
/* -------------------------------------------------------------------------- */

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = params.action || 'ping';

    if (action === 'ping') {
      const ss = getSpreadsheet();
      return jsonResponse({
        ok: true,
        service: 'Wedding & Walima Manager API',
        spreadsheet: ss.getName(),
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'getConfig') {
      return jsonResponse({ ok: true, config: getConfig_(), attendance: getAttendance_() });
    }

    if (action === 'getAll') {
      const auth = resolveRequestCaller_(params.phone, params.pin);
      if (!auth) {
        return jsonResponse({ ok: false, error: 'Unauthorized: valid phone and PIN required.' });
      }
      return jsonResponse({
        ok: true,
        data: getFilteredDataForRole_(auth),
        config: getConfig_(),
        attendance: getAttendance_(),
        user: sanitizeUser_(auth),
        requireLogin: REQUIRE_LOGIN,
      });
    }

    if (action === 'getSheet') {
      const sheetName = params.sheet;
      if (!SCHEMAS[sheetName] || sheetName === 'Settings') {
        return jsonResponse({ ok: false, error: 'Unknown sheet: ' + sheetName });
      }
      const auth = resolveRequestCaller_(params.phone, params.pin);
      if (!auth) return jsonResponse({ ok: false, error: 'Unauthorized.' });
      const allData = getFilteredDataForRole_(auth);
      return jsonResponse({ ok: true, sheet: sheetName, rows: allData[sheetName] || [] });
    }

    return jsonResponse({ ok: false, error: 'Unknown GET action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);
    const action = body.action || '';

    if (action === 'ping') {
      const ss = getSpreadsheet();
      return jsonResponse({ ok: true, spreadsheet: ss.getName(), timestamp: new Date().toISOString() });
    }

    if (action === 'login') {
      const user = resolveCaller_(body.phone, body.pin);
      if (!user) {
        return jsonResponse({ ok: false, error: 'Invalid Phone Number or 4-digit PIN.' });
      }
      return jsonResponse({
        ok: true,
        user: sanitizeUser_(user),
        data: getFilteredDataForRole_(user),
        config: getConfig_(),
        attendance: getAttendance_(),
      });
    }

    if (action === 'getConfig') {
      return jsonResponse({ ok: true, config: getConfig_(), attendance: getAttendance_() });
    }

    // Public self-service Guest RSVP submission (write-only, never exposes guest list)
    if (action === 'publicSubmitGuest') {
      lock.waitLock(15000);
      const guest = prepareGuestRow_(body.row || {}, true);
      appendRowObject_('Guests_Master', guest);
      recalcVehiclesAndAutoAssign_(false);
      return jsonResponse({
        ok: true,
        message: 'RSVP submitted successfully.',
        guestId: guest.Guest_ID,
      });
    }

    // Photo upload to Google Drive (authenticated OR public if enabled in Settings)
    if (action === 'uploadPhoto') {
      const caller = body.phone && body.pin ? resolveCaller_(body.phone, body.pin) : (!REQUIRE_LOGIN ? getOpenAccessUser_() : null);
      const cfg = getConfig_();
      if (!caller && !cfg.allowGuestPhotoUpload) {
        return jsonResponse({ ok: false, error: 'Guest photo uploads are currently disabled.' });
      }
      lock.waitLock(20000);
      const uploaded = handleDriveUpload_(body);
      return jsonResponse({ ok: true, photo: uploaded });
    }

    // Authenticated actions (or Open Access when REQUIRE_LOGIN = false)
    const caller = resolveRequestCaller_(body.auth && body.auth.phone, body.auth && body.auth.pin);
    if (!caller) {
      return jsonResponse({ ok: false, error: 'Session expired or invalid credentials.' });
    }

    if (action === 'getAll') {
      return jsonResponse({
        ok: true,
        data: getFilteredDataForRole_(caller),
        config: getConfig_(),
        attendance: getAttendance_(),
        user: sanitizeUser_(caller),
      });
    }

    if (action === 'saveAttendance') {
      if (!canWriteSheet_(caller, 'Baraat_Vehicles') && !canWriteSheet_(caller, 'Guests_Master')) {
        return jsonResponse({ ok: false, error: 'You do not have permission to update attendance.' });
      }
      lock.waitLock(10000);
      const attendance = getAttendance_();
      if (body.guestId) {
        attendance[String(body.guestId)] = Boolean(body.present);
        PropertiesService.getScriptProperties().setProperty('ATTENDANCE_MAP', JSON.stringify(attendance));
      }
      return jsonResponse({ ok: true, attendance });
    }

    if (action === 'saveConfig') {
      if (caller.Role !== 'Admin') {
        return jsonResponse({ ok: false, error: 'Only Admin can update wedding settings.' });
      }
      lock.waitLock(10000);
      const merged = saveConfigToSheet_(body.config || {});
      return jsonResponse({ ok: true, config: merged });
    }

    if (action === 'autoAllocate') {
      if (!canWriteSheet_(caller, 'Baraat_Vehicles')) {
        return jsonResponse({ ok: false, error: 'You do not have permission to run auto allocation.' });
      }
      lock.waitLock(15000);
      const stats = recalcVehiclesAndAutoAssign_(Boolean(body.rebalanceAuto));
      return jsonResponse({
        ok: true,
        stats,
        data: getFilteredDataForRole_(caller),
      });
    }

    if (action === 'add' || action === 'update' || action === 'delete') {
      const sheetName = body.sheet;
      if (!SCHEMAS[sheetName] || sheetName === 'Settings') {
        return jsonResponse({ ok: false, error: 'Invalid sheet: ' + sheetName });
      }
      if (!canWriteSheet_(caller, sheetName)) {
        return jsonResponse({ ok: false, error: 'Permission denied for ' + sheetName });
      }

      lock.waitLock(15000);

      if (action === 'add') {
        let rowObj = Object.assign({}, body.row || {});
        if (sheetName === 'Guests_Master') {
          rowObj = prepareGuestRow_(rowObj, true);
        } else if (sheetName === 'Vendors_Budget') {
          rowObj = prepareVendorRow_(rowObj, true);
        } else if (sheetName === 'Baraat_Vehicles') {
          rowObj = prepareVehicleRow_(rowObj, true);
        } else if (sheetName === 'Tasks_Dispatch') {
          rowObj = prepareTaskRow_(rowObj, true);
        } else if (sheetName === 'Users_Roles') {
          rowObj = prepareUserRow_(rowObj, true);
        } else {
          const schema = SCHEMAS[sheetName];
          if (!rowObj[schema.pk]) rowObj[schema.pk] = generateId_(schema.prefix);
        }

        const saved = appendRowObject_(sheetName, rowObj);
        if (sheetName === 'Guests_Master' || sheetName === 'Baraat_Vehicles') {
          recalcVehiclesAndAutoAssign_(false);
        }
        return jsonResponse({ ok: true, row: saved, data: getFilteredDataForRole_(caller) });
      }

      if (action === 'update') {
        const schema = SCHEMAS[sheetName];
        const id = body.id || (body.row && body.row[schema.pk]);
        if (!id) return jsonResponse({ ok: false, error: 'Missing primary ID: ' + schema.pk });

        const existing = findRowById_(sheetName, id);
        if (!existing) return jsonResponse({ ok: false, error: 'Record not found: ' + id });

        let merged = Object.assign({}, existing.row, body.row || {});
        merged[schema.pk] = id;

        if (sheetName === 'Guests_Master') {
          merged = prepareGuestRow_(merged, false, existing.row);
        } else if (sheetName === 'Vendors_Budget') {
          merged = prepareVendorRow_(merged, false);
        } else if (sheetName === 'Baraat_Vehicles') {
          merged = prepareVehicleRow_(merged, false);
        } else if (sheetName === 'Users_Roles') {
          if (!body.row || body.row.PIN === undefined || String(body.row.PIN).trim() === '') {
            merged.PIN = existing.row.PIN;
          }
          merged = prepareUserRow_(merged, false);
        }

        updateRowByIndex_(sheetName, existing.rowNumber, merged);
        if (sheetName === 'Guests_Master' || sheetName === 'Baraat_Vehicles') {
          recalcVehiclesAndAutoAssign_(false);
        }
        return jsonResponse({ ok: true, row: merged, data: getFilteredDataForRole_(caller) });
      }

      if (action === 'delete') {
        const id = body.id;
        if (!id) return jsonResponse({ ok: false, error: 'Missing id to delete.' });
        const deleted = deleteRowById_(sheetName, id);
        if (!deleted) return jsonResponse({ ok: false, error: 'Record not found: ' + id });
        if (sheetName === 'Guests_Master' || sheetName === 'Baraat_Vehicles') {
          recalcVehiclesAndAutoAssign_(false);
        }
        return jsonResponse({ ok: true, deletedId: id, data: getFilteredDataForRole_(caller) });
      }
    }

    return jsonResponse({ ok: false, error: 'Unknown POST action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  } finally {
    try {
      lock.releaseLock();
    } catch (_) {}
  }
}

/* -------------------------------------------------------------------------- */
/* ONE-TIME SHEET INITIALIZATION (GENERIC — EDIT REAL DATA IN SHEET)          */
/* -------------------------------------------------------------------------- */

function initSheets() {
  const ss = getSpreadsheet();

  Object.keys(SCHEMAS).forEach(function (sheetName) {
    const schema = SCHEMAS[sheetName];
    let sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, schema.headers.length).setValues([schema.headers]);
      sheet.getRange(1, 1, 1, schema.headers.length)
        .setBackground('#0E223D')
        .setFontColor('#F4E6C2')
        .setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
  });

  // 1. Seed Settings tab directly inside Google Sheets (100% sheet-editable!)
  if (readSheetObjects_('Settings').length === 0) {
    const settingRows = Object.keys(DEFAULT_CONFIG).map(function (k) {
      return [k, String(DEFAULT_CONFIG[k])];
    });
    ss.getSheetByName('Settings').getRange(2, 1, settingRows.length, 2).setValues(settingRows);
  }

  // 2. Seed Users_Roles with placeholders (replace Phone & PIN directly in Google Sheet!)
  if (readSheetObjects_('Users_Roles').length === 0) {
    const seedUsers = [
      ['USR-001', 'Primary Admin (Update Phone & PIN)', '9000000001', '1234', 'Admin', 'YES', ROLE_DEFAULT_SECTIONS.Admin],
      ['USR-002', 'Card Distributor', '9000000002', '2222', 'Card_Distributor', 'YES', ROLE_DEFAULT_SECTIONS.Card_Distributor],
      ['USR-003', 'Baraat Coordinator', '9000000003', '3333', 'Baraat_Coordinator', 'YES', ROLE_DEFAULT_SECTIONS.Baraat_Coordinator],
      ['USR-004', 'Catering Lead', '9000000004', '4444', 'Catering_Lead', 'NO', ROLE_DEFAULT_SECTIONS.Catering_Lead],
      ['USR-005', 'View Only Guest', '9000000005', '5555', 'View_Only', 'NO', ROLE_DEFAULT_SECTIONS.View_Only],
    ];
    ss.getSheetByName('Users_Roles').getRange(2, 1, seedUsers.length, seedUsers[0].length).setValues(seedUsers);
  }

  // 3. Seed 1 Dulha_Car + 9 Innovas (Update Driver_Name, Driver_Phone & Pickup in app or sheet!)
  if (readSheetObjects_('Baraat_Vehicles').length === 0) {
    const pickup = 'Main Pickup Point (Update in App/Sheet)';
    const vehicles = [
      ['Dulha_Car', 'Dulha Royal Car', 'Dulha_Car', 4, 0, 4, '', '', 'Coordinator 1', pickup, '05:00 PM'],
      ['Innova_01', 'Innova Crysta 01', 'Innova', 7, 0, 7, '', '', 'Coordinator 1', pickup, '05:15 PM'],
      ['Innova_02', 'Innova Crysta 02', 'Innova', 7, 0, 7, '', '', 'Coordinator 2', pickup, '05:15 PM'],
      ['Innova_03', 'Innova Crysta 03', 'Innova', 7, 0, 7, '', '', 'Coordinator 2', pickup, '05:20 PM'],
      ['Innova_04', 'Innova Crysta 04', 'Innova', 7, 0, 7, '', '', 'Coordinator 3', pickup, '05:20 PM'],
      ['Innova_05', 'Innova Crysta 05', 'Innova', 6, 0, 6, '', '', 'Coordinator 3', pickup, '05:25 PM'],
      ['Innova_06', 'Innova Crysta 06', 'Innova', 6, 0, 6, '', '', 'Coordinator 4', pickup, '05:25 PM'],
      ['Innova_07', 'Innova Crysta 07', 'Innova', 6, 0, 6, '', '', 'Coordinator 4', pickup, '05:30 PM'],
      ['Innova_08', 'Innova Crysta 08', 'Innova', 6, 0, 6, '', '', 'Coordinator 5', pickup, '05:30 PM'],
      ['Innova_09', 'Innova Crysta 09', 'Innova', 6, 0, 6, '', '', 'Coordinator 5', pickup, '05:35 PM'],
    ];
    ss.getSheetByName('Baraat_Vehicles').getRange(2, 1, vehicles.length, vehicles[0].length).setValues(vehicles);
  }

  // 4. Seed starter Run_Sheet (Update titles, map links & contacts inside Google Sheet!)
  if (readSheetObjects_('Run_Sheet').length === 0) {
    const runSheet = [
      ['RUN-001', 'Baraat', '04:30 PM', 'Baraati Assembly & Innova Boarding', 'Baraat Coordinator', DEFAULT_CONFIG.baraatMapLink, ''],
      ['RUN-002', 'Baraat', '05:15 PM', 'Dulha Car & Innova Convoy Departure', 'Wedding Admin', DEFAULT_CONFIG.baraatMapLink, ''],
      ['RUN-003', 'Reception', '07:00 PM', 'Reception & Warm Welcome', 'Reception Host', DEFAULT_CONFIG.walimaMapLink, ''],
      ['RUN-004', 'Reception', '08:00 PM', 'Dinner Service Opens', 'Catering Lead', DEFAULT_CONFIG.walimaMapLink, ''],
      ['RUN-005', 'Reception', '10:00 PM', 'Duas & Blessings', 'Host Family', DEFAULT_CONFIG.walimaMapLink, ''],
    ];
    ss.getSheetByName('Run_Sheet').getRange(2, 1, runSheet.length, runSheet[0].length).setValues(runSheet);
  }

  Logger.log('Wedding Manager sheets initialized successfully!');
}

/* -------------------------------------------------------------------------- */
/* CORE BUSINESS LOGIC (STRICT NO-CHILD ADULT COUNTS + SEAT ALLOCATOR)        */
/* -------------------------------------------------------------------------- */

function computeAdultCount_(inviteType, manualCount) {
  const manual = parseInt(manualCount, 10);
  if (!isNaN(manual) && manual >= 1) return manual;
  return INVITE_PRESETS[inviteType] || 1;
}

function normalizeYesNo_(val, fallback) {
  const s = String(val || fallback || 'NO').trim().toUpperCase();
  return s === 'YES' || s === 'TRUE' || s === '1' ? 'YES' : 'NO';
}

function prepareGuestRow_(row, isNew, existing) {
  const out = Object.assign({}, row);
  if (!out.Guest_ID) out.Guest_ID = generateId_('GST');
  out.Name = String(out.Name || '').trim();
  out.Phone = normalizePhone_(out.Phone || '');
  out.Category = out.Category || 'Family';
  out.Invite_Type = INVITE_PRESETS[out.Invite_Type] ? out.Invite_Type : 'Single';

  const manualNum = parseInt(out.Manual_Count, 10);
  out.Manual_Count = !isNaN(manualNum) && manualNum >= 1 ? manualNum : '';
  out.Final_Adult_Count = computeAdultCount_(out.Invite_Type, out.Manual_Count);

  out.Card_Status = out.Card_Status || 'Pending';
  out.Card_Channel = out.Card_Channel || 'WhatsApp';
  out.Sent_By = out.Sent_By || '';
  out.Sent_Date = out.Sent_Date || '';
  if (out.Card_Status !== 'Pending' && !out.Sent_Date) {
    out.Sent_Date = new Date().toISOString().slice(0, 10);
  }

  out.Walima_RSVP = normalizeYesNo_(out.Walima_RSVP, 'YES');
  const wCount = parseInt(out.Walima_Count, 10);
  out.Walima_Count = out.Walima_RSVP === 'YES' ? (!isNaN(wCount) && wCount >= 1 ? wCount : out.Final_Adult_Count) : 0;

  out.Baraat_Going = normalizeYesNo_(out.Baraat_Going, 'NO');
  const bCount = parseInt(out.Baraat_Count, 10);
  out.Baraat_Count = out.Baraat_Going === 'YES' ? (!isNaN(bCount) && bCount >= 1 ? bCount : out.Final_Adult_Count) : 0;

  const incomingMode = String(out.Seat_Mode || (existing && existing.Seat_Mode) || 'AUTO').toUpperCase();
  out.Seat_Mode = incomingMode === 'MANUAL' ? 'MANUAL' : 'AUTO';

  if (out.Baraat_Going !== 'YES') {
    out.Assigned_Vehicle = '';
    out.Seat_Number = '';
    if (isNew) out.Seat_Mode = 'AUTO';
  }
  return out;
}

function prepareVendorRow_(row, isNew) {
  const out = Object.assign({}, row);
  if (!out.Vendor_ID) out.Vendor_ID = generateId_('VND');
  const total = Math.max(0, Number(out.Total_Amount) || 0);
  const advance = Math.max(0, Number(out.Advance_Paid) || 0);
  out.Total_Amount = total;
  out.Advance_Paid = advance;
  out.Balance_Due = Math.max(0, total - advance);
  out.Phone = normalizePhone_(out.Phone || '');
  out.Status = out.Status || (out.Balance_Due === 0 && total > 0 ? 'Paid' : advance > 0 ? 'Partial' : 'Pending');
  return out;
}

function prepareVehicleRow_(row, isNew) {
  const out = Object.assign({}, row);
  if (!out.Vehicle_ID) out.Vehicle_ID = generateId_('VEH');
  out.Vehicle_Type = out.Vehicle_Type === 'Dulha_Car' || out.Vehicle_ID === 'Dulha_Car' ? 'Dulha_Car' : 'Innova';
  const total = Math.max(1, parseInt(out.Total_Adult_Seats, 10) || 6);
  out.Total_Adult_Seats = total;
  out.Driver_Name = String(out.Driver_Name || '').trim();
  out.Driver_Phone = normalizePhone_(out.Driver_Phone || '');
  if (isNew) {
    out.Filled_Seats = 0;
    out.Available_Seats = total;
  }
  return out;
}

function prepareTaskRow_(row, isNew) {
  const out = Object.assign({}, row);
  if (!out.Task_ID) out.Task_ID = generateId_('TSK');
  out.Type = ['Task', 'Dispatch', 'Logistics'].indexOf(out.Type) >= 0 ? out.Type : 'Task';
  out.Phase = ['Pre-Wedding', 'Baraat', 'Reception'].indexOf(out.Phase) >= 0 ? out.Phase : 'Pre-Wedding';
  out.Dispatch_Status = ['Pending', 'Packed', 'Dispatched', 'Delivered', 'Done'].indexOf(out.Dispatch_Status) >= 0
    ? out.Dispatch_Status
    : 'Pending';
  if (isNew && !out.Created_At) {
    out.Created_At = new Date().toISOString();
  }
  return out;
}

function prepareUserRow_(row, isNew) {
  const out = Object.assign({}, row);
  if (!out.User_ID) out.User_ID = generateId_('USR');
  out.Phone = normalizePhone_(out.Phone || '');
  out.PIN = String(out.PIN || '1234').trim();
  out.Role = ROLE_DEFAULT_SECTIONS[out.Role] ? out.Role : 'View_Only';
  out.Can_Edit = normalizeYesNo_(out.Can_Edit, out.Role === 'Admin' ? 'YES' : 'NO');
  if (!out.Assigned_Sections) {
    out.Assigned_Sections = ROLE_DEFAULT_SECTIONS[out.Role];
  }
  return out;
}

/**
 * Recalculates Filled_Seats / Available_Seats across all vehicles and
 * auto-assigns AUTO-mode Baraati guests into Innova cars ONLY (never Dulha_Car).
 * NEVER modifies MANUAL seat assignments.
 */
function recalcVehiclesAndAutoAssign_(rebalanceAuto) {
  const ss = getSpreadsheet();
  const vSheet = ss.getSheetByName('Baraat_Vehicles');
  const gSheet = ss.getSheetByName('Guests_Master');

  const vehicles = readSheetObjects_('Baraat_Vehicles');
  const guests = readSheetObjects_('Guests_Master');

  const vehicleMap = {};
  const filledMap = {};

  vehicles.forEach(function (v) {
    const cap = Math.max(1, parseInt(v.Total_Adult_Seats, 10) || 6);
    v.Total_Adult_Seats = cap;
    vehicleMap[v.Vehicle_ID] = v;
    filledMap[v.Vehicle_ID] = 0;
  });

  guests.forEach(function (g) {
    const going = normalizeYesNo_(g.Baraat_Going, 'NO') === 'YES';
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
      if (!g.Seat_Number) {
        g.Seat_Number = count > 1 ? start + '-' + filledMap[g.Assigned_Vehicle] : String(start);
      }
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
          g.Seat_Number = count > 1 ? start + '-' + filledMap[v.Vehicle_ID] : String(start);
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

  const innovas = vehicles.filter(function (v) {
    return v.Vehicle_Type === 'Innova' && v.Vehicle_ID !== 'Dulha_Car';
  });

  let assignedCount = 0;
  let unassignedCount = 0;

  guests.forEach(function (g) {
    const going = normalizeYesNo_(g.Baraat_Going, 'NO') === 'YES';
    const mode = String(g.Seat_Mode || 'AUTO').toUpperCase();
    const count = Math.max(0, parseInt(g.Baraat_Count, 10) || 0);
    if (!going || mode === 'MANUAL' || g.Assigned_Vehicle) return;

    let chosen = null;
    for (let i = 0; i < innovas.length; i++) {
      const inv = innovas[i];
      if (inv.Total_Adult_Seats - filledMap[inv.Vehicle_ID] >= count) {
        chosen = inv;
        break;
      }
    }

    if (chosen) {
      const start = filledMap[chosen.Vehicle_ID] + 1;
      filledMap[chosen.Vehicle_ID] += count;
      g.Assigned_Vehicle = chosen.Vehicle_ID;
      g.Seat_Number = count > 1 ? start + '-' + filledMap[chosen.Vehicle_ID] : String(start);
      assignedCount++;
    } else {
      g.Assigned_Vehicle = '';
      g.Seat_Number = '';
      unassignedCount++;
    }
  });

  vehicles.forEach(function (v) {
    v.Filled_Seats = filledMap[v.Vehicle_ID] || 0;
    v.Available_Seats = Math.max(0, v.Total_Adult_Seats - v.Filled_Seats);
  });

  writeAllSheetObjects_(vSheet, SCHEMAS.Baraat_Vehicles.headers, vehicles);
  writeAllSheetObjects_(gSheet, SCHEMAS.Guests_Master.headers, guests);

  return { assigned: assignedCount, unassigned: unassignedCount };
}

/* -------------------------------------------------------------------------- */
/* GOOGLE DRIVE PHOTO UPLOAD                                                  */
/* -------------------------------------------------------------------------- */

function getDriveFolder_() {
  if (DRIVE_FOLDER_ID && DRIVE_FOLDER_ID !== 'YOUR_GOOGLE_DRIVE_FOLDER_ID_HERE') {
    return DriveApp.getFolderById(DRIVE_FOLDER_ID);
  }
  const props = PropertiesService.getScriptProperties();
  const cachedId = props.getProperty('AUTO_DRIVE_FOLDER_ID');
  if (cachedId) {
    try {
      return DriveApp.getFolderById(cachedId);
    } catch (_) {}
  }
  const existing = DriveApp.getFoldersByName(AUTO_DRIVE_FOLDER_NAME);
  if (existing.hasNext()) {
    const folder = existing.next();
    props.setProperty('AUTO_DRIVE_FOLDER_ID', folder.getId());
    return folder;
  }
  const created = DriveApp.createFolder(AUTO_DRIVE_FOLDER_NAME);
  props.setProperty('AUTO_DRIVE_FOLDER_ID', created.getId());
  return created;
}

function handleDriveUpload_(body) {
  const base64Data = String(body.base64Data || '').replace(/^data:[^;]+;base64,/, '');
  if (!base64Data) throw new Error('No image data received.');

  const mimeType = body.mimeType || 'image/jpeg';
  const safeName = (body.fileName || 'wedding-photo-' + Date.now() + '.jpg').replace(/[^\w.\- ()]/g, '_');
  const bytes = Utilities.base64Decode(base64Data);
  const blob = Utilities.newBlob(bytes, mimeType, safeName);

  const folder = getDriveFolder_();
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  const driveUrl = 'https://drive.google.com/file/d/' + file.getId() + '/view?usp=sharing';

  const photoObj = {
    Photo_ID: generateId_('PHT'),
    Uploader_Name: String(body.uploaderName || 'Guest').trim(),
    Event_Tag: ['Baraat', 'Reception', 'General'].indexOf(body.eventTag) >= 0 ? body.eventTag : 'General',
    File_Name: safeName,
    Drive_URL: driveUrl,
    Uploaded_At: new Date().toISOString(),
  };

  appendRowObject_('Photos_Log', photoObj);
  return photoObj;
}

/* -------------------------------------------------------------------------- */
/* SHEET-BACKED CONFIG (SETTINGS TAB) & RBAC                                  */
/* -------------------------------------------------------------------------- */

function getConfig_() {
  const rows = readSheetObjects_('Settings');
  const cfg = Object.assign({}, DEFAULT_CONFIG);
  rows.forEach(function (r) {
    const k = String(r.Key || '').trim();
    if (!k) return;
    let v = r.Value;
    if (k === 'allowGuestPhotoUpload') {
      v = String(v).toLowerCase() === 'true' || String(v).toUpperCase() === 'YES';
    }
    cfg[k] = v;
  });
  return cfg;
}

function saveConfigToSheet_(partial) {
  const merged = Object.assign({}, getConfig_(), partial || {});
  const sheet = getSheet_('Settings');
  const rows = Object.keys(merged).map(function (k) {
    return { Key: k, Value: String(merged[k] === undefined || merged[k] === null ? '' : merged[k]) };
  });
  writeAllSheetObjects_(sheet, SCHEMAS.Settings.headers, rows);
  return merged;
}

function getOpenAccessUser_() {
  return {
    User_ID: 'OPEN',
    Name: 'Open Access',
    Phone: '',
    Role: 'Admin',
    Can_Edit: 'YES',
    Assigned_Sections: ROLE_DEFAULT_SECTIONS.Admin,
  };
}

function resolveRequestCaller_(phone, pin) {
  const matched = resolveCaller_(phone, pin);
  if (matched) return matched;
  if (!REQUIRE_LOGIN) return getOpenAccessUser_();
  return null;
}
function resolveCaller_(phone, pin) {
  const cleanPhone = normalizePhone_(phone || '');
  const cleanPin = String(pin || '').trim();
  if (!cleanPhone || !cleanPin) return null;

  const users = readSheetObjects_('Users_Roles');
  for (let i = 0; i < users.length; i++) {
    const u = users[i];
    if (normalizePhone_(u.Phone) === cleanPhone && String(u.PIN).trim() === cleanPin) {
      return u;
    }
  }
  return null;
}

function sanitizeUser_(u) {
  return {
    User_ID: u.User_ID,
    Name: u.Name,
    Phone: u.Phone,
    Role: u.Role,
    Can_Edit: normalizeYesNo_(u.Can_Edit, 'NO'),
    Assigned_Sections: u.Assigned_Sections || ROLE_DEFAULT_SECTIONS[u.Role] || 'dashboard',
  };
}

function canWriteSheet_(user, sheetName) {
  if (user.Role === 'Admin') return true;
  if (normalizeYesNo_(user.Can_Edit, 'NO') !== 'YES') return false;
  if (user.Role === 'Card_Distributor') return sheetName === 'Guests_Master' || sheetName === 'Photos_Log';
  if (user.Role === 'Baraat_Coordinator') {
    return sheetName === 'Guests_Master' || sheetName === 'Baraat_Vehicles' || sheetName === 'Photos_Log';
  }
  return false;
}

function getFilteredDataForRole_(user) {
  const role = user.Role;
  const guests = readSheetObjects_('Guests_Master');
  const vehicles = readSheetObjects_('Baraat_Vehicles');
  const tasks = readSheetObjects_('Tasks_Dispatch');
  const vendors = readSheetObjects_('Vendors_Budget');
  const photos = readSheetObjects_('Photos_Log');
  const runSheet = readSheetObjects_('Run_Sheet');
  const users = readSheetObjects_('Users_Roles');

  if (role === 'Admin') {
    return {
      Users_Roles: users,
      Guests_Master: guests,
      Baraat_Vehicles: vehicles,
      Tasks_Dispatch: tasks,
      Vendors_Budget: vendors,
      Photos_Log: photos,
      Run_Sheet: runSheet,
    };
  }
  if (role === 'Card_Distributor') {
    return { Users_Roles: [], Guests_Master: guests, Baraat_Vehicles: [], Tasks_Dispatch: [], Vendors_Budget: [], Photos_Log: photos, Run_Sheet: runSheet };
  }
  if (role === 'Baraat_Coordinator') {
    return { Users_Roles: [], Guests_Master: guests, Baraat_Vehicles: vehicles, Tasks_Dispatch: tasks, Vendors_Budget: [], Photos_Log: photos, Run_Sheet: runSheet };
  }
  if (role === 'Catering_Lead') {
    const anonymized = guests.map(function (g) {
      return {
        Guest_ID: g.Guest_ID,
        Category: g.Category,
        Final_Adult_Count: g.Final_Adult_Count,
        Card_Status: g.Card_Status,
        Walima_RSVP: g.Walima_RSVP,
        Walima_Count: g.Walima_Count,
        Baraat_Going: g.Baraat_Going,
        Baraat_Count: g.Baraat_Count,
      };
    });
    return { Users_Roles: [], Guests_Master: anonymized, Baraat_Vehicles: [], Tasks_Dispatch: [], Vendors_Budget: [], Photos_Log: [], Run_Sheet: runSheet };
  }
  return {
    Users_Roles: [],
    Guests_Master: guests.map(function (g) {
      return {
        Guest_ID: g.Guest_ID,
        Final_Adult_Count: g.Final_Adult_Count,
        Card_Status: g.Card_Status,
        Walima_RSVP: g.Walima_RSVP,
        Walima_Count: g.Walima_Count,
        Baraat_Going: g.Baraat_Going,
        Baraat_Count: g.Baraat_Count,
      };
    }),
    Baraat_Vehicles: [],
    Tasks_Dispatch: [],
    Vendors_Budget: [],
    Photos_Log: photos,
    Run_Sheet: runSheet,
  };
}

/* -------------------------------------------------------------------------- */
/* SHEET UTILITIES                                                            */
/* -------------------------------------------------------------------------- */

function getSpreadsheet() {
  if (SPREADSHEET_ID && SPREADSHEET_ID !== 'YOUR_GOOGLE_SHEET_ID_HERE') {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  }
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  const props = PropertiesService.getScriptProperties();
  const cachedId = props.getProperty('AUTO_SPREADSHEET_ID');
  if (cachedId) {
    return SpreadsheetApp.openById(cachedId);
  }
  const created = SpreadsheetApp.create('Wedding Manager DB');
  props.setProperty('AUTO_SPREADSHEET_ID', created.getId());
  return created;
}

function getSheet_(name) {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    const headers = SCHEMAS[name].headers;
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length)
      .setBackground('#0E223D')
      .setFontColor('#F4E6C2')
      .setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function readSheetObjects_(name) {
  const sheet = getSheet_(name);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  const headers = SCHEMAS[name].headers;
  const values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  return values
    .filter(function (row) {
      return row.some(function (cell) {
        return cell !== '' && cell !== null && cell !== undefined;
      });
    })
    .map(function (row) {
      const obj = {};
      headers.forEach(function (h, i) {
        let val = row[i];
        if (val instanceof Date) val = val.toISOString();
        obj[h] = val === null || val === undefined ? '' : val;
      });
      return obj;
    });
}

function appendRowObject_(name, obj) {
  const sheet = getSheet_(name);
  const headers = SCHEMAS[name].headers;
  const values = headers.map(function (h) {
    return obj[h] !== undefined && obj[h] !== null ? obj[h] : '';
  });
  sheet.appendRow(values);
  return obj;
}

function writeAllSheetObjects_(sheet, headers, objects) {
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, headers.length).clearContent();
  }
  if (objects.length === 0) return;
  const matrix = objects.map(function (obj) {
    return headers.map(function (h) {
      return obj[h] !== undefined && obj[h] !== null ? obj[h] : '';
    });
  });
  sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
}

function findRowById_(name, id) {
  const sheet = getSheet_(name);
  const headers = SCHEMAS[name].headers;
  const pk = SCHEMAS[name].pk;
  const pkIndex = headers.indexOf(pk);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return null;
  const values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  for (let i = 0; i < values.length; i++) {
    if (String(values[i][pkIndex]).trim() === String(id).trim()) {
      const obj = {};
      headers.forEach(function (h, col) {
        let val = values[i][col];
        if (val instanceof Date) val = val.toISOString();
        obj[h] = val === null || val === undefined ? '' : val;
      });
      return { rowNumber: i + 2, row: obj };
    }
  }
  return null;
}

function updateRowByIndex_(name, rowNumber, obj) {
  const sheet = getSheet_(name);
  const headers = SCHEMAS[name].headers;
  const values = headers.map(function (h) {
    return obj[h] !== undefined && obj[h] !== null ? obj[h] : '';
  });
  sheet.getRange(rowNumber, 1, 1, headers.length).setValues([values]);
}

function deleteRowById_(name, id) {
  const found = findRowById_(name, id);
  if (!found) return false;
  getSheet_(name).deleteRow(found.rowNumber);
  return true;
}

function getAttendance_() {
  const raw = PropertiesService.getScriptProperties().getProperty('ATTENDANCE_MAP');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch (_) {
    return {};
  }
}

function normalizePhone_(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function generateId_(prefix) {
  return prefix + '-' + Math.random().toString(36).slice(2, 6).toUpperCase() + Date.now().toString(36).slice(-3).toUpperCase();
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}
