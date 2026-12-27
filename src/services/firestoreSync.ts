import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type {
  AccessKeyRecord,
  BoundDeviceEntry,
  ConsoleOption,
  PortalResource,
  PortalSettings,
  ServerNode,
} from '../types/portal';

const VALID_ID_RE = /^[a-zA-Z0-9_\-]+$/;
const VALID_KEY_CODE_RE = /^[A-Z0-9_\-]+$/;

function clampStr(value: unknown, maxLen: number, fallback = ''): string {
  const s = typeof value === 'string' ? value : fallback;
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function sanitizeId(value: unknown, fallbackPrefix = 'id'): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  if (cleaned && VALID_ID_RE.test(cleaned)) return cleaned;
  return `${fallbackPrefix}_${Date.now()}`;
}

export function normalizeFirestoreKeyCode(rawKey: string): string | null {
  const normalized = rawKey.trim().toUpperCase();
  if (
    normalized.length < 4 ||
    normalized.length > 64 ||
    !VALID_KEY_CODE_RE.test(normalized)
  ) {
    return null;
  }
  return normalized;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export function isVerifiedAdminUser(user: User | null): boolean {
  if (!user || !user.emailVerified) return false;
  return (user.email ?? '').toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
}

export async function signInAdminWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;

  if (isVerifiedAdminUser(user)) {
    const adminRef = doc(db, 'admins', user.uid);
    const adminPath = `admins/${user.uid}`;
    try {
      const existing = await getDoc(adminRef);
      if (existing.exists()) {
        await updateDoc(adminRef, {
          email: clampStr(user.email, 254, ADMIN_BOOTSTRAP_EMAIL),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(adminRef, {
          uid: sanitizeId(user.uid, 'admin'),
          email: clampStr(user.email, 254, ADMIN_BOOTSTRAP_EMAIL),
          role: 'admin',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, adminPath);
    }
  }

  return user;
}

export async function signOutAdminGoogle(): Promise<void> {
  await signOut(auth);
}

export interface PublicPortalSnapshot {
  settings: Partial<PortalSettings>;
  servers: ServerNode[];
  options: ConsoleOption[];
  resources: PortalResource[];
  updatedAtMs: number;
}

function parsePortalConfigData(data: Record<string, unknown>): PublicPortalSnapshot {
  return {
    settings: {
      brandPrimary: typeof data.brandPrimary === 'string' ? data.brandPrimary : 'TAMILAN',
      brandAccent: typeof data.brandAccent === 'string' ? data.brandAccent : 'PRO',
      editionLabel: typeof data.editionLabel === 'string' ? data.editionLabel : 'ULTIMATE',
      footerLabel:
        typeof data.footerLabel === 'string'
          ? data.footerLabel
          : 'TAMILAN · ULTIMATE · IOS & ANDROID',
      happProfileName:
        typeof data.happProfileName === 'string' ? data.happProfileName : 'TAMILAN-PRO',
      happSchemeTemplate:
        typeof data.happSchemeTemplate === 'string'
          ? data.happSchemeTemplate
          : 'happ://add/{URI}',
      customHappLink: typeof data.customHappLink === 'string' ? data.customHappLink : '',
      enforceDeviceLock:
        typeof data.enforceDeviceLock === 'boolean' ? data.enforceDeviceLock : true,
      updateVersion: typeof data.updateVersion === 'string' ? data.updateVersion : '2.0',
      updateTitle: typeof data.updateTitle === 'string' ? data.updateTitle : '',
      updateNote: typeof data.updateNote === 'string' ? data.updateNote : '',
      updateCode: typeof data.updateCode === 'string' ? data.updateCode : '',
      updatedAt: typeof data.updatedAtMs === 'number' ? data.updatedAtMs : Date.now(),
    },
    servers: Array.isArray(data.servers) ? (data.servers as ServerNode[]) : [],
    options: Array.isArray(data.options) ? (data.options as ConsoleOption[]) : [],
    resources: Array.isArray(data.resources) ? (data.resources as PortalResource[]) : [],
    updatedAtMs: typeof data.updatedAtMs === 'number' ? data.updatedAtMs : 0,
  };
}

export async function fetchPublicPortalConfigFromFirestore(): Promise<PublicPortalSnapshot | null> {
  const path = 'portal/config';
  try {
    const snap = await getDoc(doc(db, 'portal', 'config'));
    if (!snap.exists()) return null;
    return parsePortalConfigData(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribePublicPortalConfig(
  onUpdate: (snapshot: PublicPortalSnapshot) => void
): Unsubscribe {
  const path = 'portal/config';
  return onSnapshot(
    doc(db, 'portal', 'config'),
    (snap) => {
      if (!snap.exists()) return;
      onUpdate(parsePortalConfigData(snap.data() as Record<string, unknown>));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function savePortalConfigToFirestore(
  settings: PortalSettings,
  servers: ServerNode[],
  options: ConsoleOption[],
  resources: PortalResource[]
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isVerifiedAdminUser(user)) return;

  const path = 'portal/config';
  const ref = doc(db, 'portal', 'config');

  const safePayload = {
    brandPrimary: clampStr(settings.brandPrimary || 'TAMILAN', 40, 'TAMILAN') || 'TAMILAN',
    brandAccent: clampStr(settings.brandAccent ?? 'PRO', 40, ''),
    editionLabel: clampStr(settings.editionLabel ?? 'ULTIMATE', 40, ''),
    footerLabel: clampStr(settings.footerLabel ?? '', 120, ''),
    happProfileName:
      clampStr(settings.happProfileName || 'TAMILAN-PRO', 64, 'TAMILAN-PRO') || 'TAMILAN-PRO',
    happSchemeTemplate:
      clampStr(settings.happSchemeTemplate || 'happ://add/{URI}', 256, 'happ://add/{URI}') ||
      'happ://add/{URI}',
    customHappLink: clampStr(settings.customHappLink ?? '', 4096, ''),
    enforceDeviceLock: Boolean(settings.enforceDeviceLock),
    updateVersion: clampStr(settings.updateVersion ?? '2.0', 32, '2.0'),
    updateTitle: clampStr(settings.updateTitle ?? '', 120, ''),
    updateNote: clampStr(settings.updateNote ?? '', 500, ''),
    updateCode: clampStr(settings.updateCode ?? '', 4000, ''),
    servers: stripUndefinedDeep(servers.slice(0, 30)),
    options: stripUndefinedDeep(options.slice(0, 40)),
    resources: stripUndefinedDeep(resources.slice(0, 40)),
    updatedAtMs: Date.now(),
  };

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        ...safePayload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...safePayload,
        ownerUid: sanitizeId(user.uid, 'admin'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function docToAccessKeyRecord(data: Record<string, unknown>): AccessKeyRecord {
  const boundDevices = Array.isArray(data.boundDevices)
    ? (data.boundDevices as BoundDeviceEntry[])
    : [];

  return {
    id: typeof data.id === 'string' ? data.id : `key_${String(data.key ?? '')}`,
    key: typeof data.key === 'string' ? data.key : '',
    planName: typeof data.planName === 'string' ? data.planName : 'Pro Plan',
    platform:
      data.platform === 'iOS' ||
      data.platform === 'Android' ||
      data.platform === 'iOS & Android' ||
      data.platform === 'All Devices'
        ? data.platform
        : 'iOS & Android',
    state:
      data.state === 'paused' || data.state === 'revoked' || data.state === 'active'
        ? data.state
        : 'active',
    createdAt: typeof data.createdAtMs === 'number' ? data.createdAtMs : Date.now(),
    expiresAt: typeof data.expiresAtMs === 'number' ? data.expiresAtMs : null,
    maxDevices: typeof data.maxDevices === 'number' ? data.maxDevices : null,
    boundDevices,
    boundDeviceId: typeof data.boundDeviceId === 'string' ? data.boundDeviceId : null,
    boundDeviceLabel: typeof data.boundDeviceLabel === 'string' ? data.boundDeviceLabel : null,
    boundAt: typeof data.boundAtMs === 'number' ? data.boundAtMs : null,
    lastSignInAt: typeof data.lastSignInAtMs === 'number' ? data.lastSignInAtMs : null,
    note: typeof data.note === 'string' ? data.note : '',
    selectedServerId:
      typeof data.selectedServerId === 'string' ? data.selectedServerId : undefined,
    selectedDeviceOs:
      data.selectedDeviceOs === 'iOS' || data.selectedDeviceOs === 'Android'
        ? data.selectedDeviceOs
        : undefined,
    selectedClientApp:
      data.selectedClientApp === 'WireBox' ||
      data.selectedClientApp === 'Happ' ||
      data.selectedClientApp === 'v2rayNG' ||
      data.selectedClientApp === 'NekoBox'
        ? data.selectedClientApp
        : undefined,
    connectedAt: typeof data.connectedAtMs === 'number' ? data.connectedAtMs : null,
    headshotRate: typeof data.headshotRate === 'number' ? data.headshotRate : 100,
    selectedSkinId: typeof data.selectedSkinId === 'string' ? data.selectedSkinId : undefined,
    aimbotState:
      data.aimbotState && typeof data.aimbotState === 'object'
        ? (data.aimbotState as AccessKeyRecord['aimbotState'])
        : undefined,
    optionOverrides:
      data.optionOverrides && typeof data.optionOverrides === 'object'
        ? (data.optionOverrides as Record<string, boolean>)
        : undefined,
  };
}

function buildAccessKeyUpdateFields(record: AccessKeyRecord) {
  const maxDevicesVal =
    typeof record.maxDevices === 'number' && record.maxDevices >= 1
      ? Math.min(10000, Math.floor(record.maxDevices))
      : null;

  const platformVal =
    record.platform === 'iOS' ||
    record.platform === 'Android' ||
    record.platform === 'iOS & Android' ||
    record.platform === 'All Devices'
      ? record.platform
      : 'iOS & Android';

  const headshotVal =
    typeof record.headshotRate === 'number'
      ? Math.max(0, Math.min(100, Math.round(record.headshotRate)))
      : 100;

  return {
    planName: clampStr(record.planName || 'Pro Plan', 64, 'Pro Plan') || 'Pro Plan',
    platform: platformVal,
    state:
      record.state === 'paused' || record.state === 'revoked' ? record.state : 'active',
    expiresAtMs: typeof record.expiresAt === 'number' ? record.expiresAt : null,
    maxDevices: maxDevicesVal,
    boundDevices: stripUndefinedDeep((record.boundDevices ?? []).slice(0, 50)),
    boundDeviceId: record.boundDeviceId ? clampStr(record.boundDeviceId, 128) : null,
    boundDeviceLabel: record.boundDeviceLabel ? clampStr(record.boundDeviceLabel, 128) : null,
    boundAtMs: typeof record.boundAt === 'number' ? record.boundAt : null,
    lastSignInAtMs: typeof record.lastSignInAt === 'number' ? record.lastSignInAt : null,
    note: clampStr(record.note ?? '', 240, ''),
    selectedServerId: record.selectedServerId ? clampStr(record.selectedServerId, 128) : null,
    selectedDeviceOs: record.selectedDeviceOs ? clampStr(record.selectedDeviceOs, 16) : null,
    selectedClientApp: record.selectedClientApp ? clampStr(record.selectedClientApp, 32) : null,
    connectedAtMs: typeof record.connectedAt === 'number' ? record.connectedAt : null,
    headshotRate: headshotVal,
    selectedSkinId: record.selectedSkinId ? clampStr(record.selectedSkinId, 64) : null,
    aimbotState: record.aimbotState ? stripUndefinedDeep(record.aimbotState) : null,
    optionOverrides: record.optionOverrides ? stripUndefinedDeep(record.optionOverrides) : null,
  };
}

export async function fetchAccessKeyByCodeFromFirestore(
  rawKey: string
): Promise<AccessKeyRecord | null> {
  const keyCode = normalizeFirestoreKeyCode(rawKey);
  if (!keyCode) return null;
  const path = `access_keys/${keyCode}`;
  try {
    const snap = await getDoc(doc(db, 'access_keys', keyCode));
    if (!snap.exists()) return null;
    return docToAccessKeyRecord(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllAdminAccessKeysFromFirestore(): Promise<AccessKeyRecord[]> {
  const user = auth.currentUser;
  if (!user || !isVerifiedAdminUser(user)) return [];

  const path = 'access_keys';
  try {
    const q = query(collection(db, 'access_keys'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => docToAccessKeyRecord(d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertAccessKeyToFirestore(record: AccessKeyRecord): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isVerifiedAdminUser(user)) return;

  const keyCode = normalizeFirestoreKeyCode(record.key);
  if (!keyCode) return;

  const path = `access_keys/${keyCode}`;
  const ref = doc(db, 'access_keys', keyCode);
  const mutableFields = buildAccessKeyUpdateFields(record);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: sanitizeId(record.id, 'key'),
        key: keyCode,
        createdAtMs: typeof record.createdAt === 'number' ? record.createdAt : Date.now(),
        ownerUid: sanitizeId(user.uid, 'admin'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        ...mutableFields,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAccessKeyFromFirestore(rawKey: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isVerifiedAdminUser(user)) return;

  const keyCode = normalizeFirestoreKeyCode(rawKey);
  if (!keyCode) return;

  const path = `access_keys/${keyCode}`;
  try {
    await deleteDoc(doc(db, 'access_keys', keyCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
