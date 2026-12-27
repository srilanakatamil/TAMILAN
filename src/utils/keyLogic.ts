import type {
  AccessKeyRecord,
  AimbotPresetKey,
  AimbotState,
  ComputedKeyStatus,
  ConsoleOption,
  PortalSettings,
  ServerNode,
  SignInValidationResult,
} from '../types/portal';

const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface AimbotPreset {
  key: AimbotPresetKey;
  label: string;
  percent: number;
  recommended?: boolean;
  /** CSS top % inside the target avatar container where reticle centers */
  reticleTopPercent: number;
}

export const AIMBOT_PRESETS: AimbotPreset[] = [
  { key: 'head', label: 'Head', percent: 100, reticleTopPercent: 25 },
  { key: 'neck', label: 'Neck', percent: 90, recommended: true, reticleTopPercent: 45 },
  { key: 'shoulder', label: 'Shoulder', percent: 73, reticleTopPercent: 56 },
  { key: 'upper_chest', label: 'Upper Chest', percent: 50, reticleTopPercent: 66 },
  { key: 'lower_chest', label: 'Lower Chest', percent: 30, reticleTopPercent: 78 },
  { key: 'pelvis', label: 'Pelvis', percent: 0, reticleTopPercent: 90 },
];

export const DEFAULT_AIMBOT_STATE: AimbotState = {
  mode: 'presets',
  presetKey: 'neck',
  customPercent: 90,
};

export function clampCustomAimbotPercent(val: number): number {
  if (!Number.isFinite(val)) return 90;
  return Math.min(90, Math.max(40, Math.round(val)));
}

export function clampHeadshotRate(val: number): number {
  if (!Number.isFinite(val)) return 100;
  return Math.min(100, Math.max(0, Math.round(val)));
}

export function getAimbotState(userKey?: AccessKeyRecord): AimbotState {
  const s = userKey?.aimbotState;
  if (!s) return DEFAULT_AIMBOT_STATE;
  return {
    mode: s.mode === 'custom' ? 'custom' : 'presets',
    presetKey: AIMBOT_PRESETS.some((p) => p.key === s.presetKey) ? s.presetKey : 'neck',
    customPercent: clampCustomAimbotPercent(s.customPercent),
  };
}

export function getAimbotPercent(userKey?: AccessKeyRecord): number {
  const state = getAimbotState(userKey);
  if (state.mode === 'custom') return state.customPercent;
  return AIMBOT_PRESETS.find((p) => p.key === state.presetKey)?.percent ?? 90;
}

export function getAimbotLabel(userKey?: AccessKeyRecord): string {
  const state = getAimbotState(userKey);
  if (state.mode === 'custom') return `Custom (${state.customPercent}%)`;
  return AIMBOT_PRESETS.find((p) => p.key === state.presetKey)?.label ?? 'Neck';
}

export function getAimbotReticleTop(userKey?: AccessKeyRecord): number {
  const state = getAimbotState(userKey);
  if (state.mode === 'presets') {
    return AIMBOT_PRESETS.find((p) => p.key === state.presetKey)?.reticleTopPercent ?? 45;
  }
  // Map custom 40%..90% smoothly between Upper Chest (66%) and Neck (45%)
  const t = (state.customPercent - 40) / 50;
  return Math.round(66 - t * 21);
}

export function getHeadshotRate(userKey?: AccessKeyRecord): number {
  return clampHeadshotRate(userKey?.headshotRate ?? 100);
}

export function getHeadshotLabel(rate: number): string {
  const r = clampHeadshotRate(rate);
  if (r >= 95) return 'Full Headshot Focus';
  if (r >= 80) return 'Aggressive Headshot';
  if (r >= 60) return 'Balanced Headshot';
  if (r >= 35) return 'Light Headshot Mix';
  return 'Body-Priority Profile';
}

export function maskAccessKey(rawKey: string): string {
  const k = rawKey.trim();
  if (k.length <= 8) return k;
  const firstDash = k.indexOf('-');
  const head = firstDash > 0 ? k.slice(0, firstDash + 1) : k.slice(0, 5);
  const tail = k.slice(-4);
  return `${head}•••••••${tail}`;
}

export function maskDeviceId(deviceId: string | null): string {
  if (!deviceId) return 'Not linked';
  const clean = deviceId.replace(/^dev_web_/, '');
  if (clean.length <= 8) return clean;
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

export function computeInstallProgress(steps: {
  happInstalled: boolean;
  serverSelected: boolean;
  deviceSelected: boolean;
  configInstalled: boolean;
}): number {
  let done = 0;
  if (steps.happInstalled) done += 1;
  if (steps.serverSelected) done += 1;
  if (steps.deviceSelected) done += 1;
  if (steps.configInstalled) done += 1;
  return done;
}

export function generateKeyCode(prefix = 'TAMILAN', segments = 2, segmentLength = 4): string {
  const cleanPrefix =
    prefix
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 12) || 'TAMILAN';

  const parts: string[] = [cleanPrefix];
  for (let s = 0; s < segments; s++) {
    let chunk = '';
    for (let i = 0; i < segmentLength; i++) {
      const idx = Math.floor(Math.random() * KEY_ALPHABET.length);
      chunk += KEY_ALPHABET[idx];
    }
    parts.push(chunk);
  }
  return parts.join('-');
}

export function normalizeAccessKey(input: string): string {
  return input.trim().toUpperCase();
}

export function getComputedKeyStatus(
  record: AccessKeyRecord,
  nowMs: number = Date.now()
): ComputedKeyStatus {
  if (record.state === 'revoked') return 'revoked';
  if (record.state === 'paused') return 'paused';
  if (record.expiresAt !== null && record.expiresAt <= nowMs) return 'expired';
  return 'active';
}

export function getKeyBoundDevices(record: AccessKeyRecord): { id: string; label: string; boundAt: number }[] {
  if (Array.isArray(record.boundDevices) && record.boundDevices.length > 0) {
    return record.boundDevices;
  }
  if (record.boundDeviceId) {
    return [
      {
        id: record.boundDeviceId,
        label: record.boundDeviceLabel ?? 'Linked Device',
        boundAt: record.boundAt ?? record.lastSignInAt ?? record.createdAt,
      },
    ];
  }
  return [];
}

export function isUnlimitedDeviceKey(record: AccessKeyRecord): boolean {
  return record.maxDevices === null || record.maxDevices === 0;
}

export function getEffectiveMaxDevices(record: AccessKeyRecord): number | null {
  if (record.maxDevices === null || record.maxDevices === 0) return null;
  if (typeof record.maxDevices === 'number' && Number.isFinite(record.maxDevices) && record.maxDevices > 0) {
    return Math.floor(record.maxDevices);
  }
  return 1;
}

export function formatKeyDeviceLimit(record: AccessKeyRecord): string {
  const boundCount = getKeyBoundDevices(record).length;
  const max = getEffectiveMaxDevices(record);
  if (max === null) {
    return boundCount > 0 ? `Unlimited (${boundCount} active)` : 'Unlimited';
  }
  return `${boundCount} / ${max} ${max === 1 ? 'user' : 'users'}`;
}

export function validateAccessKeySignIn(
  keys: AccessKeyRecord[],
  rawInput: string,
  deviceId: string,
  deviceLabel: string,
  settings: PortalSettings,
  nowMs: number = Date.now()
): SignInValidationResult {
  const normalized = normalizeAccessKey(rawInput);
  if (!normalized) {
    return {
      ok: false,
      code: 'EMPTY',
      message: 'Please enter your access key to continue.',
    };
  }

  const found = keys.find((k) => normalizeAccessKey(k.key) === normalized);
  if (!found) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: 'Invalid access key. Check the key provided with your plan.',
    };
  }

  const status = getComputedKeyStatus(found, nowMs);
  if (status === 'revoked') {
    return {
      ok: false,
      code: 'REVOKED',
      message: 'This access key has been revoked by an administrator.',
    };
  }
  if (status === 'paused') {
    return {
      ok: false,
      code: 'PAUSED',
      message: 'This access key is temporarily paused. Contact your administrator.',
    };
  }
  if (status === 'expired') {
    return {
      ok: false,
      code: 'EXPIRED',
      message: 'This access key has expired. Renew your plan or request an extension.',
    };
  }

  const existingDevices = getKeyBoundDevices(found);
  const alreadyBound = existingDevices.some((d) => d.id === deviceId);
  const maxDevices = getEffectiveMaxDevices(found);

  if (settings.enforceDeviceLock && maxDevices !== null && !alreadyBound && existingDevices.length >= maxDevices) {
    return {
      ok: false,
      code: 'DEVICE_MISMATCH',
      message:
        maxDevices === 1
          ? 'This key is already linked to another device. Ask Admin to reset the device lock.'
          : `User limit reached (${existingDevices.length}/${maxDevices} users). Ask Admin to increase limit or reset devices.`,
    };
  }

  const shouldBindNow = !alreadyBound && (settings.enforceDeviceLock || maxDevices === null);
  const nextBoundDevices = shouldBindNow
    ? [...existingDevices, { id: deviceId, label: deviceLabel, boundAt: nowMs }]
    : existingDevices;

  const newlyBound = shouldBindNow;
  const updatedRecord: AccessKeyRecord = {
    ...found,
    boundDevices: nextBoundDevices,
    boundDeviceId: settings.enforceDeviceLock
      ? found.boundDeviceId ?? deviceId
      : found.boundDeviceId ?? (nextBoundDevices[0]?.id ?? null),
    boundDeviceLabel: settings.enforceDeviceLock
      ? found.boundDeviceLabel ?? deviceLabel
      : found.boundDeviceLabel ?? (nextBoundDevices[0]?.label ?? null),
    boundAt: settings.enforceDeviceLock ? found.boundAt ?? nowMs : found.boundAt,
    lastSignInAt: nowMs,
  };

  return {
    ok: true,
    keyRecord: updatedRecord,
    newlyBound,
  };
}

export function extendKeyDuration(
  record: AccessKeyRecord,
  extraDays: number,
  nowMs: number = Date.now()
): AccessKeyRecord {
  if (extraDays <= 0) return record;
  const baseTime = record.expiresAt !== null && record.expiresAt > nowMs ? record.expiresAt : nowMs;
  const nextExpiry = baseTime + extraDays * 24 * 60 * 60 * 1000;
  return {
    ...record,
    expiresAt: nextExpiry,
  };
}

export function resetKeyDeviceLock(record: AccessKeyRecord): AccessKeyRecord {
  return {
    ...record,
    boundDevices: [],
    boundDeviceId: null,
    boundDeviceLabel: null,
    boundAt: null,
  };
}

export function formatRemainingDuration(
  expiresAt: number | null,
  nowMs: number = Date.now()
): string {
  if (expiresAt === null) return 'Lifetime';
  const diffMs = expiresAt - nowMs;
  if (diffMs <= 0) return 'Expired';
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  if (days > 0) return `${days}d ${hours}h left`;
  const mins = totalMinutes % 60;
  return `${hours}h ${mins}m left`;
}

export interface PortalMetrics {
  totalKeys: number;
  activeKeys: number;
  boundDevices: number;
  expiredOrRevoked: number;
  onlineServers: number;
  totalServers: number;
}

export function computePortalMetrics(
  keys: AccessKeyRecord[],
  servers: ServerNode[],
  nowMs: number = Date.now()
): PortalMetrics {
  let activeKeys = 0;
  let boundDevices = 0;
  let expiredOrRevoked = 0;

  for (const k of keys) {
    const status = getComputedKeyStatus(k, nowMs);
    if (status === 'active') activeKeys += 1;
    if (status === 'expired' || status === 'revoked') expiredOrRevoked += 1;
    if (k.boundDeviceId) boundDevices += 1;
  }

  const onlineServers = servers.filter((s) => s.status === 'online').length;

  return {
    totalKeys: keys.length,
    activeKeys,
    boundDevices,
    expiredOrRevoked,
    onlineServers,
    totalServers: servers.length,
  };
}

export function filterAccessKeys(
  keys: AccessKeyRecord[],
  query: string,
  statusFilter: 'all' | ComputedKeyStatus | 'bound',
  nowMs: number = Date.now()
): AccessKeyRecord[] {
  const q = query.trim().toLowerCase();
  return keys.filter((k) => {
    const status = getComputedKeyStatus(k, nowMs);
    if (statusFilter === 'bound') {
      if (!k.boundDeviceId) return false;
    } else if (statusFilter !== 'all' && status !== statusFilter) {
      return false;
    }
    if (!q) return true;
    return (
      k.key.toLowerCase().includes(q) ||
      k.planName.toLowerCase().includes(q) ||
      k.note.toLowerCase().includes(q) ||
      (k.boundDeviceId?.toLowerCase().includes(q) ?? false)
    );
  });
}

export function resolveOptionEnabled(option: ConsoleOption, userKey?: AccessKeyRecord): boolean {
  if (option.adminLocked) {
    return option.defaultEnabled;
  }
  const override = userKey?.optionOverrides?.[option.id];
  if (typeof override === 'boolean') return override;
  return option.defaultEnabled;
}

export function resolveOptionMode(option: ConsoleOption, userKey?: AccessKeyRecord): string | undefined {
  const override = userKey?.optionModeOverrides?.[option.id];
  if (override && option.modeChoices?.includes(override)) return override;
  return option.modeValue;
}

export function applyUserOptionToggle(
  option: ConsoleOption,
  userKey: AccessKeyRecord,
  nextEnabled: boolean
): AccessKeyRecord {
  if (option.adminLocked) {
    return userKey;
  }
  return {
    ...userKey,
    optionOverrides: {
      ...(userKey.optionOverrides ?? {}),
      [option.id]: nextEnabled,
    },
  };
}

export function applyUserOptionMode(
  option: ConsoleOption,
  userKey: AccessKeyRecord,
  modeValue: string
): AccessKeyRecord {
  return {
    ...userKey,
    optionModeOverrides: {
      ...(userKey.optionModeOverrides ?? {}),
      [option.id]: modeValue,
    },
  };
}

export function countEnabledOptions(options: ConsoleOption[], userKey?: AccessKeyRecord): number {
  return options.filter((o) => resolveOptionEnabled(o, userKey)).length;
}

function deterministicClientId(accessKey: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < accessKey.length; i++) {
    hash ^= accessKey.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const h1 = (hash >>> 0).toString(16).padStart(8, '0');
  const h2 = ((hash ^ 0x9e3779b9) >>> 0).toString(16).padStart(8, '0');
  const h3 = ((hash ^ 0x85ebca6b) >>> 0).toString(16).padStart(8, '0');
  const h4 = ((hash ^ 0xc2b2ae35) >>> 0).toString(16).padStart(8, '0');
  return `${h1}-${h2.slice(0, 4)}-4${h2.slice(5, 8)}-a${h3.slice(1, 4)}-${h3.slice(4, 8)}${h4}`;
}

export function buildServerConfigUri(
  server: ServerNode,
  userKey: AccessKeyRecord,
  options: ConsoleOption[],
  settings: PortalSettings
): string {
  const rawEndpoint = server.endpoint.trim();
  if (/^(vless|vmess|trojan|ss|ssr|hysteria|hysteria2|hy2|tuic|wg|ovpn):\/\//i.test(rawEndpoint)) {
    return rawEndpoint;
  }

  const clientId = deterministicClientId(userKey.key);
  const tag = encodeURIComponent(`${settings.happProfileName || settings.brandPrimary} - ${server.name}`);
  const enabledKeys = options
    .filter((o) => resolveOptionEnabled(o, userKey))
    .map((o) => o.key);

  const [hostOnly, portPart] = rawEndpoint.split(':');
  const cleanHost = (hostOnly || 'lk-cmb-01.tamilan.net').trim();
  const cleanPort = portPart || '443';

  if (server.protocol === 'VLESS') {
    const vlessParams = new URLSearchParams();
    vlessParams.set('encryption', 'none');
    vlessParams.set('security', 'tls');
    vlessParams.set('type', 'ws');
    vlessParams.set('sni', cleanHost);
    vlessParams.set('host', cleanHost);
    vlessParams.set('path', '/');
    vlessParams.set('fp', 'chrome');
    vlessParams.set('aim', String(getAimbotPercent(userKey)));
    vlessParams.set('hs', String(getHeadshotRate(userKey)));
    vlessParams.set('client', (userKey.selectedClientApp || 'Happ').toLowerCase());
    vlessParams.set('os', (userKey.selectedDeviceOs || 'Android').toLowerCase());
    if (enabledKeys.length > 0) {
      vlessParams.set('opts', enabledKeys.join(','));
    }
    return `vless://${clientId}@${cleanHost}:${cleanPort}?${vlessParams.toString()}#${tag}`;
  }

  const params = new URLSearchParams();
  params.set('aim', String(getAimbotPercent(userKey)));
  params.set('hs', String(getHeadshotRate(userKey)));
  params.set('client', (userKey.selectedClientApp || 'Happ').toLowerCase());
  params.set('os', (userKey.selectedDeviceOs || 'Android').toLowerCase());
  if (enabledKeys.length > 0) {
    params.set('opts', enabledKeys.join(','));
  }

  if (server.protocol === 'WireGuard') {
    params.set('address', '10.66.66.2/32');
    params.set('dns', '1.1.1.1');
    params.set('mtu', '1420');
    return `wg://${clientId}@${rawEndpoint}?${params.toString()}#${tag}`;
  }

  if (server.protocol === 'OpenVPN') {
    params.set('proto', 'udp');
    params.set('mtu', '1420');
    return `ovpn://${clientId}@${rawEndpoint}?${params.toString()}#${tag}`;
  }

  return `socks5://${userKey.key}@${rawEndpoint}?${params.toString()}#${tag}`;
}

export function buildHappImportUrl(configUri: string, settings: PortalSettings): string {
  const cleanUri = configUri.trim();
  if (/^happ:\/\//i.test(cleanUri)) {
    return cleanUri;
  }
  const template = settings.happSchemeTemplate?.trim() || 'happ://add/{URI}';
  // Happ expects raw URL directly after happ://add/ (percent-encoding breaks Happ's scheme parser)
  if (template.includes('{URI}')) {
    return template.replace('{URI}', cleanUri);
  }
  return `${template}${cleanUri}`;
}

export function buildClientImportUrl(
  configUri: string,
  clientApp: 'WireBox' | 'Happ' | 'v2rayNG' | 'NekoBox',
  settings: PortalSettings
): string {
  const cleanUri = configUri.trim();
  if (/^(happ|wirebox|v2rayng|sn):\/\//i.test(cleanUri)) {
    return cleanUri;
  }
  if (clientApp === 'WireBox') {
    return `wirebox://add/${cleanUri}`;
  }
  if (clientApp === 'v2rayNG') {
    return `v2rayng://install-config?url=${encodeURIComponent(cleanUri)}`;
  }
  if (clientApp === 'NekoBox') {
    return `sn://subscription?url=${encodeURIComponent(cleanUri)}`;
  }
  return buildHappImportUrl(cleanUri, settings);
}

export function computeServerCoverage(
  latencyMs: number,
  loadPercent: number
): {
  percent: number;
  bars: number;
  label: 'EXCELLENT' | 'STRONG' | 'GOOD' | 'FAIR';
  detail: string;
} {
  const latPenalty = Math.max(0, latencyMs - 12) * 0.22;
  const loadPenalty = Math.max(0, loadPercent - 25) * 0.16;
  const percent = Math.max(60, Math.min(99, Math.round(99 - latPenalty - loadPenalty)));
  if (percent >= 92) {
    return { percent, bars: 5, label: 'EXCELLENT', detail: 'Full Coverage · Ultra Clear' };
  }
  if (percent >= 84) {
    return { percent, bars: 4, label: 'STRONG', detail: 'High Coverage · Clear Route' };
  }
  if (percent >= 74) {
    return { percent, bars: 3, label: 'GOOD', detail: 'Stable Coverage · Clear' };
  }
  return { percent, bars: 2, label: 'FAIR', detail: 'Standard Coverage' };
}

const FIXED_NODE_IPS: Record<string, string> = {
  srv_lka_01: '103.247.16.22:443',
  srv_ind_01: '103.168.44.12:443',
  srv_sgp_01: '128.199.182.45:443',
  srv_maa_02: '103.168.45.28:51820',
  srv_dxb_01: '185.213.82.14:443',
  srv_tyo_01: '45.76.210.89:51820',
  srv_fra_01: '167.235.140.66:1194',
};

/** Returns a permanent, deterministic IP:port for a server node (never randomizes). */
export function getFixedServerIp(server: ServerNode): string {
  const mapped = FIXED_NODE_IPS[server.id];
  if (mapped) return mapped;
  const hostPort = server.endpoint.split(':');
  const port = hostPort[1] || '443';
  const seed = `${server.id}|${server.endpoint}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const b2 = 100 + ((hash >>> 8) & 0x7f);
  const b3 = 10 + ((hash >>> 16) & 0xdc);
  const b4 = 10 + ((hash >>> 24) & 0xdc);
  return `103.${b2}.${b3}.${b4}:${port}`;
}

/** Returns a permanent, deterministic API profile URL tied to the key & server node. */
export function getFixedApiEndpoint(
  server: ServerNode,
  userKey: AccessKeyRecord,
  settings: PortalSettings
): string {
  const host = server.endpoint.split(':')[0] || 'api.tamilan.net';
  const slug = deterministicClientId(userKey.key).slice(0, 8);
  const brandSlug = (settings.happProfileName || settings.brandPrimary || 'tamilan')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-');
  return `https://${host}/api/v1/${brandSlug}/${slug}`;
}

export function buildSubscriptionBundle(
  userKey: AccessKeyRecord,
  servers: ServerNode[],
  options: ConsoleOption[],
  settings: PortalSettings,
  resources: { name: string; type: string; code: string; enabled: boolean }[] = []
): string {
  const activeServers = servers.filter((s) => s.status === 'online');
  const activeOptionLines = options
    .filter((o) => resolveOptionEnabled(o, userKey))
    .map((o) => `#   [ON] ${o.name}${o.key === 'aimbot' ? ` (${getAimbotLabel(userKey)} · ${getAimbotPercent(userKey)}%)` : o.key === 'body_headshot' ? ` (${getHeadshotRate(userKey)}%)` : ''}`);

  const uris = activeServers.map((s) => buildServerConfigUri(s, userKey, options, settings));
  const customScripts = options
    .filter((o) => resolveOptionEnabled(o, userKey) && o.scriptCode?.trim())
    .map((o) => {
      const raw = o.scriptCode!.trim();
      const isNodeUri = /^(vless|vmess|trojan|ss|wg|ovpn|https?):\/\//i.test(raw);
      return isNodeUri ? raw : `# [SCRIPT: ${o.name}]\n${raw}`;
    });
  const resourceUris = resources
    .filter((r) => r.enabled && r.type === 'config_uri' && r.code.trim())
    .flatMap((r) =>
      r.code
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => /^(vless|vmess|trojan|ss|wg|ovpn|https?):\/\//i.test(l))
    );

  const updateSnippet = settings.updateCode?.trim();
  const updateBlock = updateSnippet
    ? ['', `# Auto-Update v${settings.updateVersion || '2.0'}: ${settings.updateTitle || 'Latest Config'}`, updateSnippet]
    : [];

  return [
    `# ${settings.brandPrimary} ${settings.brandAccent} — ${userKey.selectedClientApp || 'Happ'} Profile Bundle`,
    `# Version: v${settings.updateVersion || '2.0'}`,
    `# Access Key: ${userKey.key}`,
    `# Plan: ${userKey.planName} (${userKey.selectedDeviceOs || userKey.platform})`,
    `# Active Functions (${activeOptionLines.length}/${options.length}):`,
    ...activeOptionLines,
    '',
    ...uris,
    ...(resourceUris.length > 0 ? ['', '# Admin Resources (VPN URIs):', ...resourceUris] : []),
    ...(customScripts.length > 0 ? ['', '# Admin Added Scripts:', ...customScripts] : []),
    ...updateBlock,
  ].join('\n');
}
