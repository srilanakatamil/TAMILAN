import { useEffect, useRef, useState } from 'react';
import type {
  AccessKeyRecord,
  AimbotPresetKey,
  ConsoleOption,
  OptionCategory,
  OptionSafetyTag,
  PortalResource,
  PortalSettings,
  PortalStore,
  ResourceTarget,
  ResourceType,
  ServerNode,
} from './types/portal';
import { createSeedOptions, createSeedStore } from './data/seedData';
import {
  applyUserOptionMode,
  applyUserOptionToggle,
  clampCustomAimbotPercent,
  clampHeadshotRate,
  extendKeyDuration,
  generateKeyCode,
  getAimbotState,
  getComputedKeyStatus,
  resetKeyDeviceLock,
  resolveOptionEnabled,
  validateAccessKeySignIn,
} from './utils/keyLogic';
import { ThemeToggle } from './components/ThemeToggle';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SignInView } from './components/SignInView';
import { UserConsoleView } from './components/UserConsoleView';
import { AdminLoginView } from './components/AdminLoginView';
import { AdminDashboardView, type AdminTab } from './components/AdminDashboardView';
import {
  getClientDeviceLabel,
  getOpenInChromeIntentUrl,
  isAndroidDevice,
  isRestrictedInAppBrowser,
} from './utils/androidCompat';
import {
  checkServerAdminSession,
  checkServerCustomerSession,
  readPersistentAsync,
  readPersistentSync,
  syncServerAdminSession,
  syncServerCustomerSession,
  writePersistentValue,
} from './utils/sessionPersist';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ADMIN_BOOTSTRAP_EMAIL, auth } from './firebase';
import {
  deleteAccessKeyFromFirestore,
  fetchAccessKeyByCodeFromFirestore,
  fetchAllAdminAccessKeysFromFirestore,
  fetchPublicPortalConfigFromFirestore,
  isVerifiedAdminUser,
  savePortalConfigToFirestore,
  signInAdminWithGoogle,
  signOutAdminGoogle,
  subscribePublicPortalConfig,
  upsertAccessKeyToFirestore,
} from './services/firestoreSync';

const STORAGE_KEY = 'tamilan_console_store_v2';
const ACTIVE_KEY_STORAGE = 'tamilan_saved_session_key_v1';
const ACTIVE_KEY_CODE_STORAGE = 'tamilan_saved_session_code_v1';
const ADMIN_SESSION_KEY = 'tamilan_admin_session_v1';
const THEME_KEY = 'tamilan_console_theme_v1';
const DEVICE_ID_KEY = 'tamilan_client_device_id_v1';

function readSavedAdminSession(settings: PortalSettings): boolean {
  try {
    const saved = readPersistentSync(ADMIN_SESSION_KEY);
    if (!saved) return false;
    return saved === `ok:${settings.adminUsername}` || saved.startsWith('ok:');
  } catch {
    return false;
  }
}

function saveAdminSession(username: string | null): void {
  try {
    if (username) {
      writePersistentValue(ADMIN_SESSION_KEY, `ok:${username}`);
      void syncServerAdminSession(username);
    } else {
      writePersistentValue(ADMIN_SESSION_KEY, null);
      void syncServerAdminSession(null);
    }
  } catch {
    // ignore storage errors
  }
}

function readSavedActiveKeyId(keys: AccessKeyRecord[]): string | null {
  try {
    const savedId = readPersistentSync(ACTIVE_KEY_STORAGE);
    const savedCode = readPersistentSync(ACTIVE_KEY_CODE_STORAGE);
    if (!savedId && !savedCode) return null;
    const match =
      (savedId ? keys.find((k) => k.id === savedId) : undefined) ??
      (savedCode
        ? keys.find((k) => k.key.trim().toUpperCase() === savedCode.trim().toUpperCase())
        : undefined);
    if (!match) return null;
    return getComputedKeyStatus(match) === 'active' ? match.id : null;
  } catch {
    return null;
  }
}

function saveActiveKeyId(keyId: string | null, keyCode?: string | null): void {
  try {
    if (keyId) {
      writePersistentValue(ACTIVE_KEY_STORAGE, keyId);
      if (keyCode) writePersistentValue(ACTIVE_KEY_CODE_STORAGE, keyCode);
      void syncServerCustomerSession(keyId, keyCode ?? undefined);
    } else {
      writePersistentValue(ACTIVE_KEY_STORAGE, null);
      writePersistentValue(ACTIVE_KEY_CODE_STORAGE, null);
      void syncServerCustomerSession(null);
    }
  } catch {
    // ignore storage errors
  }
}

type Screen = 'signin' | 'user_console' | 'admin_login' | 'admin_dashboard';
export type PortalMode = 'customer' | 'admin';

function loadInitialStore(): PortalStore {
  const seed = createSeedStore();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PortalStore>;
      if (parsed && parsed.settings && Array.isArray(parsed.keys) && Array.isArray(parsed.servers)) {
        return {
          settings: {
            ...seed.settings,
            ...parsed.settings,
            adminUsername:
              !parsed.settings.adminUsername || parsed.settings.adminUsername === 'admin'
                ? seed.settings.adminUsername
                : parsed.settings.adminUsername,
            adminPassword:
              !parsed.settings.adminPassword || parsed.settings.adminPassword === 'tamilan123'
                ? seed.settings.adminPassword
                : parsed.settings.adminPassword,
            happProfileName: parsed.settings.happProfileName || seed.settings.happProfileName,
            happSchemeTemplate:
              parsed.settings.happSchemeTemplate || seed.settings.happSchemeTemplate,
          },
          keys: parsed.keys,
          servers: parsed.servers,
          options:
            Array.isArray(parsed.options) && parsed.options.length > 0
              ? parsed.options
              : createSeedOptions(),
          resources: Array.isArray(parsed.resources) ? parsed.resources : [],
          activity: Array.isArray(parsed.activity) ? parsed.activity : seed.activity,
        };
      }
    }
  } catch {
    // fallback to seed store
  }
  return seed;
}

function getOrCreateClientDeviceId(): string {
  try {
    const existing = readPersistentSync(DEVICE_ID_KEY);
    if (existing) return existing;
    const next = `dev_web_${Math.random().toString(36).slice(2, 10)}`;
    writePersistentValue(DEVICE_ID_KEY, next);
    return next;
  } catch {
    return 'dev_web_session';
  }
}

function detectClientDeviceLabel(): string {
  return getClientDeviceLabel();
}

function detectClientOs(): 'Android' | 'iOS' {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  return 'Android';
}

export default function App({ portalMode = 'customer' }: { portalMode?: PortalMode }) {
  const [store, setStore] = useState<PortalStore>(() => loadInitialStore());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'dark';
  });

  const initialParams = new URLSearchParams(window.location.search);
  const autostartMode = initialParams.get('autostart');

  const [activeUserKeyId, setActiveUserKeyId] = useState<string | null>(() => {
    if (portalMode === 'admin') return null;
    if (autostartMode === '1') return 'key_vip_2026';
    return readSavedActiveKeyId(store.keys);
  });
  const [screen, setScreen] = useState<Screen>(() => {
    if (portalMode === 'admin') {
      if (autostartMode === 'admin' || readSavedAdminSession(store.settings)) {
        return 'admin_dashboard';
      }
      return 'admin_login';
    }
    if (autostartMode === '1') return 'user_console';
    return readSavedActiveKeyId(store.keys) ? 'user_console' : 'signin';
  });
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab>('overview');
  const [signInError, setSignInError] = useState<string | null>(null);
  const [adminLoginError, setAdminLoginError] = useState<string | null>(null);
  const [dismissedInAppBanner, setDismissedInAppBanner] = useState(false);
  const showInAppBrowserHelper =
    !dismissedInAppBanner && isRestrictedInAppBrowser() && isAndroidDevice();

  // Async 4-layer session auto-restore (IndexedDB + Server HttpOnly Cookie) so Admin & Customer
  // NEVER get cut/logged out even when mobile browsers clear localStorage!
  useEffect(() => {
    let cancelled = false;
    if (portalMode === 'admin') {
      if (screen === 'admin_dashboard') {
        // Reinforce server cookie & all layers silently while signed in
        saveAdminSession(store.settings.adminUsername);
        return;
      }
      void (async () => {
        const idbVal = await readPersistentAsync(ADMIN_SESSION_KEY);
        if (!cancelled && idbVal && idbVal.startsWith('ok:')) {
          saveAdminSession(store.settings.adminUsername);
          setScreen('admin_dashboard');
          return;
        }
        const srvUser = await checkServerAdminSession();
        if (!cancelled && srvUser) {
          saveAdminSession(srvUser);
          setScreen('admin_dashboard');
        }
      })();
    } else if (screen === 'signin') {
      void (async () => {
        const savedId = await readPersistentAsync(ACTIVE_KEY_STORAGE);
        const savedCode = await readPersistentAsync(ACTIVE_KEY_CODE_STORAGE);
        const srvSess = !savedId && !savedCode ? await checkServerCustomerSession() : null;
        const targetId = savedId || srvSess?.keyId || null;
        const targetCode = savedCode || srvSess?.keyCode || null;
        if (cancelled || (!targetId && !targetCode)) return;
        const match =
          (targetId ? store.keys.find((k) => k.id === targetId) : undefined) ??
          (targetCode
            ? store.keys.find(
                (k) => k.key.trim().toUpperCase() === targetCode.trim().toUpperCase()
              )
            : undefined);
        if (match && getComputedKeyStatus(match) === 'active') {
          saveActiveKeyId(match.id, match.key);
          setActiveUserKeyId(match.id);
          setScreen('user_console');
          return;
        }
        if (targetCode) {
          try {
            const remoteKey = await fetchAccessKeyByCodeFromFirestore(targetCode);
            if (!cancelled && remoteKey && getComputedKeyStatus(remoteKey) === 'active') {
              setStore((prev) => {
                const exists = prev.keys.some(
                  (k) => k.key.trim().toUpperCase() === remoteKey.key.trim().toUpperCase()
                );
                return {
                  ...prev,
                  keys: exists
                    ? prev.keys.map((k) =>
                        k.key.trim().toUpperCase() === remoteKey.key.trim().toUpperCase()
                          ? { ...k, ...remoteKey }
                          : k
                      )
                    : [remoteKey, ...prev.keys],
                };
              });
              saveActiveKeyId(remoteKey.id, remoteKey.key);
              setActiveUserKeyId(remoteKey.id);
              setScreen('user_console');
            }
          } catch {
            // fallback to signin screen
          }
        }
      })();
    }
    return () => {
      cancelled = true;
    };
  }, [portalMode, screen, store.keys, store.settings.adminUsername]);

  // Firebase Auth & Firestore Cloud Persistence State
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseAuthReady, setFirebaseAuthReady] = useState(false);
  const [firebaseSyncBusy, setFirebaseSyncBusy] = useState(false);
  const [firebaseSyncError, setFirebaseSyncError] = useState<string | null>(null);
  const adminFirestoreBootstrappedRef = useRef(false);
  const storeRef = useRef(store);
  storeRef.current = store;

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setFirebaseAuthReady(true);
    });
    return unsub;
  }, []);

  // Real-time Firestore public portal config sync (Customer + Admin)
  useEffect(() => {
    if (portalMode !== 'customer') return;
    let unsub: (() => void) | undefined;
    try {
      unsub = subscribePublicPortalConfig((snap) => {
        if (snap.updatedAtMs && snap.updatedAtMs <= lastServerSyncTsRef.current) return;
        if (snap.updatedAtMs) lastServerSyncTsRef.current = snap.updatedAtMs;
        setStore((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            ...snap.settings,
            adminUsername: prev.settings.adminUsername,
            adminPassword: prev.settings.adminPassword,
          },
          servers: snap.servers.length > 0 ? snap.servers : prev.servers,
          options: snap.options.length > 0 ? snap.options : prev.options,
          resources: snap.resources.length > 0 ? snap.resources : prev.resources ?? [],
        }));
      });
    } catch {
      // ignore if offline
    }
    return () => {
      if (unsub) unsub();
    };
  }, [portalMode]);

  const syncAdminWithFirestore = async () => {
    if (!isVerifiedAdminUser(auth.currentUser)) return;
    setFirebaseSyncBusy(true);
    setFirebaseSyncError(null);
    try {
      const [remoteKeys, remoteConfig] = await Promise.all([
        fetchAllAdminAccessKeysFromFirestore(),
        fetchPublicPortalConfigFromFirestore(),
      ]);

      const currentStore = storeRef.current;
      const byCode = new Map<string, AccessKeyRecord>();
      for (const rk of remoteKeys) {
        byCode.set(rk.key.trim().toUpperCase(), rk);
      }

      const localOnlyKeys: AccessKeyRecord[] = [];
      for (const lk of currentStore.keys) {
        const code = lk.key.trim().toUpperCase();
        if (!byCode.has(code)) {
          byCode.set(code, lk);
          localOnlyKeys.push(lk);
        }
      }

      const mergedKeys = Array.from(byCode.values()).sort((a, b) => b.createdAt - a.createdAt);

      // Push any locally created keys not yet in Firestore
      for (const lk of localOnlyKeys) {
        await upsertAccessKeyToFirestore(lk);
      }

      // Merge portal config (if Firestore already has newer config, keep it; otherwise seed Firestore)
      const useRemoteConfig =
        Boolean(remoteConfig) &&
        (remoteConfig?.updatedAtMs ?? 0) > (currentStore.settings.updatedAt ?? 0);

      const nextSettings: PortalSettings = useRemoteConfig && remoteConfig
        ? {
            ...currentStore.settings,
            ...remoteConfig.settings,
            adminUsername: currentStore.settings.adminUsername,
            adminPassword: currentStore.settings.adminPassword,
          }
        : currentStore.settings;
      const nextServers =
        useRemoteConfig && remoteConfig && remoteConfig.servers.length > 0
          ? remoteConfig.servers
          : currentStore.servers;
      const nextOptions =
        useRemoteConfig && remoteConfig && remoteConfig.options.length > 0
          ? remoteConfig.options
          : currentStore.options;
      const nextResources =
        useRemoteConfig && remoteConfig && remoteConfig.resources.length > 0
          ? remoteConfig.resources
          : currentStore.resources ?? [];

      if (!useRemoteConfig) {
        await savePortalConfigToFirestore(nextSettings, nextServers, nextOptions, nextResources);
      }

      setStore((prev) => ({
        ...prev,
        settings: nextSettings,
        servers: nextServers,
        options: nextOptions,
        resources: nextResources,
        keys: mergedKeys,
      }));
    } catch (err) {
      setFirebaseSyncError(
        err instanceof Error ? err.message : 'Could not sync with Firebase Firestore.'
      );
    } finally {
      setFirebaseSyncBusy(false);
    }
  };

  useEffect(() => {
    if (
      portalMode === 'admin' &&
      firebaseAuthReady &&
      isVerifiedAdminUser(firebaseUser) &&
      !adminFirestoreBootstrappedRef.current
    ) {
      adminFirestoreBootstrappedRef.current = true;
      void syncAdminWithFirestore();
    }
  }, [portalMode, firebaseAuthReady, firebaseUser]);

  // Debounced Firestore save for Admin portal config changes (quota-efficient: >= 1.2s)
  const portalConfigSignature = JSON.stringify({
    brandPrimary: store.settings.brandPrimary,
    brandAccent: store.settings.brandAccent,
    editionLabel: store.settings.editionLabel,
    footerLabel: store.settings.footerLabel,
    happProfileName: store.settings.happProfileName,
    happSchemeTemplate: store.settings.happSchemeTemplate,
    customHappLink: store.settings.customHappLink ?? '',
    enforceDeviceLock: store.settings.enforceDeviceLock,
    updateVersion: store.settings.updateVersion ?? '2.0',
    updateTitle: store.settings.updateTitle ?? '',
    updateNote: store.settings.updateNote ?? '',
    updateCode: store.settings.updateCode ?? '',
    servers: store.servers,
    options: store.options,
    resources: store.resources ?? [],
  });

  useEffect(() => {
    if (
      portalMode !== 'admin' ||
      !adminFirestoreBootstrappedRef.current ||
      !isVerifiedAdminUser(firebaseUser)
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      const s = storeRef.current;
      void savePortalConfigToFirestore(
        s.settings,
        s.servers,
        s.options,
        s.resources ?? []
      ).catch(() => {});
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [portalMode, firebaseUser, portalConfigSignature]);

  const handleConnectFirebaseAdmin = async () => {
    setFirebaseSyncBusy(true);
    setFirebaseSyncError(null);
    try {
      const user = await signInAdminWithGoogle();
      if (!isVerifiedAdminUser(user)) {
        setFirebaseSyncError(
          `Please sign in with your verified owner account (${ADMIN_BOOTSTRAP_EMAIL}).`
        );
        await signOutAdminGoogle();
        return;
      }
      adminFirestoreBootstrappedRef.current = true;
      await syncAdminWithFirestore();
    } catch (err) {
      setFirebaseSyncError(
        err instanceof Error ? err.message : 'Google sign-in popup was closed or blocked.'
      );
    } finally {
      setFirebaseSyncBusy(false);
    }
  };

  const handleDisconnectFirebaseAdmin = async () => {
    adminFirestoreBootstrappedRef.current = false;
    setFirebaseSyncError(null);
    try {
      await signOutAdminGoogle();
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const lastServerSyncTsRef = useRef<number>(0);
  const adminHydratedRef = useRef<boolean>(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // ignore
    }

    // Only Admin pushes full portal changes to the live server so Customer devices never overwrite Admin edits
    if (portalMode === 'admin' && adminHydratedRef.current) {
      const publicSettings = {
        brandPrimary: store.settings.brandPrimary,
        brandAccent: store.settings.brandAccent,
        editionLabel: store.settings.editionLabel,
        footerLabel: store.settings.footerLabel,
        happProfileName: store.settings.happProfileName,
        happSchemeTemplate: store.settings.happSchemeTemplate,
        customHappLink: store.settings.customHappLink ?? '',
        enforceDeviceLock: store.settings.enforceDeviceLock,
        updateVersion: store.settings.updateVersion ?? '2.0',
        updateTitle: store.settings.updateTitle ?? '',
        updateNote: store.settings.updateNote ?? '',
        updateCode: store.settings.updateCode ?? '',
        updatedAt: Date.now(),
      };
      void fetch('/api/sync-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          updatedAt: publicSettings.updatedAt,
          settings: publicSettings,
          servers: store.servers,
          keys: store.keys,
          options: store.options,
          resources: store.resources ?? [],
        }),
      })
        .then((r) => r.json())
        .then((d: { updatedAt?: number }) => {
          if (d?.updatedAt) lastServerSyncTsRef.current = d.updatedAt;
        })
        .catch(() => {});
    }
  }, [portalMode, store]);

  // Live Auto-Sync: Customer devices poll /api/live-state every 5s (and on tab focus) so Admin changes appear automatically
  useEffect(() => {
    let cancelled = false;

    const pullLiveState = async () => {
      try {
        const res = await fetch('/api/live-state', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as {
          hasAdminSync?: boolean;
          updatedAt?: number;
          settings?: Partial<PortalSettings>;
          servers?: ServerNode[];
          keys?: AccessKeyRecord[];
          options?: ConsoleOption[];
          resources?: PortalResource[];
        };
        if (cancelled) return;

        if (portalMode === 'admin' && !adminHydratedRef.current) {
          adminHydratedRef.current = true;
          // If server restarted/published fresh or is missing any locally created Admin keys, push immediately!
          const serverKeyIds = new Set(Array.isArray(data.keys) ? data.keys.map((k) => k.id) : []);
          const hasUnsyncedLocalKeys = store.keys.some((k) => !serverKeyIds.has(k.id));
          if (!data.hasAdminSync || hasUnsyncedLocalKeys) {
            setStore((prev) => ({
              ...prev,
              settings: { ...prev.settings, updatedAt: Date.now() },
            }));
          }
        }

        if (!data.hasAdminSync || !data.updatedAt) return;
        if (data.updatedAt <= lastServerSyncTsRef.current) return;
        lastServerSyncTsRef.current = data.updatedAt;

        setStore((prev) => {
          // Preserve customer's local option overrides & active connection timestamp when merging keys.
          // When Admin hydrates, union local + server keys so NO Admin-created key is ever lost.
          let mergedKeys = prev.keys;
          if (Array.isArray(data.keys) && data.keys.length > 0) {
            const byId = new Map<string, AccessKeyRecord>();
            if (portalMode === 'admin') {
              for (const localKey of prev.keys) {
                byId.set(localKey.id, localKey);
              }
            }
            for (const srvKey of data.keys) {
              const local = prev.keys.find((k) => k.id === srvKey.id);
              if (!local) {
                byId.set(srvKey.id, srvKey);
              } else {
                const combinedBound = Array.isArray(srvKey.boundDevices)
                  ? srvKey.boundDevices
                  : local.boundDevices;
                byId.set(srvKey.id, {
                  ...local,
                  ...srvKey,
                  boundDevices: combinedBound,
                  connectedAt:
                    srvKey.state === 'active'
                      ? local.connectedAt ?? srvKey.connectedAt ?? null
                      : null,
                  optionOverrides: local.optionOverrides ?? srvKey.optionOverrides,
                  aimbotState: local.aimbotState ?? srvKey.aimbotState,
                  headshotRate: local.headshotRate ?? srvKey.headshotRate,
                  selectedSkinId: local.selectedSkinId ?? srvKey.selectedSkinId,
                });
              }
            }
            mergedKeys = Array.from(byId.values());
          }

          return {
            ...prev,
            settings: {
              ...prev.settings,
              ...(data.settings ?? {}),
              // Never overwrite private admin credentials from public live-state
              adminUsername: prev.settings.adminUsername,
              adminPassword: prev.settings.adminPassword,
            },
            servers:
              Array.isArray(data.servers) && data.servers.length > 0 ? data.servers : prev.servers,
            keys: mergedKeys,
            options:
              Array.isArray(data.options) && data.options.length > 0 ? data.options : prev.options,
            resources: Array.isArray(data.resources) ? data.resources : prev.resources ?? [],
          };
        });
      } catch {
        if (portalMode === 'admin' && !adminHydratedRef.current) {
          adminHydratedRef.current = true;
        }
      }
    };

    void pullLiveState();

    if (portalMode === 'customer') {
      const intervalId = window.setInterval(() => {
        void pullLiveState();
      }, 5000);
      const onVis = () => {
        if (document.visibilityState === 'visible') void pullLiveState();
      };
      document.addEventListener('visibilitychange', onVis);
      return () => {
        cancelled = true;
        window.clearInterval(intervalId);
        document.removeEventListener('visibilitychange', onVis);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [portalMode]);

  useEffect(() => {
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as Partial<PortalStore>;
          if (parsed && parsed.settings && Array.isArray(parsed.options) && Array.isArray(parsed.servers)) {
            setStore((prev) => ({
              ...prev,
              settings: { ...prev.settings, ...parsed.settings },
              options: parsed.options!,
              servers: parsed.servers!,
              keys: Array.isArray(parsed.keys) ? parsed.keys : prev.keys,
              resources: Array.isArray(parsed.resources) ? parsed.resources : prev.resources ?? [],
            }));
          }
        } catch {
          // ignore malformed storage payload
        }
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

  useEffect(() => {
    document.title =
      portalMode === 'admin'
        ? `${store.settings.brandPrimary} ${store.settings.brandAccent} — Admin Control`
        : `${store.settings.brandPrimary} ${store.settings.brandAccent} — Customer Console`;
  }, [portalMode, store.settings.brandPrimary, store.settings.brandAccent]);

  const appendActivity = (
    prev: PortalStore,
    actor: 'Admin' | 'User',
    action: string,
    target: string
  ) => [
    {
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      actor,
      action,
      target,
    },
    ...prev.activity.slice(0, 29),
  ];

  const handleUserSignIn = async (rawKey: string) => {
    const deviceId = getOrCreateClientDeviceId();
    const deviceLabel = detectClientDeviceLabel();

    let candidateKeys = store.keys;
    let candidateSettings = store.settings;
    let res = validateAccessKeySignIn(
      candidateKeys,
      rawKey,
      deviceId,
      deviceLabel,
      candidateSettings
    );

    // Always check Firestore first if key is missing locally (works across all phones, restarts & publishes!)
    if (!res.ok && res.code === 'NOT_FOUND') {
      try {
        const fsKey = await fetchAccessKeyByCodeFromFirestore(rawKey);
        if (fsKey) {
          const existsInLocal = candidateKeys.some(
            (k) => k.key.trim().toUpperCase() === fsKey.key.trim().toUpperCase()
          );
          candidateKeys = existsInLocal
            ? candidateKeys.map((k) =>
                k.key.trim().toUpperCase() === fsKey.key.trim().toUpperCase() ? fsKey : k
              )
            : [fsKey, ...candidateKeys];
          res = validateAccessKeySignIn(
            candidateKeys,
            rawKey,
            deviceId,
            deviceLabel,
            candidateSettings
          );
          setStore((prev) => ({
            ...prev,
            keys: candidateKeys,
          }));
        }
      } catch {
        // fall through to /api/live-state
      }
    }

    // Fallback: pull fresh live state from Express server if still not found
    if (!res.ok && res.code === 'NOT_FOUND') {
      try {
        const liveRes = await fetch('/api/live-state', { cache: 'no-store' });
        if (liveRes.ok) {
          const liveData = (await liveRes.json()) as {
            settings?: Partial<PortalSettings>;
            servers?: ServerNode[];
            keys?: AccessKeyRecord[];
            options?: ConsoleOption[];
            resources?: PortalResource[];
          };
          if (Array.isArray(liveData.keys) && liveData.keys.length > 0) {
            candidateKeys = liveData.keys;
            candidateSettings = {
              ...store.settings,
              ...(liveData.settings ?? {}),
              adminUsername: store.settings.adminUsername,
              adminPassword: store.settings.adminPassword,
            };
            res = validateAccessKeySignIn(
              candidateKeys,
              rawKey,
              deviceId,
              deviceLabel,
              candidateSettings
            );
            setStore((prev) => ({
              ...prev,
              settings: candidateSettings,
              keys: candidateKeys,
              servers:
                Array.isArray(liveData.servers) && liveData.servers.length > 0
                  ? liveData.servers
                  : prev.servers,
              options:
                Array.isArray(liveData.options) && liveData.options.length > 0
                  ? liveData.options
                  : prev.options,
              resources: Array.isArray(liveData.resources)
                ? liveData.resources
                : prev.resources ?? [],
            }));
          }
        }
      } catch {
        // continue with local validation result
      }
    }

    if (!res.ok) {
      setSignInError(res.message);
      return;
    }

    const withOs: AccessKeyRecord = {
      ...res.keyRecord,
      selectedDeviceOs: res.keyRecord.selectedDeviceOs ?? detectClientOs(),
    };

    setSignInError(null);
    setStore((prev) => {
      const exists = prev.keys.some((k) => k.id === withOs.id);
      return {
        ...prev,
        keys: exists
          ? prev.keys.map((k) => (k.id === withOs.id ? withOs : k))
          : [withOs, ...prev.keys],
        activity: appendActivity(
          prev,
          'User',
          res.newlyBound ? 'Signed in & bound new device' : 'Signed in to Console',
          withOs.key
        ),
      };
    });
    saveActiveKeyId(withOs.id, withOs.key);
    setActiveUserKeyId(withOs.id);
    setScreen('user_console');
    if (portalMode === 'customer') {
      void fetch('/api/customer-heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keyId: withOs.id,
          key: withOs.key,
          boundDevice: { id: deviceId, label: deviceLabel, boundAt: Date.now() },
        }),
      }).catch(() => {});
    }
  };

  const [switchHistory, setSwitchHistory] = useState<
    { optionId: string; prevEnabled: boolean }[]
  >([]);

  const handleUserToggleOption = (optionId: string, nextEnabled: boolean) => {
    if (!activeUserKeyId) return;
    const currentOpt = store.options.find((o) => o.id === optionId);
    const currentUser = store.keys.find((k) => k.id === activeUserKeyId);
    if (!currentOpt || !currentUser || currentOpt.adminLocked) return;
    const prevEnabled = resolveOptionEnabled(currentOpt, currentUser);
    setSwitchHistory((h) => [...h.slice(-19), { optionId, prevEnabled }]);
    setStore((prev) => {
      const opt = prev.options.find((o) => o.id === optionId);
      const userKey = prev.keys.find((k) => k.id === activeUserKeyId);
      if (!opt || !userKey || opt.adminLocked) return prev;
      const updated = applyUserOptionToggle(opt, userKey, nextEnabled);
      return {
        ...prev,
        keys: prev.keys.map((k) => (k.id === userKey.id ? updated : k)),
        activity: appendActivity(
          prev,
          'User',
          `Turned ${opt.name} ${nextEnabled ? 'ON' : 'OFF'}`,
          userKey.key
        ),
      };
    });
  };

  const handleSwitchBack = () => {
    if (!activeUserKeyId || switchHistory.length === 0) return;
    const last = switchHistory[switchHistory.length - 1];
    setSwitchHistory((h) => h.slice(0, -1));
    setStore((prev) => {
      const opt = prev.options.find((o) => o.id === last.optionId);
      const userKey = prev.keys.find((k) => k.id === activeUserKeyId);
      if (!opt || !userKey || opt.adminLocked) return prev;
      const updated = applyUserOptionToggle(opt, userKey, last.prevEnabled);
      return {
        ...prev,
        keys: prev.keys.map((k) => (k.id === userKey.id ? updated : k)),
        activity: appendActivity(
          prev,
          'User',
          `Switched back ${opt.name} to ${last.prevEnabled ? 'ON' : 'OFF'}`,
          userKey.key
        ),
      };
    });
  };

  const handleUpdateAimbot = (patch: {
    mode?: 'presets' | 'custom';
    presetKey?: AimbotPresetKey;
    customPercent?: number;
  }) => {
    if (!activeUserKeyId) return;
    setStore((prev) => ({
      ...prev,
      keys: prev.keys.map((k) => {
        if (k.id !== activeUserKeyId) return k;
        const curr = getAimbotState(k);
        return {
          ...k,
          aimbotState: {
            mode: patch.mode ?? curr.mode,
            presetKey: patch.presetKey ?? curr.presetKey,
            customPercent:
              typeof patch.customPercent === 'number'
                ? clampCustomAimbotPercent(patch.customPercent)
                : curr.customPercent,
          },
        };
      }),
    }));
  };

  const handleUpdateHeadshotRate = (rate: number) => {
    if (!activeUserKeyId) return;
    const clamped = clampHeadshotRate(rate);
    setStore((prev) => ({
      ...prev,
      keys: prev.keys.map((k) =>
        k.id === activeUserKeyId ? { ...k, headshotRate: clamped } : k
      ),
    }));
  };

  const handleSelectSkin = (skinId: string) => {
    if (!activeUserKeyId) return;
    setStore((prev) => ({
      ...prev,
      keys: prev.keys.map((k) =>
        k.id === activeUserKeyId ? { ...k, selectedSkinId: skinId } : k
      ),
    }));
  };

  const handleUpdateInstallState = (patch: {
    hasHappInstalled?: boolean;
    selectedServerId?: string;
    selectedDeviceOs?: 'Android' | 'iOS';
    selectedClientApp?: 'WireBox' | 'Happ' | 'v2rayNG' | 'NekoBox';
    connectedAt?: number | null;
    customHappLink?: string;
  }) => {
    if (!activeUserKeyId) return;
    const currentKey = store.keys.find((k) => k.id === activeUserKeyId);
    setStore((prev) => {
      const target = prev.keys.find((k) => k.id === activeUserKeyId);
      return {
        ...prev,
        keys: prev.keys.map((k) =>
          k.id === activeUserKeyId ? { ...k, ...patch } : k
        ),
        activity:
          target && patch.connectedAt
            ? appendActivity(prev, 'User', 'Installed VPN profile config', target.key)
            : prev.activity,
      };
    });
    if (portalMode === 'customer' && currentKey) {
      void fetch('/api/customer-heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keyId: currentKey.id,
          key: currentKey.key,
          connectedAt:
            patch.connectedAt !== undefined ? patch.connectedAt : currentKey.connectedAt ?? null,
          selectedServerId: patch.selectedServerId ?? currentKey.selectedServerId,
          customHappLink:
            patch.customHappLink !== undefined ? patch.customHappLink : currentKey.customHappLink,
        }),
      }).catch(() => {});
    }
  };

  const handleAdminLogin = (username: string, password: string) => {
    if (
      username.trim() === store.settings.adminUsername &&
      password === store.settings.adminPassword
    ) {
      saveAdminSession(store.settings.adminUsername);
      setAdminLoginError(null);
      setScreen('admin_dashboard');
      return;
    }
    setAdminLoginError('Invalid admin username or password.');
  };

  const handleCreateKeys = (payload: {
    prefix: string;
    planName: string;
    platform: AccessKeyRecord['platform'];
    durationDays: number;
    maxDevices: number | null;
    quantity: number;
    note: string;
  }): AccessKeyRecord[] => {
    const now = Date.now();
    const expiresAt =
      payload.durationDays > 0 ? now + payload.durationDays * 24 * 60 * 60 * 1000 : null;
    const limitLabel =
      payload.maxDevices === null || payload.maxDevices === 0
        ? 'Unlimited users'
        : `${payload.maxDevices} ${payload.maxDevices === 1 ? 'user' : 'users'}`;
    const created: AccessKeyRecord[] = [];
    for (let i = 0; i < payload.quantity; i++) {
      created.push({
        id: `key_${now}_${i}_${Math.random().toString(36).slice(2, 6)}`,
        key: generateKeyCode(payload.prefix),
        planName: payload.planName,
        platform: payload.platform,
        state: 'active',
        createdAt: now,
        expiresAt,
        maxDevices: payload.maxDevices === 0 ? null : payload.maxDevices,
        boundDevices: [],
        boundDeviceId: null,
        boundDeviceLabel: null,
        boundAt: null,
        lastSignInAt: null,
        note: payload.note,
        aimbotState: { mode: 'presets', presetKey: 'neck', customPercent: 90 },
        headshotRate: 100,
        selectedDeviceOs: payload.platform === 'iOS' ? 'iOS' : 'Android',
        selectedClientApp: 'Happ',
        selectedServerId: store.servers[0]?.id,
        connectedAt: null,
      });
    }

    setStore((prev) => {
      const nextKeys = [...created, ...prev.keys];
      // Immediately push created keys to live server with keepalive & Firestore permanently
      if (portalMode === 'admin') {
        if (isVerifiedAdminUser(auth.currentUser)) {
          for (const ck of created) {
            void upsertAccessKeyToFirestore(ck).catch(() => {});
          }
        }
        void fetch('/api/sync-admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            updatedAt: Date.now(),
            keys: nextKeys,
          }),
        }).catch(() => {});
      }
      return {
        ...prev,
        keys: nextKeys,
        activity: appendActivity(
          prev,
          'Admin',
          created.length === 1
            ? `Generated key (${payload.planName} · ${limitLabel})`
            : `Generated ${created.length} keys (${payload.planName} · ${limitLabel})`,
          created[0].key
        ),
      };
    });

    return created;
  };

  const handleUpdateKeyLimit = (keyId: string, maxDevices: number | null) => {
    const normalized = maxDevices === 0 ? null : maxDevices;
    setStore((prev) => {
      const target = prev.keys.find((k) => k.id === keyId);
      const updatedTarget = target ? { ...target, maxDevices: normalized } : null;
      if (updatedTarget && isVerifiedAdminUser(auth.currentUser)) {
        void upsertAccessKeyToFirestore(updatedTarget).catch(() => {});
      }
      return {
        ...prev,
        keys: prev.keys.map((k) => (k.id === keyId ? { ...k, maxDevices: normalized } : k)),
        activity: target
          ? appendActivity(
              prev,
              'Admin',
              `Set user limit to ${normalized === null ? 'Unlimited' : `${normalized} users`}`,
              target.key
            )
          : prev.activity,
      };
    });
  };

  const handleResetDevice = (keyId: string) => {
    setStore((prev) => {
      const target = prev.keys.find((k) => k.id === keyId);
      const updatedTarget = target ? resetKeyDeviceLock(target) : null;
      if (updatedTarget && isVerifiedAdminUser(auth.currentUser)) {
        void upsertAccessKeyToFirestore(updatedTarget).catch(() => {});
      }
      return {
        ...prev,
        keys: prev.keys.map((k) => (k.id === keyId ? resetKeyDeviceLock(k) : k)),
        activity: target
          ? appendActivity(prev, 'Admin', 'Reset device lock', target.key)
          : prev.activity,
      };
    });
  };

  const handleExtendKey = (keyId: string, days: number) => {
    setStore((prev) => {
      const target = prev.keys.find((k) => k.id === keyId);
      const updatedTarget = target ? extendKeyDuration(target, days) : null;
      if (updatedTarget && isVerifiedAdminUser(auth.currentUser)) {
        void upsertAccessKeyToFirestore(updatedTarget).catch(() => {});
      }
      return {
        ...prev,
        keys: prev.keys.map((k) => (k.id === keyId ? extendKeyDuration(k, days) : k)),
        activity: target
          ? appendActivity(prev, 'Admin', `Extended key by ${days} days`, target.key)
          : prev.activity,
      };
    });
  };

  const handleTogglePauseKey = (keyId: string) => {
    setStore((prev) => {
      const target = prev.keys.find((k) => k.id === keyId);
      const nextState: AccessKeyRecord['state'] = target?.state === 'paused' ? 'active' : 'paused';
      const updatedTarget: AccessKeyRecord | null = target ? { ...target, state: nextState } : null;
      if (updatedTarget && isVerifiedAdminUser(auth.currentUser)) {
        void upsertAccessKeyToFirestore(updatedTarget).catch(() => {});
      }
      return {
        ...prev,
        keys: prev.keys.map((k) => (k.id === keyId ? { ...k, state: nextState } : k)),
        activity: target
          ? appendActivity(
              prev,
              'Admin',
              nextState === 'paused' ? 'Paused access key' : 'Resumed access key',
              target.key
            )
          : prev.activity,
      };
    });
  };

  const handleToggleRevokeKey = (keyId: string) => {
    setStore((prev) => {
      const target = prev.keys.find((k) => k.id === keyId);
      const nextState: AccessKeyRecord['state'] = target?.state === 'revoked' ? 'active' : 'revoked';
      const updatedTarget: AccessKeyRecord | null = target ? { ...target, state: nextState } : null;
      if (updatedTarget && isVerifiedAdminUser(auth.currentUser)) {
        void upsertAccessKeyToFirestore(updatedTarget).catch(() => {});
      }
      return {
        ...prev,
        keys: prev.keys.map((k) => (k.id === keyId ? { ...k, state: nextState } : k)),
        activity: target
          ? appendActivity(
              prev,
              'Admin',
              nextState === 'revoked' ? 'Revoked access key' : 'Restored access key',
              target.key
            )
          : prev.activity,
      };
    });
  };

  const handleDeleteKey = (keyId: string) => {
    setStore((prev) => {
      const target = prev.keys.find((k) => k.id === keyId);
      const nextKeys = prev.keys.filter((k) => k.id !== keyId);
      if (portalMode === 'admin') {
        if (target && isVerifiedAdminUser(auth.currentUser)) {
          void deleteAccessKeyFromFirestore(target.key).catch(() => {});
        }
        void fetch('/api/sync-admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            updatedAt: Date.now(),
            keys: nextKeys,
            deletedKeyIds: [keyId],
          }),
        }).catch(() => {});
      }
      return {
        ...prev,
        keys: nextKeys,
        activity: target
          ? appendActivity(prev, 'Admin', 'Deleted access key', target.key)
          : prev.activity,
      };
    });
  };

  const handleAddServer = (payload: {
    name: string;
    region: string;
    endpoint: string;
    protocol: ServerNode['protocol'];
    latencyMs: number;
  }) => {
    const newServer: ServerNode = {
      id: `srv_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: payload.name,
      region: payload.region,
      flag: /sri\s*lanka|colombo|dialog|mobitel/i.test(`${payload.name} ${payload.region}`)
        ? 'LK'
        : /india|chennai|mumbai|madurai/i.test(`${payload.name} ${payload.region}`)
        ? 'IN'
        : /singapore/i.test(`${payload.name} ${payload.region}`)
        ? 'SG'
        : /dubai|uae/i.test(`${payload.name} ${payload.region}`)
        ? 'AE'
        : /japan|tokyo/i.test(`${payload.name} ${payload.region}`)
        ? 'JP'
        : 'DE',
      endpoint: payload.endpoint,
      protocol: payload.protocol,
      latencyMs: payload.latencyMs,
      loadPercent: 18,
      status: 'online',
    };
    setStore((prev) => ({
      ...prev,
      servers: [...prev.servers, newServer],
      activity: appendActivity(prev, 'Admin', 'Added server node', newServer.name),
    }));
  };

  const handleToggleServerStatus = (serverId: string) => {
    setStore((prev) => {
      const target = prev.servers.find((s) => s.id === serverId);
      const nextStatus = target?.status === 'online' ? 'maintenance' : 'online';
      return {
        ...prev,
        servers: prev.servers.map((s) =>
          s.id === serverId ? { ...s, status: nextStatus } : s
        ),
        activity: target
          ? appendActivity(prev, 'Admin', `Set server to ${nextStatus}`, target.name)
          : prev.activity,
      };
    });
  };

  const handleDeleteServer = (serverId: string) => {
    setStore((prev) => {
      const target = prev.servers.find((s) => s.id === serverId);
      return {
        ...prev,
        servers: prev.servers.filter((s) => s.id !== serverId),
        activity: target
          ? appendActivity(prev, 'Admin', 'Removed server node', target.name)
          : prev.activity,
      };
    });
  };

  const handleAddOption = (payload: {
    name: string;
    description: string;
    category: OptionCategory;
    defaultEnabled: boolean;
    adminLocked: boolean;
    riskTag?: OptionSafetyTag;
    scriptCode?: string;
  }) => {
    const slug =
      payload.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 24) || 'custom_option';
    const newOption: ConsoleOption = {
      id: `opt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      key: slug,
      name: payload.name,
      description: payload.description,
      category: payload.category,
      defaultEnabled: payload.defaultEnabled,
      adminLocked: payload.adminLocked,
      riskTag: payload.riskTag ?? 'SAFE',
      scriptCode: payload.scriptCode?.trim() || undefined,
    };
    setStore((prev) => ({
      ...prev,
      options: [...prev.options, newOption],
      activity: appendActivity(prev, 'Admin', 'Added console option', newOption.name),
    }));
  };

  const handleToggleOptionDefault = (optionId: string) => {
    setStore((prev) => {
      const target = prev.options.find((o) => o.id === optionId);
      if (!target) return prev;
      return {
        ...prev,
        options: prev.options.map((o) =>
          o.id === optionId ? { ...o, defaultEnabled: !o.defaultEnabled } : o
        ),
        activity: appendActivity(
          prev,
          'Admin',
          `Set option default ${!target.defaultEnabled ? 'ON' : 'OFF'}`,
          target.name
        ),
      };
    });
  };

  const handleToggleOptionLock = (optionId: string) => {
    setStore((prev) => {
      const target = prev.options.find((o) => o.id === optionId);
      if (!target) return prev;
      return {
        ...prev,
        options: prev.options.map((o) =>
          o.id === optionId ? { ...o, adminLocked: !o.adminLocked } : o
        ),
        activity: appendActivity(
          prev,
          'Admin',
          !target.adminLocked ? 'Locked console option' : 'Unlocked console option',
          target.name
        ),
      };
    });
  };

  const handleUpdateOptionCode = (
    optionId: string,
    scriptCode: string,
    scriptFileName?: string,
    pointerKey?: AimbotPresetKey
  ) => {
    setStore((prev) => {
      const target = prev.options.find((o) => o.id === optionId);
      if (!target) return prev;
      return {
        ...prev,
        settings: { ...prev.settings, updatedAt: Date.now() },
        options: prev.options.map((o) => {
          if (o.id !== optionId) return o;
          if (pointerKey) {
            const nextPointers = { ...(o.pointerCodes ?? {}) };
            if (scriptCode.trim()) {
              nextPointers[pointerKey] = {
                fileName: scriptFileName?.trim() || undefined,
                code: scriptCode.trim(),
              };
            } else {
              delete nextPointers[pointerKey];
            }
            return { ...o, pointerCodes: nextPointers };
          }
          return {
            ...o,
            scriptCode: scriptCode.trim() || undefined,
            scriptFileName: scriptFileName?.trim() || undefined,
          };
        }),
        activity: appendActivity(
          prev,
          'Admin',
          pointerKey
            ? `Updated ${pointerKey} pointer source${scriptFileName?.trim() ? ` (${scriptFileName.trim()})` : ''}`
            : scriptCode.trim()
            ? `Updated switch resource${scriptFileName?.trim() ? ` (${scriptFileName.trim()})` : ''}`
            : 'Cleared switch code',
          target.name
        ),
      };
    });
  };

  const handleDeleteOption = (optionId: string) => {
    setStore((prev) => {
      const target = prev.options.find((o) => o.id === optionId);
      return {
        ...prev,
        settings: { ...prev.settings, updatedAt: Date.now() },
        options: prev.options.filter((o) => o.id !== optionId),
        activity: target
          ? appendActivity(prev, 'Admin', 'Deleted console option', target.name)
          : prev.activity,
      };
    });
  };

  const handleAddResource = (payload: {
    name: string;
    description: string;
    type: ResourceType;
    target: ResourceTarget;
    targetOptionId?: string;
    code: string;
    fileExt?: string;
    enabled: boolean;
  }) => {
    const newRes: PortalResource = {
      id: `res_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: payload.name,
      description: payload.description,
      type: payload.type,
      target: payload.target,
      targetOptionId: payload.targetOptionId || undefined,
      code: payload.code,
      fileExt: payload.fileExt,
      enabled: payload.enabled,
      createdAt: Date.now(),
    };
    setStore((prev) => ({
      ...prev,
      settings: { ...prev.settings, updatedAt: Date.now() },
      resources: [newRes, ...(prev.resources ?? [])],
      activity: appendActivity(prev, 'Admin', 'Added live resource', newRes.name),
    }));
  };

  const handleToggleResource = (resourceId: string) => {
    setStore((prev) => {
      const list = prev.resources ?? [];
      const target = list.find((r) => r.id === resourceId);
      if (!target) return prev;
      return {
        ...prev,
        settings: { ...prev.settings, updatedAt: Date.now() },
        resources: list.map((r) =>
          r.id === resourceId ? { ...r, enabled: !r.enabled } : r
        ),
        activity: appendActivity(
          prev,
          'Admin',
          !target.enabled ? 'Enabled resource' : 'Disabled resource',
          target.name
        ),
      };
    });
  };

  const handleDeleteResource = (resourceId: string) => {
    setStore((prev) => {
      const list = prev.resources ?? [];
      const target = list.find((r) => r.id === resourceId);
      return {
        ...prev,
        settings: { ...prev.settings, updatedAt: Date.now() },
        resources: list.filter((r) => r.id !== resourceId),
        activity: target
          ? appendActivity(prev, 'Admin', 'Deleted resource', target.name)
          : prev.activity,
      };
    });
  };

  const handleSaveSettings = (nextSettings: PortalSettings) => {
    // Keep persistent Admin session aligned if username changed so Admin never gets logged out
    if (portalMode === 'admin' && screen === 'admin_dashboard') {
      saveAdminSession(nextSettings.adminUsername);
    }
    setStore((prev) => ({
      ...prev,
      settings: nextSettings,
      activity: appendActivity(
        prev,
        'Admin',
        'Updated portal branding & security settings',
        `${nextSettings.brandPrimary} ${nextSettings.brandAccent}`
      ),
    }));
  };

  const handlePublishUpdate = (payload: {
    version: string;
    title: string;
    note: string;
    code: string;
  }) => {
    setStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        updateVersion: payload.version.trim() || prev.settings.updateVersion || '2.0',
        updateTitle: payload.title.trim() || 'Live Update',
        updateNote: payload.note.trim(),
        updateCode: payload.code.trim(),
        updatedAt: Date.now(),
      },
      activity: appendActivity(
        prev,
        'Admin',
        `Published live update v${payload.version.trim() || '2.0'}`,
        payload.title.trim() || 'Auto-Sync'
      ),
    }));
  };

  const handleResetDemoData = () => {
    const fresh = createSeedStore();
    setStore(fresh);
  };

  const activeUserKey =
    store.keys.find((k) => k.id === activeUserKeyId) ??
    (screen === 'user_console' ? store.keys[0] ?? null : null);

  // Unused import lint guard for applyUserOptionMode kept ready for future mode dropdowns
  void applyUserOptionMode;

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#f4f1f2] text-zinc-900 transition-colors duration-200 dark:bg-[#08070a] dark:text-zinc-100">
      {showInAppBrowserHelper && (
        <div className="sticky top-0 z-50 flex items-center justify-between gap-2 border-b border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs text-amber-950 backdrop-blur dark:bg-[#221708] dark:text-amber-200">
          <span className="truncate font-semibold">
            In-app browser detected — open in Chrome for 1-tap VPN launch
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <a
              href={getOpenInChromeIntentUrl()}
              className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white"
            >
              Open Chrome
            </a>
            <button
              type="button"
              onClick={() => setDismissedInAppBanner(true)}
              aria-label="Dismiss"
              className="rounded-md px-1.5 py-0.5 text-[11px] font-bold opacity-75 hover:opacity-100 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}
      {screen !== 'user_console' && (
        <div className="fixed right-4 top-4 z-50">
          <ThemeToggle theme={theme} onChange={setTheme} />
        </div>
      )}

      {portalMode === 'customer' && screen === 'signin' && (
        <SignInView
          settings={store.settings}
          error={signInError}
          onSubmitKey={handleUserSignIn}
        />
      )}

      {portalMode === 'customer' && screen === 'user_console' && activeUserKey && (
        <UserConsoleView
          settings={store.settings}
          userKey={activeUserKey}
          servers={store.servers}
          options={store.options}
          resources={store.resources ?? []}
          theme={theme}
          onChangeTheme={setTheme}
          onToggleOption={handleUserToggleOption}
          canSwitchBack={switchHistory.length > 0}
          onSwitchBack={handleSwitchBack}
          onUpdateAimbot={handleUpdateAimbot}
          onUpdateHeadshotRate={handleUpdateHeadshotRate}
          onSelectSkin={handleSelectSkin}
          onUpdateInstallState={handleUpdateInstallState}
          onSignOut={() => {
            saveActiveKeyId(null);
            setActiveUserKeyId(null);
            setScreen('signin');
          }}
        />
      )}

      {portalMode === 'admin' && screen === 'admin_login' && (
        <AdminLoginView
          settings={store.settings}
          error={adminLoginError}
          onSubmit={handleAdminLogin}
        />
      )}

      {portalMode === 'admin' && screen === 'admin_dashboard' && (
        <AdminDashboardView
          initialTab={adminInitialTab}
          settings={store.settings}
          keys={store.keys}
          servers={store.servers}
          options={store.options}
          resources={store.resources ?? []}
          activity={store.activity}
          onCreateKeys={handleCreateKeys}
          onUpdateKeyLimit={handleUpdateKeyLimit}
          onResetDevice={handleResetDevice}
          onExtendKey={handleExtendKey}
          onTogglePauseKey={handleTogglePauseKey}
          onToggleRevokeKey={handleToggleRevokeKey}
          onDeleteKey={handleDeleteKey}
          onAddServer={handleAddServer}
          onToggleServerStatus={handleToggleServerStatus}
          onDeleteServer={handleDeleteServer}
          onAddOption={handleAddOption}
          onToggleOptionDefault={handleToggleOptionDefault}
          onToggleOptionLock={handleToggleOptionLock}
          onUpdateOptionCode={handleUpdateOptionCode}
          onDeleteOption={handleDeleteOption}
          onAddResource={handleAddResource}
          onToggleResource={handleToggleResource}
          onDeleteResource={handleDeleteResource}
          onSaveSettings={handleSaveSettings}
          onPublishUpdate={handlePublishUpdate}
          onResetDemoData={handleResetDemoData}
          firebaseSync={{
            connected: isVerifiedAdminUser(firebaseUser),
            email: firebaseUser?.email ?? null,
            busy: firebaseSyncBusy,
            error: firebaseSyncError,
            onConnect: handleConnectFirebaseAdmin,
            onDisconnect: handleDisconnectFirebaseAdmin,
            onSyncNow: syncAdminWithFirestore,
          }}
          onSignOut={() => {
            saveAdminSession(null);
            setScreen('admin_login');
          }}
        />
      )}
      <OfflineIndicator />
    </div>
  );
}
