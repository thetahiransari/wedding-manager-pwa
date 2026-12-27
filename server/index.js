import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import cors from 'cors';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  extractBearer,
  hashPin,
  REQUIRE_LOGIN,
  signToken,
  verifyPin,
  verifyToken,
} from './src/auth.js';
import {
  canWriteCollection,
  filterDataForRole,
  generateId,
  normalizePhone,
  normalizeYesNo,
  OPEN_ACCESS_USER,
  prepareGuest,
  prepareRunSheetItem,
  prepareTask,
  prepareVehicle,
  prepareVendor,
  recalcVehiclesAndAutoAssign,
  ROLE_DEFAULT_SECTIONS,
  sanitizeUser,
} from './src/domain.js';
import { addSseClient, broadcastChange, getSseClientCount } from './src/events.js';
import {
  deletePhotoObject,
  LOCAL_UPLOADS_DIR,
  mediaMode,
  uploadPhotoBuffer,
} from './src/storage.js';
import {
  deleteCollectionRow,
  ensureSeeded,
  getAllData,
  replaceCollection,
  saveAttendance,
  saveCollectionRow,
  saveConfig,
  storageMode,
} from './src/store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = parseInt(process.env.PORT || '8080', 10);

const app = express();
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);
app.use(compression());
if (process.env.CORS_ORIGIN) {
  app.use(cors({ origin: process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) }));
}
app.use(express.json({ limit: '10mb' }));

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 240,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 10 },
});

const TAB_BY_SLUG = {
  guests: 'Guests_Master',
  vehicles: 'Baraat_Vehicles',
  tasks: 'Tasks_Dispatch',
  vendors: 'Vendors_Budget',
  runsheet: 'Run_Sheet',
  users: 'Users_Roles',
  photos: 'Photos_Log',
};

const PK_BY_TAB = {
  Guests_Master: 'Guest_ID',
  Baraat_Vehicles: 'Vehicle_ID',
  Tasks_Dispatch: 'Task_ID',
  Vendors_Budget: 'Vendor_ID',
  Run_Sheet: 'Item_ID',
  Users_Roles: 'User_ID',
  Photos_Log: 'Photo_ID',
};

/* -------------------------------------------------------------------------- */
/* AUTH MIDDLEWARE (Supports Open Access Mode when REQUIRE_LOGIN = false)     */
/* -------------------------------------------------------------------------- */

async function resolveUser(req) {
  const token = extractBearer(req);
  if (token) {
    const decoded = verifyToken(token);
    if (decoded && decoded.userId) {
      const all = await getAllData();
      const found = (all.Users_Roles || []).find((u) => u.User_ID === decoded.userId);
      if (found) return found;
    }
  }
  if (!REQUIRE_LOGIN) return OPEN_ACCESS_USER;
  return null;
}

function asyncRoute(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

/* -------------------------------------------------------------------------- */
/* HEALTH & REAL-TIME SSE                                                     */
/* -------------------------------------------------------------------------- */

app.get('/healthz', (_req, res) => {
  res.json({
    ok: true,
    service: 'wedding-manager-cloudrun',
    version: '2.0.0',
    storage: storageMode,
    media: mediaMode,
    requireLogin: REQUIRE_LOGIN,
    sseClients: getSseClientCount(),
    uptimeSec: Math.round(process.uptime()),
  });
});

app.get('/readyz', asyncRoute(async (_req, res) => {
  await getAllData();
  res.json({ ok: true, storage: storageMode, media: mediaMode });
}));

app.get('/api/events', (req, res) => addSseClient(req, res));

/* -------------------------------------------------------------------------- */
/* PUBLIC CONFIG, RSVP & LOGIN                                                */
/* -------------------------------------------------------------------------- */

app.get('/api/config', asyncRoute(async (_req, res) => {
  const all = await getAllData();
  res.json({
    ok: true,
    config: all.config,
    meta: { storageMode, mediaMode, requireLogin: REQUIRE_LOGIN },
  });
}));

app.post('/api/login', asyncRoute(async (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const pin = String(req.body?.pin || '').trim();
  if (!phone || !pin) {
    return res.status(400).json({ ok: false, error: 'Phone number and 4-digit PIN are required.' });
  }
  const all = await getAllData();
  const match = (all.Users_Roles || []).find(
    (u) => normalizePhone(u.Phone) === phone && verifyPin(pin, u.PIN)
  );
  if (!match) {
    return res.status(401).json({ ok: false, error: 'Invalid phone number or PIN.' });
  }
  const safeUser = sanitizeUser(match);
  const token = signToken({ userId: match.User_ID, role: match.Role });
  res.json({
    ok: true,
    token,
    user: safeUser,
    data: filterDataForRole(all, safeUser),
    config: all.config,
    attendance: all.attendance,
    meta: { storageMode, mediaMode, requireLogin: REQUIRE_LOGIN },
  });
}));

app.post('/api/public/rsvp', asyncRoute(async (req, res) => {
  const all = await getAllData();
  const guest = prepareGuest({ ...(req.body || {}), Card_Status: 'Pending' });
  if (!guest.Name || guest.Phone.length < 10) {
    return res.status(400).json({ ok: false, error: 'Valid name and 10-digit phone are required.' });
  }
  const nextGuests = [...all.Guests_Master, guest];
  const alloc = recalcVehiclesAndAutoAssign(all.Baraat_Vehicles, nextGuests, false);
  await Promise.all([
    replaceCollection('Guests_Master', alloc.guests),
    replaceCollection('Baraat_Vehicles', alloc.vehicles),
  ]);
  broadcastChange('guests');
  res.status(201).json({ ok: true, guestId: guest.Guest_ID });
}));

/* -------------------------------------------------------------------------- */
/* BOOTSTRAP & GLOBAL SEARCH                                                  */
/* -------------------------------------------------------------------------- */

app.get('/api/bootstrap', asyncRoute(async (req, res) => {
  const user = await resolveUser(req);
  if (!user) return res.status(401).json({ ok: false, error: 'Authentication required.' });
  const all = await getAllData();
  const safeUser = sanitizeUser(user);
  res.json({
    ok: true,
    user: safeUser,
    data: filterDataForRole(all, safeUser),
    config: all.config,
    attendance: all.attendance,
    meta: { storageMode, mediaMode, requireLogin: REQUIRE_LOGIN },
  });
}));

app.get('/api/search', asyncRoute(async (req, res) => {
  const user = await resolveUser(req);
  if (!user) return res.status(401).json({ ok: false, error: 'Authentication required.' });
  const q = String(req.query.q || '').trim().toLowerCase();
  if (!q) return res.json({ ok: true, results: [] });

  const filtered = filterDataForRole(await getAllData(), sanitizeUser(user));
  const results = [];
  filtered.Guests_Master.forEach((g) => {
    if (`${g.Name || ''} ${g.Phone || ''} ${g.Assigned_Vehicle || ''}`.toLowerCase().includes(q)) {
      results.push({ section: 'guests', title: g.Name, subtitle: `${g.Phone || 'Guest'} · ${g.Final_Adult_Count} adults` });
    }
  });
  filtered.Baraat_Vehicles.forEach((v) => {
    if (`${v.Vehicle_ID} ${v.Vehicle_Name} ${v.Driver_Name} ${v.Driver_Phone} ${v.Pickup_Point}`.toLowerCase().includes(q)) {
      results.push({ section: 'vehicles', title: `${v.Vehicle_Name} (${v.Vehicle_ID})`, subtitle: `Driver: ${v.Driver_Name || '—'} ${v.Driver_Phone || ''}` });
    }
  });
  filtered.Tasks_Dispatch.forEach((t) => {
    if (`${t.Title} ${t.Assigned_To} ${t.Notes}`.toLowerCase().includes(q)) {
      results.push({ section: 'tasks', title: t.Title, subtitle: `${t.Phase} · ${t.Dispatch_Status}` });
    }
  });
  filtered.Vendors_Budget.forEach((v) => {
    if (`${v.Vendor_Name} ${v.Category} ${v.Phone}`.toLowerCase().includes(q)) {
      results.push({ section: 'vendors', title: v.Vendor_Name, subtitle: `${v.Category} · ${v.Status}` });
    }
  });
  filtered.Run_Sheet.forEach((r) => {
    if (`${r.Title} ${r.Incharge} ${r.Time}`.toLowerCase().includes(q)) {
      results.push({ section: 'runsheet', title: r.Title, subtitle: `${r.Phase} · ${r.Time}` });
    }
  });
  res.json({ ok: true, results: results.slice(0, 25) });
}));

/* -------------------------------------------------------------------------- */
/* GUESTS BULK IMPORT & BULK CARD STATUS                                      */
/* -------------------------------------------------------------------------- */

app.post('/api/guests/bulk', asyncRoute(async (req, res) => {
  const user = await resolveUser(req);
  if (!user) return res.status(401).json({ ok: false, error: 'Authentication required.' });
  if (!canWriteCollection(user, 'guests')) return res.status(403).json({ ok: false, error: 'Permission denied.' });

  const incoming = Array.isArray(req.body?.guests) ? req.body.guests : [];
  if (incoming.length === 0) return res.status(400).json({ ok: false, error: 'No guests provided.' });

  const all = await getAllData();
  const existingPhones = new Set(all.Guests_Master.map((g) => normalizePhone(g.Phone)).filter(Boolean));
  const added = [];
  let skippedDuplicates = 0;

  for (const row of incoming.slice(0, 500)) {
    const clean = prepareGuest(row);
    if (!clean.Name) continue;
    if (req.body?.skipDuplicates && clean.Phone && existingPhones.has(clean.Phone)) {
      skippedDuplicates++;
      continue;
    }
    if (clean.Phone) existingPhones.add(clean.Phone);
    added.push(clean);
  }

  const alloc = recalcVehiclesAndAutoAssign(all.Baraat_Vehicles, [...all.Guests_Master, ...added], false);
  await Promise.all([
    replaceCollection('Guests_Master', alloc.guests),
    replaceCollection('Baraat_Vehicles', alloc.vehicles),
  ]);
  broadcastChange('guests');
  const nextAll = await getAllData();
  res.status(201).json({
    ok: true,
    imported: added.length,
    skippedDuplicates,
    data: filterDataForRole(nextAll, sanitizeUser(user)),
  });
}));

app.patch('/api/guests/bulk-status', asyncRoute(async (req, res) => {
  const user = await resolveUser(req);
  if (!user) return res.status(401).json({ ok: false, error: 'Authentication required.' });
  if (!canWriteCollection(user, 'guests')) return res.status(403).json({ ok: false, error: 'Permission denied.' });

  const ids = new Set((req.body?.guestIds || []).map(String));
  const newStatus = ['Pending', 'Sent', 'Delivered', 'Viewed'].includes(req.body?.status)
    ? req.body.status
    : null;
  if (!newStatus || ids.size === 0) {
    return res.status(400).json({ ok: false, error: 'Valid guestIds and status required.' });
  }
  const all = await getAllData();
  const today = new Date().toISOString().slice(0, 10);
  const updated = all.Guests_Master.map((g) =>
    ids.has(String(g.Guest_ID))
      ? { ...g, Card_Status: newStatus, Sent_Date: newStatus !== 'Pending' ? g.Sent_Date || today : '' }
      : g
  );
  await replaceCollection('Guests_Master', updated);
  broadcastChange('guests');
  res.json({
    ok: true,
    updatedCount: ids.size,
    data: filterDataForRole({ ...all, Guests_Master: updated }, sanitizeUser(user)),
  });
}));

/* -------------------------------------------------------------------------- */
/* VEHICLE AUTO-ALLOCATION, ATTENDANCE, PAYMENTS & TASKS UTILITIES            */
/* -------------------------------------------------------------------------- */

app.post('/api/vehicles/auto-allocate', asyncRoute(async (req, res) => {
  const user = await resolveUser(req);
  if (!user) return res.status(401).json({ ok: false, error: 'Authentication required.' });
  if (!canWriteCollection(user, 'vehicles')) return res.status(403).json({ ok: false, error: 'Permission denied.' });

  const all = await getAllData();
  const alloc = recalcVehiclesAndAutoAssign(all.Baraat_Vehicles, all.Guests_Master, Boolean(req.body?.rebalanceAuto));
  await Promise.all([
    replaceCollection('Guests_Master', alloc.guests),
    replaceCollection('Baraat_Vehicles', alloc.vehicles),
  ]);
  broadcastChange('vehicles');
  res.json({
    ok: true,
    stats: alloc.stats,
    data: filterDataForRole({ ...all, Guests_Master: alloc.guests, Baraat_Vehicles: alloc.vehicles }, sanitizeUser(user)),
  });
}));

app.post('/api/attendance', asyncRoute(async (req, res) => {
  const user = await resolveUser(req);
  if (!user) return res.status(401).json({ ok: false, error: 'Authentication required.' });
  if (!canWriteCollection(user, 'vehicles') && !canWriteCollection(user, 'guests')) {
    return res.status(403).json({ ok: false, error: 'Permission denied.' });
  }
  const { guestId, present } = req.body || {};
  if (!guestId) return res.status(400).json({ ok: false, error: 'guestId required.' });
  const attendance = await saveAttendance(guestId, Boolean(present));
  broadcastChange('attendance');
  res.json({ ok: true, attendance });
}));

app.post('/api/vendors/:id/payment', asyncRoute(async (req, res) => {
  const user = await resolveUser(req);
  if (!user) return res.status(401).json({ ok: false, error: 'Authentication required.' });
  if (user.Role !== 'Admin') return res.status(403).json({ ok: false, error: 'Admin access required.' });

  const amount = Math.max(0, Number(req.body?.amount) || 0);
  if (amount <= 0) return res.status(400).json({ ok: false, error: 'Payment amount must be greater than 0.' });

  const all = await getAllData();
  const existing = all.Vendors_Budget.find((v) => String(v.Vendor_ID) === String(req.params.id));
  if (!existing) return res.status(404).json({ ok: false, error: 'Vendor not found.' });

  const entry = {
    id: generateId('PAY'),
    amount,
    note: String(req.body?.note || '').trim(),
    date: req.body?.date || new Date().toISOString().slice(0, 10),
  };
  const updated = prepareVendor(
    {
      Advance_Paid: (Number(existing.Advance_Paid) || 0) + amount,
      Payment_Log: [...(Array.isArray(existing.Payment_Log) ? existing.Payment_Log : []), entry],
    },
    existing
  );
  await saveCollectionRow('Vendors_Budget', updated);
  broadcastChange('vendors');
  const nextAll = await getAllData();
  res.json({ ok: true, row: updated, data: filterDataForRole(nextAll, sanitizeUser(user)) });
}));

app.post('/api/tasks/clear-done', asyncRoute(async (req, res) => {
  const user = await resolveUser(req);
  if (!user) return res.status(401).json({ ok: false, error: 'Authentication required.' });
  if (user.Role !== 'Admin') return res.status(403).json({ ok: false, error: 'Admin access required.' });

  const all = await getAllData();
  const remaining = all.Tasks_Dispatch.filter((t) => t.Dispatch_Status !== 'Done');
  const removedCount = all.Tasks_Dispatch.length - remaining.length;
  await replaceCollection('Tasks_Dispatch', remaining);
  broadcastChange('tasks');
  res.json({
    ok: true,
    removedCount,
    data: filterDataForRole({ ...all, Tasks_Dispatch: remaining }, sanitizeUser(user)),
  });
}));

/* -------------------------------------------------------------------------- */
/* GOOGLE CLOUD STORAGE PHOTO UPLOAD                                          */
/* -------------------------------------------------------------------------- */

app.post('/api/photos/upload', upload.array('photos', 10), asyncRoute(async (req, res) => {
  const user = await resolveUser(req);
  const all = await getAllData();
  if (!user && !all.config.allowGuestPhotoUpload) {
    return res.status(403).json({ ok: false, error: 'Guest photo uploads are disabled.' });
  }
  const files = req.files || [];
  if (files.length === 0) {
    return res.status(400).json({ ok: false, error: 'No image files uploaded.' });
  }
  const uploaderName = String(req.body?.uploaderName || user?.Name || 'Guest').trim();
  const eventTag = ['Baraat', 'Reception', 'General'].includes(req.body?.eventTag) ? req.body.eventTag : 'General';

  const saved = [];
  for (const file of files) {
    if (!String(file.mimetype || '').startsWith('image/')) continue;
    const stored = await uploadPhotoBuffer({
      buffer: file.buffer,
      mimeType: file.mimetype,
      originalName: file.originalname,
      eventTag,
    });
    const photoObj = {
      Photo_ID: generateId('PHT'),
      Uploader_Name: uploaderName,
      Event_Tag: eventTag,
      File_Name: stored.fileName,
      Drive_URL: stored.url,
      Object_Key: stored.objectKey,
      Uploaded_At: new Date().toISOString(),
    };
    await saveCollectionRow('Photos_Log', photoObj);
    saved.push(photoObj);
  }
  broadcastChange('photos');
  res.status(201).json({ ok: true, photos: saved, photo: saved[0] });
}));

app.delete('/api/photos/:id', asyncRoute(async (req, res) => {
  const user = await resolveUser(req);
  if (!user || user.Role !== 'Admin') return res.status(403).json({ ok: false, error: 'Admin access required.' });
  const all = await getAllData();
  const target = all.Photos_Log.find((p) => String(p.Photo_ID) === String(req.params.id));
  if (!target) return res.status(404).json({ ok: false, error: 'Photo not found.' });
  await deletePhotoObject(target.Object_Key);
  await deleteCollectionRow('Photos_Log', target.Photo_ID);
  broadcastChange('photos');
  const nextAll = await getAllData();
  res.json({ ok: true, deletedId: target.Photo_ID, data: filterDataForRole(nextAll, sanitizeUser(user)) });
}));

/* -------------------------------------------------------------------------- */
/* SETTINGS & FULL JSON BACKUP                                                */
/* -------------------------------------------------------------------------- */

app.put('/api/config', asyncRoute(async (req, res) => {
  const user = await resolveUser(req);
  if (!user || user.Role !== 'Admin') return res.status(403).json({ ok: false, error: 'Admin access required.' });
  const merged = await saveConfig(req.body?.config || req.body || {});
  broadcastChange('config');
  res.json({ ok: true, config: merged });
}));

app.get('/api/backup', asyncRoute(async (req, res) => {
  const user = await resolveUser(req);
  if (!user || user.Role !== 'Admin') return res.status(403).json({ ok: false, error: 'Admin access required.' });
  const all = await getAllData();
  const safeBackup = {
    exportedAt: new Date().toISOString(),
    version: '2.0.0',
    ...all,
    Users_Roles: (all.Users_Roles || []).map(sanitizeUser),
  };
  res.setHeader('Content-Disposition', `attachment; filename="wedding-backup-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json(safeBackup);
}));

/* -------------------------------------------------------------------------- */
/* GENERIC CRUD FOR ALL COLLECTIONS                                           */
/* -------------------------------------------------------------------------- */

app.post('/api/:collection', asyncRoute(async (req, res) => {
  const slug = req.params.collection;
  const tab = TAB_BY_SLUG[slug];
  if (!tab || slug === 'photos') return res.status(404).json({ ok: false, error: 'Unknown endpoint.' });

  const user = await resolveUser(req);
  if (!user) return res.status(401).json({ ok: false, error: 'Authentication required.' });
  if (!canWriteCollection(user, slug)) return res.status(403).json({ ok: false, error: 'Permission denied.' });

  const all = await getAllData();
  const body = req.body || {};
  let row;
  if (tab === 'Guests_Master') row = prepareGuest(body);
  else if (tab === 'Baraat_Vehicles') row = prepareVehicle(body);
  else if (tab === 'Tasks_Dispatch') row = prepareTask(body);
  else if (tab === 'Vendors_Budget') row = prepareVendor(body);
  else if (tab === 'Run_Sheet') row = prepareRunSheetItem(body);
  else if (tab === 'Users_Roles') {
    const pinRaw = String(body.PIN || '').trim();
    if (!pinRaw) return res.status(400).json({ ok: false, error: 'PIN is required for new users.' });
    row = {
      User_ID: body.User_ID || generateId('USR'),
      Name: String(body.Name || '').trim(),
      Phone: normalizePhone(body.Phone),
      PIN: hashPin(pinRaw),
      Role: ROLE_DEFAULT_SECTIONS[body.Role] ? body.Role : 'View_Only',
      Can_Edit: normalizeYesNo(body.Can_Edit, body.Role === 'Admin' ? 'YES' : 'NO'),
      Assigned_Sections: body.Assigned_Sections || ROLE_DEFAULT_SECTIONS[body.Role] || 'dashboard',
    };
  }

  if (tab === 'Guests_Master' || tab === 'Baraat_Vehicles') {
    const nextGuests = tab === 'Guests_Master' ? [...all.Guests_Master, row] : all.Guests_Master;
    const nextVehicles = tab === 'Baraat_Vehicles' ? [...all.Baraat_Vehicles, row] : all.Baraat_Vehicles;
    const alloc = recalcVehiclesAndAutoAssign(nextVehicles, nextGuests, false);
    await Promise.all([
      replaceCollection('Guests_Master', alloc.guests),
      replaceCollection('Baraat_Vehicles', alloc.vehicles),
    ]);
  } else {
    await saveCollectionRow(tab, row);
  }

  broadcastChange(slug);
  const nextAll = await getAllData();
  res.status(201).json({
    ok: true,
    row: tab === 'Users_Roles' ? sanitizeUser(row) : row,
    data: filterDataForRole(nextAll, sanitizeUser(user)),
  });
}));

app.put('/api/:collection/:id', asyncRoute(async (req, res) => {
  const slug = req.params.collection;
  const tab = TAB_BY_SLUG[slug];
  if (!tab || slug === 'photos') return res.status(404).json({ ok: false, error: 'Unknown endpoint.' });

  const user = await resolveUser(req);
  if (!user) return res.status(401).json({ ok: false, error: 'Authentication required.' });
  if (!canWriteCollection(user, slug)) return res.status(403).json({ ok: false, error: 'Permission denied.' });

  const pk = PK_BY_TAB[tab];
  const id = req.params.id;
  const all = await getAllData();
  const existing = (all[tab] || []).find((r) => String(r[pk]) === String(id));
  if (!existing) return res.status(404).json({ ok: false, error: 'Record not found.' });

  const body = req.body || {};
  let updated;
  if (tab === 'Guests_Master') updated = prepareGuest({ ...body, [pk]: id }, existing);
  else if (tab === 'Baraat_Vehicles') updated = prepareVehicle({ ...body, [pk]: id }, existing);
  else if (tab === 'Tasks_Dispatch') updated = prepareTask({ ...body, [pk]: id }, existing);
  else if (tab === 'Vendors_Budget') updated = prepareVendor({ ...body, [pk]: id }, existing);
  else if (tab === 'Run_Sheet') updated = prepareRunSheetItem({ ...body, [pk]: id }, existing);
  else if (tab === 'Users_Roles') {
    const newPin = String(body.PIN || '').trim();
    updated = {
      ...existing,
      Name: body.Name !== undefined ? String(body.Name).trim() : existing.Name,
      Phone: body.Phone !== undefined ? normalizePhone(body.Phone) : existing.Phone,
      PIN: newPin ? hashPin(newPin) : existing.PIN,
      Role: body.Role && ROLE_DEFAULT_SECTIONS[body.Role] ? body.Role : existing.Role,
      Can_Edit: body.Can_Edit !== undefined ? normalizeYesNo(body.Can_Edit, existing.Can_Edit) : existing.Can_Edit,
      Assigned_Sections: body.Assigned_Sections || existing.Assigned_Sections,
      [pk]: id,
    };
  }

  if (tab === 'Guests_Master' || tab === 'Baraat_Vehicles') {
    const nextGuests = tab === 'Guests_Master'
      ? all.Guests_Master.map((r) => (String(r[pk]) === String(id) ? updated : r))
      : all.Guests_Master;
    const nextVehicles = tab === 'Baraat_Vehicles'
      ? all.Baraat_Vehicles.map((r) => (String(r[pk]) === String(id) ? updated : r))
      : all.Baraat_Vehicles;
    const alloc = recalcVehiclesAndAutoAssign(nextVehicles, nextGuests, false);
    await Promise.all([
      replaceCollection('Guests_Master', alloc.guests),
      replaceCollection('Baraat_Vehicles', alloc.vehicles),
    ]);
  } else {
    await saveCollectionRow(tab, updated);
  }

  broadcastChange(slug);
  const nextAll = await getAllData();
  res.json({
    ok: true,
    row: tab === 'Users_Roles' ? sanitizeUser(updated) : updated,
    data: filterDataForRole(nextAll, sanitizeUser(user)),
  });
}));

app.delete('/api/:collection/:id', asyncRoute(async (req, res) => {
  const slug = req.params.collection;
  const tab = TAB_BY_SLUG[slug];
  if (!tab || slug === 'photos') return res.status(404).json({ ok: false, error: 'Unknown endpoint.' });

  const user = await resolveUser(req);
  if (!user) return res.status(401).json({ ok: false, error: 'Authentication required.' });
  if (!canWriteCollection(user, slug)) return res.status(403).json({ ok: false, error: 'Permission denied.' });

  const pk = PK_BY_TAB[tab];
  const id = req.params.id;
  const all = await getAllData();

  if (tab === 'Guests_Master' || tab === 'Baraat_Vehicles') {
    const nextGuests = tab === 'Guests_Master'
      ? all.Guests_Master.filter((r) => String(r[pk]) !== String(id))
      : all.Guests_Master;
    const nextVehicles = tab === 'Baraat_Vehicles'
      ? all.Baraat_Vehicles.filter((r) => String(r[pk]) !== String(id))
      : all.Baraat_Vehicles;
    const alloc = recalcVehiclesAndAutoAssign(nextVehicles, nextGuests, false);
    await Promise.all([
      replaceCollection('Guests_Master', alloc.guests),
      replaceCollection('Baraat_Vehicles', alloc.vehicles),
    ]);
  } else {
    await deleteCollectionRow(tab, id);
  }

  broadcastChange(slug);
  const nextAll = await getAllData();
  res.json({
    ok: true,
    deletedId: id,
    data: filterDataForRole(nextAll, sanitizeUser(user)),
  });
}));

/* -------------------------------------------------------------------------- */
/* LOCAL UPLOADS (DEV ONLY) & SPA STATIC SERVING                              */
/* -------------------------------------------------------------------------- */

if (mediaMode === 'local') {
  app.use('/uploads', express.static(LOCAL_UPLOADS_DIR));
}

if (fs.existsSync(DIST_DIR)) {
  app.use(
    '/assets',
    express.static(path.join(DIST_DIR, 'assets'), { immutable: true, maxAge: '1y' })
  );
  app.use(
    express.static(DIST_DIR, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    })
  );
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

// Error handler
app.use((err, _req, res, _next) => {
  console.error('[server error]', err);
  res.status(err.status || 500).json({ ok: false, error: err.message || 'Internal server error' });
});

// Boot & graceful shutdown (Cloud Run sends SIGTERM)
let server;
(async () => {
  try {
    await ensureSeeded();
    server = app.listen(PORT, '0.0.0.0', () => {
      console.log(
        `[wedding-manager] Cloud Run server listening on :${PORT} | storage=${storageMode} | media=${mediaMode} | requireLogin=${REQUIRE_LOGIN}`
      );
    });
  } catch (err) {
    console.error('[startup failed]', err);
    process.exit(1);
  }
})();

function shutdown(signal) {
  console.log(`[wedding-manager] Received ${signal}, shutting down gracefully...`);
  if (server) {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 8000).unref();
  } else {
    process.exit(0);
  }
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
