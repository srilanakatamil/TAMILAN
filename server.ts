import crypto from 'crypto';
import express from 'express';
import dns from 'dns/promises';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';
const STORE_PATH = path.resolve(__dirname, '.tamilan_live_store.json');
const SESSION_SECRET_PATH = path.resolve(__dirname, '.tamilan_session_secret');
const WARP_CACHE_PATH = path.resolve(__dirname, '.tamilan_warp_account.json');
const FIREBASE_CONFIG_PATH = path.resolve(__dirname, 'firebase-applet-config.json');

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

let firebaseCfg: FirebaseAppletConfig = {};
try {
  if (fs.existsSync(FIREBASE_CONFIG_PATH)) {
    firebaseCfg = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8')) as FirebaseAppletConfig;
  }
} catch {
  firebaseCfg = {};
}

function decodeFirestoreValue(val: Record<string, unknown> | undefined): unknown {
  if (!val || typeof val !== 'object') return null;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('arrayValue' in val) {
    const arr = (val.arrayValue as { values?: Record<string, unknown>[] } | undefined)?.values;
    return Array.isArray(arr) ? arr.map((item) => decodeFirestoreValue(item)) : [];
  }
  if ('mapValue' in val) {
    const fields = (val.mapValue as { fields?: Record<string, Record<string, unknown>> } | undefined)?.fields;
    const out: Record<string, unknown> = {};
    if (fields && typeof fields === 'object') {
      for (const [k, v] of Object.entries(fields)) {
        out[k] = decodeFirestoreValue(v);
      }
    }
    return out;
  }
  return null;
}

async function fetchFirestoreDocRest(docPath: string): Promise<Record<string, unknown> | null> {
  if (!firebaseCfg.projectId || !firebaseCfg.firestoreDatabaseId) return null;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseCfg.projectId
  )}/databases/${encodeURIComponent(firebaseCfg.firestoreDatabaseId)}/documents/${docPath}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const resp = await fetch(url, { signal: ctrl.signal });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { fields?: Record<string, Record<string, unknown>> };
    if (!json.fields || typeof json.fields !== 'object') return null;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(json.fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

let lastFirestoreConfigFetchAt = 0;
const lastFirestoreKeyFetchAt = new Map<string, number>();

async function hydrateFromFirestore(rawKey?: string): Promise<void> {
  if (!firebaseCfg.projectId || !firebaseCfg.firestoreDatabaseId) return;
  const now = Date.now();

  if (now - lastFirestoreConfigFetchAt > 15_000) {
    lastFirestoreConfigFetchAt = now;
    const cfgDoc = await fetchFirestoreDocRest('portal/config');
    if (cfgDoc) {
      const cfgTs = typeof cfgDoc.updatedAtMs === 'number' ? cfgDoc.updatedAtMs : now;
      if (!liveStore.hasAdminSync || cfgTs >= liveStore.updatedAt) {
        liveStore.settings = sanitizePublicSettings(cfgDoc, liveStore.settings);
        if (Array.isArray(cfgDoc.servers) && cfgDoc.servers.length > 0) {
          liveStore.servers = cfgDoc.servers as SyncServerNode[];
        }
        if (Array.isArray(cfgDoc.options) && cfgDoc.options.length > 0) {
          liveStore.options = cfgDoc.options as Record<string, unknown>[];
        }
        if (Array.isArray(cfgDoc.resources)) {
          liveStore.resources = cfgDoc.resources as Record<string, unknown>[];
        }
        liveStore.updatedAt = Math.max(liveStore.updatedAt, cfgTs);
        liveStore.hasAdminSync = true;
      }
    }
  }

  if (rawKey) {
    const normalized = rawKey.trim().toUpperCase();
    if (/^[A-Z0-9_\-]{4,64}$/.test(normalized)) {
      const lastKeyTs = lastFirestoreKeyFetchAt.get(normalized) ?? 0;
      const existsLocal = liveStore.keys.some((k) => k.key.trim().toUpperCase() === normalized);
      if (!existsLocal || now - lastKeyTs > 15_000) {
        lastFirestoreKeyFetchAt.set(normalized, now);
        const keyDoc = await fetchFirestoreDocRest(`access_keys/${encodeURIComponent(normalized)}`);
        if (keyDoc && typeof keyDoc.key === 'string') {
          const syncedKey: SyncKeyRecord = {
            id: typeof keyDoc.id === 'string' ? keyDoc.id : `key_${normalized}`,
            key: keyDoc.key,
            planName: typeof keyDoc.planName === 'string' ? keyDoc.planName : 'Pro Plan',
            platform: typeof keyDoc.platform === 'string' ? keyDoc.platform : 'iOS & Android',
            state:
              keyDoc.state === 'paused' || keyDoc.state === 'revoked' || keyDoc.state === 'active'
                ? keyDoc.state
                : 'active',
            createdAt: typeof keyDoc.createdAtMs === 'number' ? keyDoc.createdAtMs : now,
            expiresAt: typeof keyDoc.expiresAtMs === 'number' ? keyDoc.expiresAtMs : null,
            maxDevices: typeof keyDoc.maxDevices === 'number' ? keyDoc.maxDevices : null,
            boundDevices: Array.isArray(keyDoc.boundDevices)
              ? (keyDoc.boundDevices as { id: string; label: string; boundAt: number }[])
              : [],
            boundDeviceId: typeof keyDoc.boundDeviceId === 'string' ? keyDoc.boundDeviceId : null,
            boundDeviceLabel: typeof keyDoc.boundDeviceLabel === 'string' ? keyDoc.boundDeviceLabel : null,
            boundAt: typeof keyDoc.boundAtMs === 'number' ? keyDoc.boundAtMs : null,
            lastSignInAt: typeof keyDoc.lastSignInAtMs === 'number' ? keyDoc.lastSignInAtMs : null,
            note: typeof keyDoc.note === 'string' ? keyDoc.note : '',
            connectedAt: typeof keyDoc.connectedAtMs === 'number' ? keyDoc.connectedAtMs : null,
            selectedServerId: typeof keyDoc.selectedServerId === 'string' ? keyDoc.selectedServerId : undefined,
          };
          const idx = liveStore.keys.findIndex(
            (k) => k.key.trim().toUpperCase() === normalized || k.id === syncedKey.id
          );
          if (idx >= 0) {
            liveStore.keys[idx] = { ...liveStore.keys[idx], ...syncedKey };
          } else {
            liveStore.keys.unshift(syncedKey);
          }
        }
      }
    }
  }
}

interface WarpAccount {
  privateKey: string;
  peerPublicKey: string;
  v4: string;
  v6: string;
  reserved: string;
  createdAt: number;
}

let cachedWarpAccount: WarpAccount | null = null;
let warpProvisionPromise: Promise<WarpAccount | null> | null = null;

function loadWarpCacheFromDisk(): WarpAccount | null {
  try {
    if (fs.existsSync(WARP_CACHE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(WARP_CACHE_PATH, 'utf8')) as Partial<WarpAccount>;
      if (parsed.privateKey && parsed.peerPublicKey && parsed.v4 && parsed.v6) {
        return {
          privateKey: parsed.privateKey,
          peerPublicKey: parsed.peerPublicKey,
          v4: parsed.v4,
          v6: parsed.v6,
          reserved: parsed.reserved || '0,0,0',
          createdAt: Number(parsed.createdAt) || Date.now(),
        };
      }
    }
  } catch {
    // ignore corrupt cache
  }
  return null;
}

async function getOrProvisionWarpAccount(): Promise<WarpAccount | null> {
  if (cachedWarpAccount) return cachedWarpAccount;
  const fromDisk = loadWarpCacheFromDisk();
  if (fromDisk) {
    cachedWarpAccount = fromDisk;
    return fromDisk;
  }
  if (warpProvisionPromise) return warpProvisionPromise;

  warpProvisionPromise = (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    try {
      const { publicKey, privateKey } = crypto.generateKeyPairSync('x25519');
      const pubRaw = publicKey.export({ type: 'spki', format: 'der' }).subarray(-32).toString('base64');
      const privRaw = privateKey.export({ type: 'pkcs8', format: 'der' }).subarray(-32).toString('base64');

      const resp = await fetch('https://api.cloudflareclient.com/v0a2158/reg', {
        method: 'POST',
        signal: ctrl.signal,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'okhttp/3.12.1',
          'CF-Client-Version': 'a-6.11-2223',
        },
        body: JSON.stringify({
          key: pubRaw,
          install_id: '',
          fcm_token: '',
          tos: new Date().toISOString(),
          model: 'Android',
          type: 'Android',
          locale: 'en_US',
        }),
      });
      if (!resp.ok) return null;
      const data = (await resp.json()) as {
        config?: {
          client_id?: string;
          peers?: { public_key?: string }[];
          interface?: { addresses?: { v4?: string; v6?: string } };
        };
      };
      const peerPub = data?.config?.peers?.[0]?.public_key;
      const v4 = data?.config?.interface?.addresses?.v4;
      const v6 = data?.config?.interface?.addresses?.v6;
      const cid = data?.config?.client_id || '';
      if (!peerPub || !v4 || !v6) return null;

      const reservedBytes = cid ? Array.from(Buffer.from(cid, 'base64')).slice(0, 3) : [0, 0, 0];
      const account: WarpAccount = {
        privateKey: privRaw,
        peerPublicKey: peerPub,
        v4,
        v6,
        reserved: reservedBytes.join(','),
        createdAt: Date.now(),
      };
      cachedWarpAccount = account;
      try {
        fs.writeFileSync(WARP_CACHE_PATH, JSON.stringify(account, null, 2), { mode: 0o600 });
      } catch {
        // ignore read-only fs
      }
      return account;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      warpProvisionPromise = null;
    }
  })();

  return warpProvisionPromise;
}

function buildWarpWireGuardUri(account: WarpAccount, hostPort: string, label: string): string {
  const priv = encodeURIComponent(account.privateKey);
  const pub = encodeURIComponent(account.peerPublicKey);
  // Happ Android requires raw IPv4 CIDR (no IPv6 on VoLTE IPv4 carriers) & raw comma-separated reserved bytes
  const addr = `${account.v4}/32`;
  const reserved = account.reserved.replace(/[^0-9,]/g, '') || '0,0,0';
  return `wireguard://${priv}@${hostPort}?publickey=${pub}&address=${addr}&reserved=${reserved}&mtu=1280#${encodeURIComponent(label)}`;
}

function loadOrCreateSessionSecret(): string {
  try {
    if (fs.existsSync(SESSION_SECRET_PATH)) {
      const existing = fs.readFileSync(SESSION_SECRET_PATH, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
  } catch {
    // fallback to creating a new secret
  }
  const fresh = crypto.randomBytes(32).toString('hex');
  try {
    fs.writeFileSync(SESSION_SECRET_PATH, fresh, { mode: 0o600 });
  } catch {
    // ignore read-only fs
  }
  return fresh;
}

const SESSION_SECRET = loadOrCreateSessionSecret();

function signSessionToken(payload: string): string {
  const b64 = Buffer.from(payload, 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(b64).digest('base64url');
  return `${b64}.${sig}`;
}

function verifySessionToken(token: string | undefined): string | null {
  if (!token || !token.includes('.')) return null;
  const [b64, sig] = token.split('.', 2);
  if (!b64 || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(b64).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    return Buffer.from(b64, 'base64url').toString('utf8');
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      out[decodeURIComponent(k)] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

function setLongLivedCookie(
  req: express.Request,
  res: express.Response,
  name: string,
  value: string | null
): void {
  const isHttps = req.secure || String(req.get('x-forwarded-proto') || '').includes('https');
  const parts = [
    `${encodeURIComponent(name)}=${value === null ? '' : encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    value === null ? 'Max-Age=0' : 'Max-Age=34560000',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) parts.push('Secure');
  res.append('Set-Cookie', parts.join('; '));
}

const VPN_URI_RE = /^(vless|vmess|trojan|ss|ssr|hysteria|hysteria2|hy2|tuic|wg|ovpn):\/\//i;

function isPrivateIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!clean) return true;
  if (clean === '::1' || clean === '::' || clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('fe80:')) {
    return true;
  }
  const v4 = clean.startsWith('::ffff:') ? clean.slice(7) : clean;
  const parts = v4.split('.').map(Number);
  if (parts.length === 4 && parts.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) {
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
  }
  return false;
}

async function isPublicReachableHost(hostname: string): Promise<{ ok: boolean; ip?: string }> {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return { ok: false };
  }
  if (net.isIP(host)) {
    return isPrivateIp(host) ? { ok: false } : { ok: true, ip: host };
  }
  try {
    const records = await dns.lookup(host, { all: true });
    if (!records.length) return { ok: false };
    for (const rec of records) {
      if (isPrivateIp(rec.address)) return { ok: false };
    }
    return { ok: true, ip: records[0].address };
  } catch {
    return { ok: false };
  }
}

function extractVpnUrisFromText(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const collect = (text: string) =>
    text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => VPN_URI_RE.test(l));

  const direct = collect(trimmed);
  if (direct.length > 0) return direct;

  // Try base64 decoding (standard Happ / V2Ray subscription format)
  try {
    const compact = trimmed.replace(/\s+/g, '');
    if (/^[A-Za-z0-9+/=_-]{16,}$/.test(compact)) {
      const normalized = compact.replace(/-/g, '+').replace(/_/g, '/');
      const decoded = Buffer.from(normalized, 'base64').toString('utf8');
      return collect(decoded);
    }
  } catch {
    // ignore malformed base64
  }
  return [];
}

async function fetchUpstreamSubNodes(rawUrl: string, selfHost: string): Promise<string[]> {
  const cleaned = rawUrl.trim().replace(/^happ:\/\/add\//i, '');
  if (!/^https?:\/\//i.test(cleaned)) return [];
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return [];
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return [];
  if (parsed.host.toLowerCase() === selfHost.toLowerCase()) return [];

  const check = await isPublicReachableHost(parsed.hostname);
  if (!check.ok) return [];

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const resp = await fetch(parsed.toString(), {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'Happ/2.0 (Android)' },
    });
    if (!resp.ok) return [];
    const text = (await resp.text()).slice(0, 200_000);
    return extractVpnUrisFromText(text).slice(0, 40);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function parseNodeHostPort(rawLine: string): { host: string; port: number } | null {
  const line = rawLine.trim();
  if (/^vmess:\/\//i.test(line)) {
    try {
      const b64 = line.slice(8).trim().replace(/-/g, '+').replace(/_/g, '/');
      const obj = JSON.parse(Buffer.from(b64, 'base64').toString('utf8')) as {
        add?: string;
        port?: string | number;
      };
      if (obj.add) return { host: String(obj.add).trim(), port: Number(obj.port) || 443 };
    } catch {
      return null;
    }
  }
  if (VPN_URI_RE.test(line)) {
    try {
      const u = new URL(line);
      if (u.hostname) return { host: u.hostname, port: Number(u.port) || 443 };
    } catch {
      return null;
    }
  }
  const m = line.match(/^([a-zA-Z0-9.-]+):(\d{1,5})$/);
  if (m) {
    return { host: m[1], port: Number(m[2]) };
  }
  return null;
}

function testTcpConnect(host: string, port: number, timeoutMs = 4000): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  return new Promise((resolve) => {
    const started = Date.now();
    const socket = net.createConnection({ host, port });
    let settled = false;
    const finish = (ok: boolean, error?: string) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({ ok, latencyMs: Date.now() - started, error });
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false, 'Connection timed out'));
    socket.once('error', (err) => finish(false, err.message));
  });
}

interface SyncServerNode {
  id: string;
  name: string;
  region: string;
  flag?: string;
  endpoint: string;
  protocol: string;
  latencyMs?: number;
  loadPercent?: number;
  status: string;
  recommended?: boolean;
}

interface SyncKeyRecord {
  id: string;
  key: string;
  planName?: string;
  platform?: string;
  state: string;
  createdAt?: number;
  expiresAt: number | null;
  maxDevices?: number | null;
  boundDevices?: { id: string; label: string; boundAt: number }[];
  boundDeviceId?: string | null;
  boundDeviceLabel?: string | null;
  boundAt?: number | null;
  lastSignInAt?: number | null;
  note?: string;
  connectedAt: number | null;
  customHappLink?: string;
  selectedServerId?: string;
  selectedDeviceOs?: string;
  selectedClientApp?: string;
  hasHappInstalled?: boolean;
  optionOverrides?: Record<string, boolean>;
}

interface PublicPortalSettings {
  brandPrimary: string;
  brandAccent: string;
  editionLabel?: string;
  footerLabel?: string;
  happProfileName: string;
  happSchemeTemplate?: string;
  customHappLink: string;
  enforceDeviceLock?: boolean;
  updateVersion: string;
  updateTitle?: string;
  updateNote?: string;
  updateCode?: string;
  updatedAt: number;
}

interface LivePortalStore {
  hasAdminSync: boolean;
  updatedAt: number;
  settings: PublicPortalSettings;
  servers: SyncServerNode[];
  keys: SyncKeyRecord[];
  options: Record<string, unknown>[];
  resources: Record<string, unknown>[];
}

const DEFAULT_LIVE_STORE: LivePortalStore = {
  hasAdminSync: false,
  updatedAt: 0,
  settings: {
    brandPrimary: 'TAMILAN',
    brandAccent: 'PRO',
    editionLabel: 'ULTIMATE',
    footerLabel: 'TAMILAN · ULTIMATE · IOS & ANDROID',
    happProfileName: 'TAMILAN-PRO',
    happSchemeTemplate: 'happ://add/{URI}',
    customHappLink: '',
    enforceDeviceLock: true,
    updateVersion: '2.0',
    updateTitle: 'Sri Lanka & Multi-VPN Ready',
    updateNote: 'Live auto-sync enabled between Admin, Customer & Happ VPN.',
    updateCode: '',
    updatedAt: 0,
  },
  servers: [
    {
      id: 'srv_lka_01',
      name: 'Sri Lanka · Colombo',
      region: 'Colombo, Sri Lanka',
      flag: 'LK',
      endpoint: 'lk-cmb-01.tamilan.net:443',
      protocol: 'VLESS',
      latencyMs: 18,
      loadPercent: 21,
      status: 'online',
      recommended: true,
    },
    {
      id: 'srv_ind_01',
      name: 'India · Chennai',
      region: 'Chennai, India',
      flag: 'IN',
      endpoint: 'in-core-01.tamilan.net:443',
      protocol: 'VLESS',
      latencyMs: 13,
      loadPercent: 24,
      status: 'online',
      recommended: true,
    },
    {
      id: 'srv_sgp_01',
      name: 'Singapore · Core',
      region: 'Singapore',
      flag: 'SG',
      endpoint: 'sg-sin-02.tamilan.net:443',
      protocol: 'VLESS',
      latencyMs: 28,
      loadPercent: 39,
      status: 'online',
    },
  ],
  keys: [
    {
      id: 'key_vip_2026',
      key: 'TAMILAN-VIP-2026',
      planName: 'TAMILAN Ultimate',
      platform: 'iOS & Android',
      state: 'active',
      expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
      connectedAt: Date.now(),
    },
    {
      id: 'key_lifetime_01',
      key: 'TAMILAN-GOLD-8842',
      planName: 'Lifetime Ultimate',
      platform: 'All Devices',
      state: 'active',
      expiresAt: null,
      connectedAt: Date.now(),
    },
    {
      id: 'key_weekly_02',
      key: 'TAMILAN-7D-491K',
      planName: '7-Day Express',
      platform: 'Android',
      state: 'active',
      expiresAt: Date.now() + 4 * 24 * 60 * 60 * 1000,
      connectedAt: Date.now(),
    },
    {
      id: 'key_paused_03',
      key: 'TAMILAN-PAUS-771Q',
      planName: 'VIP 30 Days',
      platform: 'iOS',
      state: 'paused',
      expiresAt: Date.now() + 21 * 24 * 60 * 60 * 1000,
      connectedAt: null,
    },
    {
      id: 'key_expired_04',
      key: 'TAMILAN-OLD-330M',
      planName: 'Trial 3 Days',
      platform: 'Android',
      state: 'active',
      expiresAt: Date.now() - 7 * 24 * 60 * 60 * 1000,
      connectedAt: null,
    },
  ],
  options: [],
  resources: [],
};

function loadPersistedStore(): LivePortalStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<LivePortalStore>;
      if (parsed && parsed.settings && Array.isArray(parsed.servers) && Array.isArray(parsed.keys)) {
        return {
          hasAdminSync: Boolean(parsed.hasAdminSync),
          updatedAt: Number(parsed.updatedAt) || 0,
          settings: { ...DEFAULT_LIVE_STORE.settings, ...parsed.settings },
          servers: parsed.servers,
          keys: parsed.keys,
          options: Array.isArray(parsed.options) ? parsed.options : [],
          resources: Array.isArray(parsed.resources) ? parsed.resources : [],
        };
      }
    }
  } catch {
    // ignore corrupt local cache and fall back to default
  }
  return structuredClone(DEFAULT_LIVE_STORE);
}

function persistStore(store: LivePortalStore): void {
  try {
    fs.writeFileSync(STORE_PATH, JSON.stringify(store), 'utf-8');
  } catch {
    // ignore read-only disk environments
  }
}

let liveStore: LivePortalStore = loadPersistedStore();

function formatRemainingBrief(remainingSec: number | null): string {
  if (remainingSec === null) return 'Lifetime';
  if (remainingSec <= 0) return 'Expired';
  const days = Math.floor(remainingSec / 86400);
  const hours = Math.floor((remainingSec % 86400) / 3600);
  const mins = Math.floor((remainingSec % 3600) / 60);
  const secs = remainingSec % 60;
  if (days > 0) return `${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatDateTimeDot(unixSec: number): string {
  const d = new Date(unixSec * 1000);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy} ${hh}:${mi}`;
}

function deterministicUuid(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < seed.length; i++) {
    h1 = Math.imul(h1 ^ seed.charCodeAt(i), 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ seed.charCodeAt(i), 0x85ebca6b) >>> 0;
  }
  const hex = (
    h1.toString(16).padStart(8, '0') +
    h2.toString(16).padStart(8, '0') +
    (h1 ^ h2).toString(16).padStart(8, '0') +
    ((h1 + h2) >>> 0).toString(16).padStart(8, '0')
  ).slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function buildVlessLine(server: SyncServerNode, keyCode: string, brandTitle: string): string {
  const [rawHost, rawPort] = server.endpoint.split(':');
  const host = (rawHost || 'lk-cmb-01.tamilan.net').trim();
  const port = Number(rawPort) || 443;
  const uuid = deterministicUuid(`${keyCode}:${server.id}`);
  const label = encodeURIComponent(`${brandTitle} · ${server.name}`);
  return `vless://${uuid}@${host}:${port}?encryption=none&security=tls&type=ws&sni=${encodeURIComponent(host)}&host=${encodeURIComponent(host)}&path=%2F#${label}`;
}

function evaluateSubKey(rawKey: string, forceOff: boolean) {
  const normalized = rawKey.trim().toUpperCase();
  const matched = liveStore.keys.find((k) => k.key.trim().toUpperCase() === normalized) ?? null;
  const brandTitle = `${liveStore.settings.brandPrimary} ${liveStore.settings.brandAccent}`.trim();
  const nowMs = Date.now();
  const nowSec = Math.floor(nowMs / 1000);
  const isExpired = matched?.expiresAt != null && matched.expiresAt <= nowMs;
  const isActive = !forceOff && Boolean(matched) && matched?.state === 'active' && !isExpired;
  const expireSec = matched?.expiresAt ? Math.floor(matched.expiresAt / 1000) : null;
  const remainingSec = expireSec !== null ? Math.max(0, expireSec - nowSec) : null;
  const announceText = isActive
    ? expireSec !== null
      ? `✅ ${brandTitle} Active · ⏱ ${formatRemainingBrief(remainingSec)} left · Exp: ${formatDateTimeDot(expireSec)} · Autoupdate 1h`
      : `✅ ${brandTitle} Active · Lifetime · Autoupdate 1h · v${liveStore.settings.updateVersion}`
    : '⛔ Subscription is inactive — reconnect or contact support.';

  return {
    matched,
    brandTitle,
    nowMs,
    nowSec,
    isExpired,
    isActive,
    expireSec,
    remainingSec,
    announceText,
  };
}

function sanitizePublicSettings(raw: Record<string, unknown>, prev: PublicPortalSettings): PublicPortalSettings {
  const str = (v: unknown, fallback: string, maxLen: number) =>
    typeof v === 'string' ? v.trim().slice(0, maxLen) : fallback;

  return {
    brandPrimary: str(raw.brandPrimary, prev.brandPrimary, 40) || 'TAMILAN',
    brandAccent: str(raw.brandAccent, prev.brandAccent, 40) || 'PRO',
    editionLabel: str(raw.editionLabel, prev.editionLabel ?? 'ULTIMATE', 40),
    footerLabel: str(raw.footerLabel, prev.footerLabel ?? 'TAMILAN · ULTIMATE · IOS & ANDROID', 120),
    happProfileName: str(raw.happProfileName, prev.happProfileName, 40) || 'TAMILAN-PRO',
    happSchemeTemplate: str(raw.happSchemeTemplate, prev.happSchemeTemplate ?? 'happ://add/{URI}', 120),
    customHappLink: str(raw.customHappLink, prev.customHappLink, 8192),
    enforceDeviceLock:
      typeof raw.enforceDeviceLock === 'boolean' ? raw.enforceDeviceLock : prev.enforceDeviceLock,
    updateVersion: str(raw.updateVersion, prev.updateVersion, 20) || '2.0',
    updateTitle: str(raw.updateTitle, prev.updateTitle ?? '', 120),
    updateNote: str(raw.updateNote, prev.updateNote ?? '', 500),
    updateCode: str(raw.updateCode, prev.updateCode ?? '', 4000),
    updatedAt: typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : Date.now(),
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  // Persistent 400-day signed server cookies so Admin & Customer logins NEVER cut out across browsers/WebViews
  app.post('/api/session/admin', (req, res) => {
    const username = String((req.body as { username?: string } | null)?.username || '').trim();
    if (!username || username.length > 80) {
      res.status(400).json({ ok: false });
      return;
    }
    const token = signSessionToken(JSON.stringify({ role: 'admin', u: username, ts: Date.now() }));
    setLongLivedCookie(req, res, 'tamilan_srv_admin', token);
    res.json({ ok: true, authenticated: true, username });
  });

  app.get('/api/session/admin', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const cookies = parseCookies(req.headers.cookie);
    const raw = verifySessionToken(cookies['tamilan_srv_admin']);
    if (!raw) {
      res.json({ authenticated: false });
      return;
    }
    try {
      const parsed = JSON.parse(raw) as { role?: string; u?: string };
      if (parsed.role === 'admin' && parsed.u) {
        const renewed = signSessionToken(JSON.stringify({ role: 'admin', u: parsed.u, ts: Date.now() }));
        setLongLivedCookie(req, res, 'tamilan_srv_admin', renewed);
        res.json({ authenticated: true, username: parsed.u });
        return;
      }
    } catch {
      // ignore invalid payload
    }
    res.json({ authenticated: false });
  });

  app.delete('/api/session/admin', (req, res) => {
    setLongLivedCookie(req, res, 'tamilan_srv_admin', null);
    res.json({ ok: true });
  });

  app.post('/api/session/customer', (req, res) => {
    const body = req.body as { keyId?: string; keyCode?: string } | null;
    const keyId = String(body?.keyId || '').trim();
    const keyCode = String(body?.keyCode || '').trim();
    if (!keyId || keyId.length > 100) {
      res.status(400).json({ ok: false });
      return;
    }
    const token = signSessionToken(JSON.stringify({ role: 'customer', k: keyId, c: keyCode, ts: Date.now() }));
    setLongLivedCookie(req, res, 'tamilan_srv_customer', token);
    res.json({ ok: true, authenticated: true, keyId });
  });

  app.get('/api/session/customer', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const cookies = parseCookies(req.headers.cookie);
    const raw = verifySessionToken(cookies['tamilan_srv_customer']);
    if (!raw) {
      res.json({ authenticated: false });
      return;
    }
    try {
      const parsed = JSON.parse(raw) as { role?: string; k?: string; c?: string };
      if (parsed.role === 'customer' && parsed.k) {
        const renewed = signSessionToken(JSON.stringify({ role: 'customer', k: parsed.k, c: parsed.c || '', ts: Date.now() }));
        setLongLivedCookie(req, res, 'tamilan_srv_customer', renewed);
        res.json({ authenticated: true, keyId: parsed.k, keyCode: parsed.c || '' });
        return;
      }
    } catch {
      // ignore
    }
    res.json({ authenticated: false });
  });

  app.delete('/api/session/customer', (req, res) => {
    setLongLivedCookie(req, res, 'tamilan_srv_customer', null);
    res.json({ ok: true });
  });

  // Admin publishes live portal updates (never accepts/stores admin credentials; preserves ALL keys without dropping any)
  app.post('/api/sync-admin', (req, res) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ ok: false, error: 'Invalid payload' });
      return;
    }

    const nowMs = Date.now();
    if (body.settings && typeof body.settings === 'object') {
      liveStore.settings = sanitizePublicSettings(
        body.settings as Record<string, unknown>,
        liveStore.settings
      );
    }
    if (Array.isArray(body.servers) && body.servers.length > 0) {
      liveStore.servers = (body.servers as SyncServerNode[]).slice(0, 200);
    }
    if (Array.isArray(body.keys) && body.keys.length > 0) {
      const incoming = body.keys as SyncKeyRecord[];
      const deletedIds = new Set(
        Array.isArray(body.deletedKeyIds) ? (body.deletedKeyIds as string[]) : []
      );
      const merged = new Map<string, SyncKeyRecord>();
      for (const existing of liveStore.keys) {
        if (!deletedIds.has(existing.id)) {
          merged.set(existing.id, existing);
        }
      }
      for (const k of incoming) {
        if (k && k.id && !deletedIds.has(k.id)) {
          merged.set(k.id, k);
        }
      }
      liveStore.keys = Array.from(merged.values());
    }
    if (Array.isArray(body.options)) {
      liveStore.options = (body.options as Record<string, unknown>[]).slice(0, 200);
    }
    if (Array.isArray(body.resources)) {
      liveStore.resources = (body.resources as Record<string, unknown>[]).slice(0, 200);
    }

    const incomingTs =
      typeof body.updatedAt === 'number' && Number.isFinite(body.updatedAt) ? body.updatedAt : nowMs;
    liveStore.updatedAt = Math.max(liveStore.updatedAt + 1, incomingTs);
    liveStore.settings.updatedAt = liveStore.updatedAt;
    liveStore.hasAdminSync = true;
    persistStore(liveStore);

    res.json({ ok: true, updatedAt: liveStore.updatedAt });
  });

  // Narrow Customer heartbeat: updates only their own connection timer / server / custom link / device binding
  app.post('/api/customer-heartbeat', (req, res) => {
    const body = req.body as {
      keyId?: string;
      key?: string;
      connectedAt?: number | null;
      selectedServerId?: string;
      customHappLink?: string;
      boundDevice?: { id: string; label: string; boundAt: number };
    } | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ ok: false });
      return;
    }
    const target = liveStore.keys.find(
      (k) =>
        (body.keyId && k.id === body.keyId) ||
        (body.key && k.key.trim().toUpperCase() === body.key.trim().toUpperCase())
    );
    if (target) {
      if (body.connectedAt === null || typeof body.connectedAt === 'number') {
        target.connectedAt = body.connectedAt;
      }
      if (typeof body.selectedServerId === 'string' && body.selectedServerId.trim()) {
        target.selectedServerId = body.selectedServerId.trim().slice(0, 64);
      }
      if (typeof body.customHappLink === 'string') {
        target.customHappLink = body.customHappLink.trim().slice(0, 8192);
      }
      if (body.boundDevice && typeof body.boundDevice.id === 'string' && body.boundDevice.id.trim()) {
        const list = Array.isArray(target.boundDevices) ? target.boundDevices : [];
        if (!list.some((d) => d.id === body.boundDevice!.id)) {
          list.push({
            id: body.boundDevice.id.slice(0, 64),
            label: String(body.boundDevice.label || 'Device').slice(0, 80),
            boundAt: Number(body.boundDevice.boundAt) || Date.now(),
          });
          target.boundDevices = list;
          if (!target.boundDeviceId) {
            target.boundDeviceId = body.boundDevice.id.slice(0, 64);
            target.boundDeviceLabel = String(body.boundDevice.label || 'Device').slice(0, 80);
            target.boundAt = Number(body.boundDevice.boundAt) || Date.now();
          }
        }
      }
      persistStore(liveStore);
    }
    res.json({ ok: true, updatedAt: liveStore.updatedAt });
  });

  // Live public portal state polled by Customer devices for automatic real-time updates (zero admin secrets)
  app.get('/api/live-state', async (_req, res) => {
    await hydrateFromFirestore();
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      hasAdminSync: liveStore.hasAdminSync,
      updatedAt: liveStore.updatedAt,
      settings: liveStore.settings,
      servers: liveStore.servers,
      keys: liveStore.keys,
      options: liveStore.options,
      resources: liveStore.resources,
    });
  });

  // Live JSON subscription status for web Happ timer card synchronization
  app.get('/api/sub-status', async (req, res) => {
    const rawKey = String(req.query.key || 'TAMILAN-VIP-2026');
    await hydrateFromFirestore(rawKey);
    const forceOff = String(req.query.status || '').toLowerCase() === 'off';
    const info = evaluateSubKey(rawKey, forceOff);
    const primaryOnline =
      liveStore.servers.find((s) => s.status === 'online') ?? DEFAULT_LIVE_STORE.servers[0];

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      active: info.isActive,
      brandTitle: info.brandTitle,
      serverNowMs: info.nowMs,
      expiresAtMs: info.matched?.expiresAt ?? null,
      connectedAtMs: info.matched?.connectedAt ?? null,
      remainingSec: info.remainingSec,
      updateIntervalHours: 1,
      updatedAt: liveStore.updatedAt,
      announce: info.announceText,
      nodeLabel: info.isActive
        ? `${info.brandTitle} ON · ${primaryOnline.name}`
        : `${info.brandTitle} OFF`,
    });
  });

  // SSRF-safe VPN node / subscription reachability tester for Admin panel
  app.post('/api/test-node', async (req, res) => {
    const rawInput = String((req.body as { input?: string } | null)?.input || '').trim();
    if (!rawInput) {
      res.status(400).json({ ok: false, message: 'Paste a VLESS/VMess/Trojan/SS URI or HTTPS subscription URL first.' });
      return;
    }

    const selfHost = String(req.get('host') || '');
    const cleaned = rawInput.replace(/^happ:\/\/add\//i, '').trim();

    // Case 1: Upstream HTTP(S) subscription link
    if (/^https?:\/\//i.test(cleaned) && !rawInput.includes('\n')) {
      const nodes = await fetchUpstreamSubNodes(cleaned, selfHost);
      if (nodes.length === 0) {
        res.json({
          ok: false,
          message: 'Could not load working VLESS/VMess/Trojan/SS nodes from this subscription URL.',
        });
        return;
      }
      const firstNode = parseNodeHostPort(nodes[0]);
      if (firstNode) {
        const pub = await isPublicReachableHost(firstNode.host);
        if (pub.ok && pub.ip) {
          const probe = await testTcpConnect(pub.ip, firstNode.port);
          res.json({
            ok: probe.ok,
            host: firstNode.host,
            port: firstNode.port,
            latencyMs: probe.latencyMs,
            nodeCount: nodes.length,
            message: probe.ok
              ? `ONLINE · ${nodes.length} real node(s) loaded (${firstNode.host}:${firstNode.port} · ${probe.latencyMs} ms) — Happ will turn ON!`
              : `Loaded ${nodes.length} node(s), but ${firstNode.host}:${firstNode.port} did not respond (${probe.error}).`,
          });
          return;
        }
      }
      res.json({
        ok: true,
        nodeCount: nodes.length,
        message: `Loaded ${nodes.length} real VPN node(s) from subscription URL — ready for Happ!`,
      });
      return;
    }

    // Case 2: Direct VPN URI(s) or host:port
    const uris = extractVpnUrisFromText(rawInput);
    const sampleLine = uris[0] || rawInput.split(/\r?\n/)[0].trim();
    const parsed = parseNodeHostPort(sampleLine);
    if (!parsed) {
      res.json({
        ok: false,
        message: 'Invalid format. Paste a real vless://, vmess://, trojan://, ss://, hysteria2:// or https:// subscription link.',
      });
      return;
    }

    if (/(^|\.)tamilan\.net$/i.test(parsed.host) || /(^|\.)(example\.(com|org|net)|invalid|test)$/i.test(parsed.host)) {
      res.json({
        ok: false,
        host: parsed.host,
        port: parsed.port,
        message: `"${parsed.host}" is a demo placeholder domain — NOT a live Xray/VLESS server. Replace it with your real VLESS/VMess/Trojan/SS server or working HTTPS subscription URL so Happ VPN can turn ON.`,
      });
      return;
    }

    const pub = await isPublicReachableHost(parsed.host);
    if (!pub.ok || !pub.ip) {
      res.json({
        ok: false,
        host: parsed.host,
        port: parsed.port,
        message: `Host "${parsed.host}" does not resolve to a real public VPN server IP (demo/unreachable domain).`,
      });
      return;
    }

    const probe = await testTcpConnect(pub.ip, parsed.port);
    res.json({
      ok: probe.ok,
      host: parsed.host,
      port: parsed.port,
      latencyMs: probe.latencyMs,
      nodeCount: Math.max(1, uris.length),
      message: probe.ok
        ? `ONLINE · ${parsed.host}:${parsed.port} responded in ${probe.latencyMs} ms — Happ VPN will turn ON!`
        : `Server ${parsed.host}:${parsed.port} is unreachable (${probe.error}). Happ cannot connect until the VPN server is running.`,
    });
  });

  // Live Happ VPN Subscription Stream (supports Real Multi-Node URIs, Upstream Subscriptions, Auto-Update 1h, 0B/∞, Expiry Timer & ON/OFF)
  app.get('/api/sub', async (req, res) => {
    const rawKey = String(req.query.key || 'TAMILAN-VIP-2026');
    await hydrateFromFirestore(rawKey);
    const forceOff = String(req.query.status || '').toLowerCase() === 'off';
    const info = evaluateSubKey(rawKey, forceOff);
    const { matched, brandTitle, nowSec, isActive, expireSec, announceText } = info;

    const hostHeader = String(req.get('host') || '');
    const origin = `${req.protocol}://${hostHeader}`;
    const realLines: string[] = [];
    let finalAnnounce = announceText;

    if (isActive && matched) {
      const customSources = [
        (matched.customHappLink || '').trim(),
        (liveStore.settings.customHappLink || '').trim(),
      ].filter(Boolean);

      for (const src of customSources) {
        // 1. Direct single or multi-line VPN URIs
        const extracted = extractVpnUrisFromText(src);
        for (const u of extracted) {
          if (!realLines.includes(u)) realLines.push(u);
        }
        // 2. Upstream working HTTPS subscription URL (if pasted)
        const srcLines = src.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        for (const sl of srcLines) {
          if (/^(happ:\/\/add\/)?https?:\/\//i.test(sl)) {
            const upstreamNodes = await fetchUpstreamSubNodes(sl, hostHeader);
            for (const un of upstreamNodes) {
              if (!realLines.includes(un)) realLines.push(un);
            }
          }
        }
      }

      // 3. Online servers whose endpoint is already a real full VPN URI
      for (const srv of liveStore.servers) {
        if (srv.status === 'online' && VPN_URI_RE.test(srv.endpoint.trim())) {
          const u = srv.endpoint.trim();
          if (!realLines.includes(u)) realLines.push(u);
        }
      }

      // 4. Enabled config_uri resources added in Admin
      for (const r of liveStore.resources) {
        if (r && r.enabled && r.type === 'config_uri' && typeof r.code === 'string') {
          const extracted = extractVpnUrisFromText(r.code);
          for (const u of extracted) {
            if (!realLines.includes(u)) realLines.push(u);
          }
        }
      }
    }

    const userinfoExpire = isActive
      ? expireSec !== null
        ? expireSec
        : 0
      : nowSec - 60;

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Profile-Title', `base64:${Buffer.from(brandTitle, 'utf8').toString('base64')}`);
    res.setHeader('Profile-Update-Interval', '1');
    res.setHeader('Profile-Web-Page-Url', origin);
    res.setHeader('Support-Url', origin);
    res.setHeader('Announce', `base64:${Buffer.from(finalAnnounce, 'utf8').toString('base64')}`);
    res.setHeader(
      'Subscription-Userinfo',
      `upload=0; download=0; total=0; expire=${userinfoExpire}`
    );

    if (isActive && matched) {
      if (realLines.length > 0) {
        // Admin configured real external VLESS/VMess/Trojan/SS/Sub server(s) -> serve ONLY those real nodes
        res.setHeader('Content-Type', 'text/plain; charset=UTF-8');
        res.setHeader('Content-Disposition', 'inline; filename="tamilan-pro.txt"');
        res.send(Buffer.from(realLines.join('\n'), 'utf8').toString('base64'));
        return;
      }

      // Built-in real, official Cloudflare WARP WireGuard nodes (zero 16MB GeoIP download, turns Happ ON immediately!)
      const warp = await getOrProvisionWarpAccount();
      const onlineNodes = liveStore.servers.filter((s) => s.status === 'online');
      const targetNodes = onlineNodes.length > 0 ? onlineNodes : DEFAULT_LIVE_STORE.servers;
      const warpEndpoints = [
        'engage.cloudflareclient.com:2408',
        '162.159.192.1:500',
        '162.159.193.1:4500',
        '162.159.195.1:1701',
      ];

      const lines: string[] = [];
      if (warp) {
        targetNodes.slice(0, 4).forEach((srv, idx) => {
          const ep = warpEndpoints[idx % warpEndpoints.length];
          lines.push(buildWarpWireGuardUri(warp, ep, `${brandTitle} · ${srv.name}`));
        });
      } else {
        for (const srv of targetNodes) {
          lines.push(buildVlessLine(srv, matched.key, brandTitle));
        }
      }

      res.setHeader('Content-Type', 'text/plain; charset=UTF-8');
      res.setHeader('Content-Disposition', 'inline; filename="tamilan-pro.txt"');
      res.send(Buffer.from(lines.join('\n'), 'utf8').toString('base64'));
      return;
    }

    const offLabel = encodeURIComponent(`${brandTitle} OFF`);
    const offLine = `vless://00000000-0000-0000-0000-000000000000@127.0.0.1:443?encryption=none&type=tcp#${offLabel}`;
    res.setHeader('Content-Type', 'text/plain; charset=UTF-8');
    res.setHeader('Content-Disposition', 'inline; filename="tamilan-pro.txt"');
    res.send(Buffer.from(offLine, 'utf8').toString('base64'));
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'mpa',
    });

    // Serve /admin cleanly to admin.html in dev mode
    app.get('/admin', async (req, res, next) => {
      try {
        const htmlPath = path.resolve(__dirname, 'admin.html');
        const template = fs.readFileSync(htmlPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(transformed);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      })
    );
    app.get(['/admin', '/admin/', '/admin.html'], (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(distDir, 'admin.html'));
    });
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TAMILAN PRO server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
