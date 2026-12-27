import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Firestore } from '@google-cloud/firestore';
import {
  DEFAULT_CONFIG,
  DEFAULT_RUNSHEET,
  DEFAULT_VEHICLES,
  ROLE_DEFAULT_SECTIONS,
} from './domain.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_DB_FILE = path.resolve(__dirname, '../data/db.json');

const USE_FIRESTORE =
  process.env.STORAGE_MODE === 'firestore' ||
  Boolean(process.env.K_SERVICE) || // Automatically true inside Google Cloud Run!
  Boolean(process.env.FIRESTORE_PROJECT_ID);

export const storageMode = USE_FIRESTORE ? 'firestore' : 'local';

const COLLECTION_MAP = {
  Users_Roles: { fs: 'wm_users', pk: 'User_ID' },
  Guests_Master: { fs: 'wm_guests', pk: 'Guest_ID' },
  Baraat_Vehicles: { fs: 'wm_vehicles', pk: 'Vehicle_ID' },
  Tasks_Dispatch: { fs: 'wm_tasks', pk: 'Task_ID' },
  Vendors_Budget: { fs: 'wm_vendors', pk: 'Vendor_ID' },
  Photos_Log: { fs: 'wm_photos', pk: 'Photo_ID' },
  Run_Sheet: { fs: 'wm_runsheet', pk: 'Item_ID' },
};

let db = null;
if (USE_FIRESTORE) {
  db = new Firestore({
    projectId: process.env.FIRESTORE_PROJECT_ID || undefined,
    databaseId: process.env.FIRESTORE_DATABASE_ID || '(default)',
    ignoreUndefinedProperties: true,
  });
}

function emptyDb() {
  return {
    Users_Roles: [],
    Guests_Master: [],
    Baraat_Vehicles: [...DEFAULT_VEHICLES],
    Tasks_Dispatch: [],
    Vendors_Budget: [],
    Photos_Log: [],
    Run_Sheet: [...DEFAULT_RUNSHEET],
    config: { ...DEFAULT_CONFIG },
    attendance: {},
  };
}

function readLocalDb() {
  if (!fs.existsSync(LOCAL_DB_FILE)) {
    const initial = emptyDb();
    fs.mkdirSync(path.dirname(LOCAL_DB_FILE), { recursive: true });
    fs.writeFileSync(LOCAL_DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(LOCAL_DB_FILE, 'utf8'));
    return { ...emptyDb(), ...parsed, config: { ...DEFAULT_CONFIG, ...(parsed.config || {}) } };
  } catch {
    return emptyDb();
  }
}

function writeLocalDb(data) {
  fs.mkdirSync(path.dirname(LOCAL_DB_FILE), { recursive: true });
  const tmp = `${LOCAL_DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, LOCAL_DB_FILE);
}

/** Ensure default fleet (1 Dulha_Car + 9 Innovas) and starter Run_Sheet exist on first boot */
export async function ensureSeeded() {
  if (!USE_FIRESTORE) {
    readLocalDb();
    return;
  }
  const vSnap = await db.collection(COLLECTION_MAP.Baraat_Vehicles.fs).limit(1).get();
  if (vSnap.empty) {
    const batch = db.batch();
    DEFAULT_VEHICLES.forEach((v) => {
      batch.set(db.collection(COLLECTION_MAP.Baraat_Vehicles.fs).doc(v.Vehicle_ID), v);
    });
    await batch.commit();
  }
  const rSnap = await db.collection(COLLECTION_MAP.Run_Sheet.fs).limit(1).get();
  if (rSnap.empty) {
    const batch = db.batch();
    DEFAULT_RUNSHEET.forEach((r) => {
      batch.set(db.collection(COLLECTION_MAP.Run_Sheet.fs).doc(r.Item_ID), r);
    });
    await batch.commit();
  }
  const cfgRef = db.collection('wm_meta').doc('config');
  const cfgSnap = await cfgRef.get();
  if (!cfgSnap.exists) {
    await cfgRef.set({ ...DEFAULT_CONFIG });
  }
}

export async function getAllData() {
  if (!USE_FIRESTORE) {
    return readLocalDb();
  }
  const result = {};
  await Promise.all(
    Object.entries(COLLECTION_MAP).map(async ([tab, info]) => {
      const snap = await db.collection(info.fs).get();
      result[tab] = snap.docs.map((d) => ({ ...d.data() }));
    })
  );
  // Sort predictable ordering
  result.Baraat_Vehicles.sort((a, b) => {
    if (a.Vehicle_ID === 'Dulha_Car') return -1;
    if (b.Vehicle_ID === 'Dulha_Car') return 1;
    return String(a.Vehicle_ID).localeCompare(String(b.Vehicle_ID));
  });
  result.Photos_Log.sort((a, b) => String(b.Uploaded_At || '').localeCompare(String(a.Uploaded_At || '')));
  result.Tasks_Dispatch.sort((a, b) => String(b.Created_At || '').localeCompare(String(a.Created_At || '')));

  const [cfgSnap, attSnap] = await Promise.all([
    db.collection('wm_meta').doc('config').get(),
    db.collection('wm_meta').doc('attendance').get(),
  ]);
  result.config = { ...DEFAULT_CONFIG, ...(cfgSnap.exists ? cfgSnap.data() : {}) };
  result.attendance = attSnap.exists ? attSnap.data() : {};
  return result;
}

export async function saveCollectionRow(tab, rowObj) {
  const info = COLLECTION_MAP[tab];
  const id = String(rowObj[info.pk]);
  if (!USE_FIRESTORE) {
    const local = readLocalDb();
    const list = local[tab] || [];
    const idx = list.findIndex((r) => String(r[info.pk]) === id);
    if (idx >= 0) list[idx] = rowObj;
    else list.push(rowObj);
    local[tab] = list;
    writeLocalDb(local);
    return rowObj;
  }
  await db.collection(info.fs).doc(id).set(rowObj, { merge: false });
  return rowObj;
}

export async function replaceCollection(tab, rows) {
  const info = COLLECTION_MAP[tab];
  if (!USE_FIRESTORE) {
    const local = readLocalDb();
    local[tab] = rows;
    writeLocalDb(local);
    return;
  }
  const colRef = db.collection(info.fs);
  const existing = await colRef.get();
  const keepIds = new Set(rows.map((r) => String(r[info.pk])));

  // Commit in chunks of 400 (Firestore batch limit is 500)
  const ops = [];
  existing.docs.forEach((doc) => {
    if (!keepIds.has(doc.id)) ops.push({ type: 'delete', ref: doc.ref });
  });
  rows.forEach((r) => {
    ops.push({ type: 'set', ref: colRef.doc(String(r[info.pk])), data: r });
  });
  for (let i = 0; i < ops.length; i += 400) {
    const batch = db.batch();
    ops.slice(i, i + 400).forEach((op) => {
      if (op.type === 'delete') batch.delete(op.ref);
      else batch.set(op.ref, op.data);
    });
    await batch.commit();
  }
}

export async function deleteCollectionRow(tab, id) {
  const info = COLLECTION_MAP[tab];
  if (!USE_FIRESTORE) {
    const local = readLocalDb();
    local[tab] = (local[tab] || []).filter((r) => String(r[info.pk]) !== String(id));
    writeLocalDb(local);
    return;
  }
  await db.collection(info.fs).doc(String(id)).delete();
}

export async function saveConfig(partial) {
  if (!USE_FIRESTORE) {
    const local = readLocalDb();
    local.config = { ...DEFAULT_CONFIG, ...(local.config || {}), ...(partial || {}) };
    writeLocalDb(local);
    return local.config;
  }
  const ref = db.collection('wm_meta').doc('config');
  const snap = await ref.get();
  const merged = { ...DEFAULT_CONFIG, ...(snap.exists ? snap.data() : {}), ...(partial || {}) };
  await ref.set(merged);
  return merged;
}

export async function saveAttendance(guestId, present) {
  if (!USE_FIRESTORE) {
    const local = readLocalDb();
    local.attendance = { ...(local.attendance || {}), [String(guestId)]: Boolean(present) };
    writeLocalDb(local);
    return local.attendance;
  }
  const ref = db.collection('wm_meta').doc('attendance');
  const snap = await ref.get();
  const merged = { ...(snap.exists ? snap.data() : {}), [String(guestId)]: Boolean(present) };
  await ref.set(merged);
  return merged;
}

export { COLLECTION_MAP, ROLE_DEFAULT_SECTIONS };
