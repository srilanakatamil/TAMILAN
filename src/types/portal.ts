export type KeyLifecycleState = 'active' | 'paused' | 'revoked';
export type ComputedKeyStatus = 'active' | 'paused' | 'revoked' | 'expired';

export type OptionCategory = 'Aim' | 'Visuals' | 'Freeze' | 'Combat & Move';
export type OptionSafetyTag = 'SAFE' | 'UNDER TESTING' | 'RISK' | 'NONE';

export type AimbotPresetKey =
  | 'head'
  | 'neck'
  | 'shoulder'
  | 'upper_chest'
  | 'lower_chest'
  | 'pelvis';

export interface AimbotState {
  mode: 'presets' | 'custom';
  presetKey: AimbotPresetKey;
  customPercent: number;
}

export interface SkinPack {
  id: string;
  name: string;
  subtitle: string;
  badge: string;
  accentFrom: string;
  accentTo: string;
  ringColor: string;
}

export interface ConsoleOption {
  id: string;
  key: string;
  name: string;
  description: string;
  category: OptionCategory;
  defaultEnabled: boolean;
  adminLocked: boolean;
  riskTag?: OptionSafetyTag;
  featuredType?: 'aimbot' | 'headshot';
  modeValue?: string;
  modeChoices?: string[];
  scriptCode?: string;
  scriptFileName?: string;
  pointerCodes?: Partial<Record<AimbotPresetKey, { fileName?: string; code: string }>>;
}

export interface BoundDeviceEntry {
  id: string;
  label: string;
  boundAt: number;
}

export interface AccessKeyRecord {
  id: string;
  key: string;
  planName: string;
  platform: 'iOS & Android' | 'Android' | 'iOS' | 'All Devices';
  state: KeyLifecycleState;
  createdAt: number;
  expiresAt: number | null; // null = Lifetime
  /** null or 0 = Unlimited users/devices; positive integer (e.g. 1, 10, 20) = max concurrent devices */
  maxDevices?: number | null;
  boundDevices?: BoundDeviceEntry[];
  boundDeviceId: string | null;
  boundDeviceLabel: string | null;
  boundAt: number | null;
  lastSignInAt: number | null;
  note: string;
  optionOverrides?: Record<string, boolean>;
  optionModeOverrides?: Record<string, string>;
  aimbotState?: AimbotState;
  headshotRate?: number;
  selectedSkinId?: string;
  hasHappInstalled?: boolean;
  selectedClientApp?: 'WireBox' | 'Happ' | 'v2rayNG' | 'NekoBox';
  selectedDeviceOs?: 'Android' | 'iOS';
  selectedServerId?: string;
  connectedAt?: number | null;
  customHappLink?: string;
}

export type ServerStatus = 'online' | 'maintenance';

export interface ServerNode {
  id: string;
  name: string;
  region: string;
  flag: string;
  endpoint: string;
  protocol: 'WireGuard' | 'VLESS' | 'OpenVPN' | 'SOCKS5';
  latencyMs: number;
  loadPercent: number;
  status: ServerStatus;
  recommended?: boolean;
}

export interface PortalSettings {
  brandPrimary: string;
  brandAccent: string;
  editionLabel: string;
  footerLabel: string;
  enforceDeviceLock: boolean;
  adminUsername: string;
  adminPassword: string;
  happProfileName: string;
  happSchemeTemplate: string;
  customHappLink?: string;
  updateVersion?: string;
  updateTitle?: string;
  updateNote?: string;
  updateCode?: string;
  updatedAt?: number;
}

export type ResourceType =
  | 'config_uri'
  | 'unity_csharp'
  | 'maui_csharp'
  | 'java'
  | 'json'
  | 'code'
  | 'link'
  | 'image';
export type ResourceTarget = 'all' | 'functions' | 'skin' | 'install' | 'guide';

export interface PortalResource {
  id: string;
  name: string;
  description: string;
  type: ResourceType;
  target: ResourceTarget;
  targetOptionId?: string;
  code: string;
  fileExt?: string;
  enabled: boolean;
  createdAt: number;
}

export interface ActivityEntry {
  id: string;
  timestamp: number;
  actor: 'Admin' | 'User';
  action: string;
  target: string;
}

export interface PortalStore {
  settings: PortalSettings;
  keys: AccessKeyRecord[];
  servers: ServerNode[];
  options: ConsoleOption[];
  resources?: PortalResource[];
  activity: ActivityEntry[];
}

export type SignInValidationResult =
  | {
      ok: true;
      keyRecord: AccessKeyRecord;
      newlyBound: boolean;
    }
  | {
      ok: false;
      code: 'EMPTY' | 'NOT_FOUND' | 'PAUSED' | 'REVOKED' | 'EXPIRED' | 'DEVICE_MISMATCH';
      message: string;
    };
