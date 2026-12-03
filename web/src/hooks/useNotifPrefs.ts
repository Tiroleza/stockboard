import { useState, useEffect, useCallback } from 'react';

export interface NotifPrefs {
  emailEnabled: boolean;
  emailLoginAlert: boolean;
  emailMarginAlert: boolean;
  emailSyncFailure: boolean;
  emailReconciliation: boolean;
  emailNewOrders: boolean;
  panelMarginAlert: boolean;
  panelSyncDone: boolean;
  panelReconciliation: boolean;
}

const STORAGE_KEY = 'stockboard-notif-prefs';

const DEFAULTS: NotifPrefs = {
  emailEnabled: false,
  emailLoginAlert: true,
  emailMarginAlert: true,
  emailSyncFailure: true,
  emailReconciliation: false,
  emailNewOrders: false,
  panelMarginAlert: true,
  panelSyncDone: true,
  panelReconciliation: true,
};

function load(): NotifPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return DEFAULTS;
  }
}

function save(prefs: NotifPrefs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
  } catch { /* Preferences remain in memory if storage is unavailable. */ }
}

export function useNotifPrefs() {
  const [prefs, setPrefsState] = useState<NotifPrefs>(load);

  // Sync across components in the same tab via storage event
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key === STORAGE_KEY) setPrefsState(load());
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setPrefs = useCallback((update: Partial<NotifPrefs>) => {
    setPrefsState((prev) => {
      const next = { ...prev, ...update };
      save(next);
      return next;
    });
  }, []);

  return { prefs, setPrefs };
}
