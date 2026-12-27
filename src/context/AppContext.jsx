import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_WEDDING_CONFIG, ROLE_META } from '../config/constants';
import {
  apiAddRow,
  apiAutoAllocate,
  apiBootstrap,
  apiBulkImportGuests,
  apiBulkUpdateCardStatus,
  apiClearDoneTasks,
  apiDeleteRow,
  apiGetPublicConfig,
  apiLogin,
  apiRecordVendorPayment,
  apiSaveAttendance,
  apiSaveConfig,
  apiUpdateRow,
  apiUploadPhotos,
  clearToken,
  getApiBase,
  getToken,
  saveToken,
  subscribeLiveEvents,
} from '../lib/api';
import { canUserEdit, generateId, getAllowedSections } from '../lib/logic';

const OPEN_USER = {
  User_ID: 'OPEN',
  Name: 'Open Access',
  Phone: '',
  Role: 'Admin',
  Can_Edit: 'YES',
  Assigned_Sections: ROLE_META.Admin.defaultSections.join(','),
};

const EMPTY_DATA = {
  Users_Roles: [],
  Guests_Master: [],
  Baraat_Vehicles: [],
  Tasks_Dispatch: [],
  Vendors_Budget: [],
  Photos_Log: [],
  Run_Sheet: [],
};

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState(OPEN_USER);
  const [authToken, setAuthToken] = useState(getToken());
  const [data, setData] = useState(EMPTY_DATA);
  const [config, setConfig] = useState(DEFAULT_WEDDING_CONFIG);
  const [attendance, setAttendance] = useState({});
  const [cloudMeta, setCloudMeta] = useState({ storageMode: 'local', mediaMode: 'local', requireLogin: false });
  const [sseConnected, setSseConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [toasts, setToasts] = useState([]);

  const notify = useCallback((message, type = 'success') => {
    const id = generateId('T');
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const applyBootstrap = useCallback((res) => {
    if (res.user) setUser(res.user);
    if (res.data) setData({ ...EMPTY_DATA, ...res.data });
    if (res.config) setConfig({ ...DEFAULT_WEDDING_CONFIG, ...res.config });
    if (res.attendance) setAttendance(res.attendance);
    if (res.meta) setCloudMeta(res.meta);
  }, []);

  const refreshData = useCallback(
    async (silent = false) => {
      if (!silent) setSyncing(true);
      try {
        const res = await apiBootstrap();
        applyBootstrap(res);
      } catch (err) {
        if (err.status === 401) {
          clearToken();
          setAuthToken('');
          setUser(null);
          try {
            const pub = await apiGetPublicConfig();
            if (pub.config) setConfig({ ...DEFAULT_WEDDING_CONFIG, ...pub.config });
            if (pub.meta) setCloudMeta(pub.meta);
          } catch {
            // ignore
          }
        } else if (!silent) {
          notify(err.message || 'Could not reach Cloud Run API.', 'error');
        }
      } finally {
        if (!silent) setSyncing(false);
      }
    },
    [applyBootstrap, notify]
  );

  // Initial load from Google Cloud Run backend
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiBootstrap();
        if (active) applyBootstrap(res);
      } catch (err) {
        if (!active) return;
        if (err.status === 401) {
          clearToken();
          setAuthToken('');
          setUser(null);
          try {
            const pub = await apiGetPublicConfig();
            if (active && pub.config) setConfig({ ...DEFAULT_WEDDING_CONFIG, ...pub.config });
            if (active && pub.meta) setCloudMeta(pub.meta);
          } catch {
            // ignore
          }
        } else {
          notify('Backend offline — start server with npm start.', 'warning');
          setUser(OPEN_USER);
        }
      } finally {
        if (active) setInitializing(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Real-time Server-Sent Events subscription for instant multi-device sync
  useEffect(() => {
    if (initializing) return undefined;
    const unsubscribe = subscribeLiveEvents(
      () => {
        refreshData(true);
      },
      (connected) => setSseConnected(connected)
    );
    return unsubscribe;
  }, [initializing, refreshData]);

  const login = useCallback(
    async (phone, pin, remember = true) => {
      setLoading(true);
      try {
        const res = await apiLogin(phone, pin);
        saveToken(res.token, remember);
        setAuthToken(res.token);
        applyBootstrap(res);
        notify(`Welcome, ${res.user.Name}!`);
        return true;
      } catch (err) {
        notify(err.message || 'Login failed.', 'error');
        return false;
      } finally {
        setLoading(false);
      }
    },
    [applyBootstrap, notify]
  );

  const logout = useCallback(() => {
    clearToken();
    setAuthToken('');
    if (cloudMeta.requireLogin) {
      setUser(null);
      setData(EMPTY_DATA);
      notify('Signed out.', 'info');
    } else {
      setUser(OPEN_USER);
      refreshData(true);
      notify('Switched back to Open Access mode.', 'info');
    }
  }, [cloudMeta.requireLogin, notify, refreshData]);

  const addRow = useCallback(
    async (sheet, row, successMsg) => {
      setSyncing(true);
      try {
        const res = await apiAddRow(sheet, row);
        if (res.data) setData({ ...EMPTY_DATA, ...res.data });
        notify(successMsg || 'Saved to Google Cloud.');
        return res;
      } catch (err) {
        notify(err.message || 'Could not add record.', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [notify]
  );

  const updateRow = useCallback(
    async (sheet, id, row, successMsg) => {
      setSyncing(true);
      try {
        const res = await apiUpdateRow(sheet, id, row);
        if (res.data) setData({ ...EMPTY_DATA, ...res.data });
        if (successMsg !== null) notify(successMsg || 'Updated & synced live.');
        return res;
      } catch (err) {
        notify(err.message || 'Could not update record.', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [notify]
  );

  const deleteRow = useCallback(
    async (sheet, id, successMsg) => {
      setSyncing(true);
      try {
        const res = await apiDeleteRow(sheet, id);
        if (res.data) setData({ ...EMPTY_DATA, ...res.data });
        notify(successMsg || 'Deleted.', 'info');
        return res;
      } catch (err) {
        notify(err.message || 'Could not delete record.', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [notify]
  );

  const bulkImportGuests = useCallback(
    async (guests, skipDuplicates = true) => {
      setSyncing(true);
      try {
        const res = await apiBulkImportGuests(guests, skipDuplicates);
        if (res.data) setData({ ...EMPTY_DATA, ...res.data });
        notify(
          `Imported ${res.imported} guests${res.skippedDuplicates ? ` (${res.skippedDuplicates} duplicates skipped)` : ''}!`
        );
        return res;
      } catch (err) {
        notify(err.message || 'CSV import failed.', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [notify]
  );

  const bulkUpdateCardStatus = useCallback(
    async (guestIds, status) => {
      setSyncing(true);
      try {
        const res = await apiBulkUpdateCardStatus(guestIds, status);
        if (res.data) setData({ ...EMPTY_DATA, ...res.data });
        notify(`Marked ${res.updatedCount} cards as ${status}.`);
        return res;
      } catch (err) {
        notify(err.message || 'Bulk update failed.', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [notify]
  );

  const runAutoAllocate = useCallback(
    async (rebalanceAuto = false) => {
      setSyncing(true);
      try {
        const res = await apiAutoAllocate(rebalanceAuto);
        if (res.data) setData({ ...EMPTY_DATA, ...res.data });
        const stats = res.stats || { assigned: 0, unassigned: 0 };
        notify(
          `Allocation updated: ${stats.assigned} assigned, ${stats.unassigned} unassigned. MANUAL seats kept intact.`,
          stats.unassigned > 0 ? 'warning' : 'success'
        );
        return res;
      } catch (err) {
        notify(err.message || 'Auto allocation failed.', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [notify]
  );

  const uploadPhotos = useCallback(
    async (files, meta) => {
      setSyncing(true);
      try {
        const res = await apiUploadPhotos(files, meta);
        if (res.photos?.length) {
          setData((prev) => ({
            ...prev,
            Photos_Log: [...res.photos, ...(prev.Photos_Log || [])],
          }));
        }
        notify(
          `${res.photos?.length || 1} photo(s) uploaded to ${
            cloudMeta.mediaMode === 'gcs' ? 'Google Cloud Storage' : 'server storage'
          }!`
        );
        return res;
      } catch (err) {
        notify(err.message || 'Photo upload failed.', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [cloudMeta.mediaMode, notify]
  );

  const recordVendorPayment = useCallback(
    async (vendorId, payment) => {
      setSyncing(true);
      try {
        const res = await apiRecordVendorPayment(vendorId, payment);
        if (res.data) setData({ ...EMPTY_DATA, ...res.data });
        notify(`Payment of ₹${payment.amount} recorded!`);
        return res;
      } catch (err) {
        notify(err.message || 'Could not record payment.', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [notify]
  );

  const clearDoneTasks = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await apiClearDoneTasks();
      if (res.data) setData({ ...EMPTY_DATA, ...res.data });
      notify(`Cleared ${res.removedCount || 0} completed task(s).`, 'info');
      return res;
    } catch (err) {
      notify(err.message || 'Could not clear tasks.', 'error');
      throw err;
    } finally {
      setSyncing(false);
    }
  }, [notify]);

  const saveConfig = useCallback(
    async (partial) => {
      setSyncing(true);
      try {
        const res = await apiSaveConfig(partial);
        setConfig({ ...DEFAULT_WEDDING_CONFIG, ...res.config });
        notify('Wedding settings saved to Google Cloud.');
        return res;
      } catch (err) {
        notify(err.message || 'Failed to save settings.', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [notify]
  );

  const toggleAttendance = useCallback(
    async (guestId, present) => {
      setAttendance((prev) => ({ ...prev, [String(guestId)]: present }));
      try {
        await apiSaveAttendance(guestId, present);
      } catch (err) {
        notify(err.message || 'Failed to update attendance.', 'error');
      }
    },
    [notify]
  );

  const allowedSections = getAllowedSections(user);
  const canEdit = canUserEdit(user);

  return (
    <AppContext.Provider
      value={{
        auth: authToken,
        user,
        data,
        config,
        attendance,
        cloudMeta,
        sseConnected,
        live: sseConnected,
        apiBase: getApiBase(),
        loading,
        initializing,
        syncing,
        allowedSections,
        canEdit,
        toasts,
        notify,
        dismissToast,
        login,
        logout,
        refreshData,
        addRow,
        updateRow,
        deleteRow,
        bulkImportGuests,
        bulkUpdateCardStatus,
        runAutoAllocate,
        uploadPhotos,
        recordVendorPayment,
        clearDoneTasks,
        saveConfig,
        toggleAttendance,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
