import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_WEDDING_CONFIG } from '../config/constants';
import {
  apiAddRow,
  apiAutoAllocate,
  apiDeleteRow,
  apiGetAll,
  apiGetPublicConfig,
  apiLogin,
  apiSaveAttendance,
  apiSaveConfig,
  apiUpdateRow,
  apiUploadPhoto,
  getAppsScriptUrl,
  isLiveMode,
} from '../lib/api';
import { canUserEdit, generateId, getAllowedSections } from '../lib/logic';

const SESSION_KEY = 'wm_auth_session_v2';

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
  const [auth, setAuth] = useState(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState(null);
  const [data, setData] = useState(EMPTY_DATA);
  const [config, setConfig] = useState(DEFAULT_WEDDING_CONFIG);
  const [attendance, setAttendance] = useState({});
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [live, setLive] = useState(isLiveMode());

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

  const refreshData = useCallback(
    async (silent = false) => {
      if (!auth || !isLiveMode()) return;
      if (!silent) setSyncing(true);
      try {
        const res = await apiGetAll(auth);
        setUser(res.user);
        setData({ ...EMPTY_DATA, ...(res.data || {}) });
        if (res.config) setConfig({ ...DEFAULT_WEDDING_CONFIG, ...res.config });
        if (res.attendance) setAttendance(res.attendance);
        setLive(true);
      } catch (err) {
        if (!silent) notify(err.message || 'Failed to sync with Google Sheets.', 'error');
        if (err.message && err.message.toLowerCase().includes('session')) {
          setAuth(null);
          setUser(null);
          localStorage.removeItem(SESSION_KEY);
          sessionStorage.removeItem(SESSION_KEY);
        }
      } finally {
        if (!silent) setSyncing(false);
      }
    },
    [auth, notify]
  );

  // Restore session or load public config from Google Sheets on boot
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (!isLiveMode()) {
          setLive(false);
          return;
        }
        if (auth) {
          const res = await apiGetAll(auth);
          if (!active) return;
          setUser(res.user);
          setData({ ...EMPTY_DATA, ...(res.data || {}) });
          if (res.config) setConfig({ ...DEFAULT_WEDDING_CONFIG, ...res.config });
          if (res.attendance) setAttendance(res.attendance);
          setLive(true);
        } else {
          const pub = await apiGetPublicConfig();
          if (!active) return;
          if (pub.config) setConfig({ ...DEFAULT_WEDDING_CONFIG, ...pub.config });
        }
      } catch {
        if (!active) return;
        setAuth(null);
        setUser(null);
        localStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(SESSION_KEY);
      } finally {
        if (active) setInitializing(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (phone, pin, remember = true) => {
      setLoading(true);
      try {
        const res = await apiLogin(phone, pin);
        const sessionObj = { phone: res.user.Phone, pin: String(pin).trim() };
        setAuth(sessionObj);
        setUser(res.user);
        setData({ ...EMPTY_DATA, ...(res.data || {}) });
        if (res.config) setConfig({ ...DEFAULT_WEDDING_CONFIG, ...res.config });
        if (res.attendance) setAttendance(res.attendance);
        setLive(true);
        if (remember) {
          localStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
        } else {
          sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
        }
        notify(`Welcome, ${res.user.Name}!`);
        return true;
      } catch (err) {
        notify(err.message || 'Login failed.', 'error');
        return false;
      } finally {
        setLoading(false);
      }
    },
    [notify]
  );

  const logout = useCallback(() => {
    setAuth(null);
    setUser(null);
    setData(EMPTY_DATA);
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    notify('Signed out.', 'info');
  }, [notify]);

  const addRow = useCallback(
    async (sheet, row, successMsg) => {
      setSyncing(true);
      try {
        const res = await apiAddRow(auth, sheet, row);
        if (res.data) setData({ ...EMPTY_DATA, ...res.data });
        notify(successMsg || 'Saved to Google Sheet.');
        return res;
      } catch (err) {
        notify(err.message || 'Could not add record.', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [auth, notify]
  );

  const updateRow = useCallback(
    async (sheet, id, row, successMsg) => {
      setSyncing(true);
      try {
        const res = await apiUpdateRow(auth, sheet, id, row);
        if (res.data) setData({ ...EMPTY_DATA, ...res.data });
        if (successMsg !== null) notify(successMsg || 'Updated in Google Sheet.');
        return res;
      } catch (err) {
        notify(err.message || 'Could not update record.', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [auth, notify]
  );

  const deleteRow = useCallback(
    async (sheet, id, successMsg) => {
      setSyncing(true);
      try {
        const res = await apiDeleteRow(auth, sheet, id);
        if (res.data) setData({ ...EMPTY_DATA, ...res.data });
        notify(successMsg || 'Deleted from Google Sheet.', 'info');
        return res;
      } catch (err) {
        notify(err.message || 'Could not delete record.', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [auth, notify]
  );

  const runAutoAllocate = useCallback(
    async (rebalanceAuto = false) => {
      setSyncing(true);
      try {
        const res = await apiAutoAllocate(auth, rebalanceAuto);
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
    [auth, notify]
  );

  const uploadPhoto = useCallback(
    async (payload) => {
      setSyncing(true);
      try {
        const res = await apiUploadPhoto(auth, payload);
        if (res.photo) {
          setData((prev) => ({
            ...prev,
            Photos_Log: [res.photo, ...(prev.Photos_Log || [])],
          }));
        }
        notify('Photo uploaded to Google Drive!');
        return res;
      } catch (err) {
        notify(err.message || 'Photo upload failed.', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [auth, notify]
  );

  const saveConfig = useCallback(
    async (partial) => {
      setSyncing(true);
      try {
        const res = await apiSaveConfig(auth, partial);
        setConfig({ ...DEFAULT_WEDDING_CONFIG, ...res.config });
        notify('Wedding settings saved to Google Sheet.');
        return res;
      } catch (err) {
        notify(err.message || 'Failed to save settings.', 'error');
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [auth, notify]
  );

  const toggleAttendance = useCallback(
    async (guestId, present) => {
      setAttendance((prev) => ({ ...prev, [String(guestId)]: present }));
      try {
        await apiSaveAttendance(auth, guestId, present);
      } catch (err) {
        notify(err.message || 'Failed to update attendance.', 'error');
      }
    },
    [auth, notify]
  );

  const allowedSections = getAllowedSections(user);
  const canEdit = canUserEdit(user);

  return (
    <AppContext.Provider
      value={{
        auth,
        user,
        data,
        config,
        attendance,
        loading,
        initializing,
        syncing,
        live,
        appsScriptUrl: getAppsScriptUrl(),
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
        runAutoAllocate,
        uploadPhoto,
        saveConfig,
        toggleAttendance,
        setLive,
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
