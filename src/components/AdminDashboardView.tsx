import { useMemo, useState } from 'react';
import {
  Check,
  Cloud,
  Code2,
  Copy,
  Crosshair,
  FileCode2,
  FileText,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Server,
  Settings,
  SlidersHorizontal,
  Trash2,
  Unlock,
  Upload,
  Ban,
  ArrowUpRight,
} from 'lucide-react';
import type {
  AccessKeyRecord,
  ActivityEntry,
  AimbotPresetKey,
  ComputedKeyStatus,
  ConsoleOption,
  OptionCategory,
  OptionSafetyTag,
  PortalResource,
  PortalSettings,
  ResourceTarget,
  ResourceType,
  ServerNode,
} from '../types/portal';
import {
  AIMBOT_PRESETS,
  computePortalMetrics,
  filterAccessKeys,
  formatKeyDeviceLimit,
  formatRemainingDuration,
  getComputedKeyStatus,
  getEffectiveMaxDevices,
  getKeyBoundDevices,
} from '../utils/keyLogic';
import {
  detectCSharpFramework,
  getResourceTypeLabel,
  isCSharpCode,
  isJavaCode,
  isVpnConfigUri,
  parseResourceJson,
  safeHttpUrl,
  safeImageUrl,
} from '../utils/resourceLogic';
import { BrandMark } from './BrandMark';
import { PhpExportTab } from './PhpExportTab';
import { copyTextSafe } from '../utils/androidCompat';

export type AdminTab =
  | 'overview'
  | 'keys'
  | 'servers'
  | 'options'
  | 'resources'
  | 'settings'
  | 'export';

interface AdminDashboardViewProps {
  initialTab?: AdminTab;
  settings: PortalSettings;
  keys: AccessKeyRecord[];
  servers: ServerNode[];
  options: ConsoleOption[];
  resources: PortalResource[];
  activity: ActivityEntry[];
  onCreateKeys: (payload: {
    prefix: string;
    planName: string;
    platform: AccessKeyRecord['platform'];
    durationDays: number;
    maxDevices: number | null;
    quantity: number;
    note: string;
  }) => AccessKeyRecord[];
  onUpdateKeyLimit: (keyId: string, maxDevices: number | null) => void;
  onResetDevice: (keyId: string) => void;
  onExtendKey: (keyId: string, days: number) => void;
  onTogglePauseKey: (keyId: string) => void;
  onToggleRevokeKey: (keyId: string) => void;
  onDeleteKey: (keyId: string) => void;
  onAddServer: (payload: {
    name: string;
    region: string;
    endpoint: string;
    protocol: ServerNode['protocol'];
    latencyMs: number;
  }) => void;
  onToggleServerStatus: (serverId: string) => void;
  onDeleteServer: (serverId: string) => void;
  onAddOption: (payload: {
    name: string;
    description: string;
    category: OptionCategory;
    defaultEnabled: boolean;
    adminLocked: boolean;
    riskTag?: OptionSafetyTag;
    scriptCode?: string;
  }) => void;
  onToggleOptionDefault: (optionId: string) => void;
  onToggleOptionLock: (optionId: string) => void;
  onUpdateOptionCode: (
    optionId: string,
    scriptCode: string,
    scriptFileName?: string,
    pointerKey?: AimbotPresetKey
  ) => void;
  onDeleteOption: (optionId: string) => void;
  onAddResource: (payload: {
    name: string;
    description: string;
    type: ResourceType;
    target: ResourceTarget;
    targetOptionId?: string;
    code: string;
    fileExt?: string;
    enabled: boolean;
  }) => void;
  onToggleResource: (resourceId: string) => void;
  onDeleteResource: (resourceId: string) => void;
  onSaveSettings: (nextSettings: PortalSettings) => void;
  onPublishUpdate: (payload: {
    version: string;
    title: string;
    note: string;
    code: string;
  }) => void;
  onResetDemoData: () => void;
  firebaseSync?: {
    connected: boolean;
    email: string | null;
    busy: boolean;
    error: string | null;
    onConnect: () => void;
    onDisconnect: () => void;
    onSyncNow: () => void;
  };
  onSignOut: () => void;
}

const STATUS_STYLE: Record<ComputedKeyStatus, string> = {
  active: 'text-emerald-600 dark:text-emerald-400',
  paused: 'text-amber-600 dark:text-amber-400',
  expired: 'text-zinc-500 dark:text-zinc-400',
  revoked: 'text-red-600 dark:text-red-400',
};

export function AdminDashboardView({
  initialTab = 'overview',
  settings,
  keys,
  servers,
  options,
  resources,
  activity,
  onCreateKeys,
  onUpdateKeyLimit,
  onResetDevice,
  onExtendKey,
  onTogglePauseKey,
  onToggleRevokeKey,
  onDeleteKey,
  onAddServer,
  onToggleServerStatus,
  onDeleteServer,
  onAddOption,
  onToggleOptionDefault,
  onToggleOptionLock,
  onUpdateOptionCode,
  onDeleteOption,
  onAddResource,
  onToggleResource,
  onDeleteResource,
  onSaveSettings,
  onPublishUpdate,
  onResetDemoData,
  firebaseSync,
  onSignOut,
}: AdminDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);

  // Key search & filter
  const [keyQuery, setKeyQuery] = useState('');
  const [keyFilter, setKeyFilter] = useState<'all' | ComputedKeyStatus | 'bound'>('all');

  // Create key form
  const [prefix, setPrefix] = useState(settings.brandPrimary || 'TAMILAN');
  const [planName, setPlanName] = useState('VIP 30 Days');
  const [platform, setPlatform] = useState<AccessKeyRecord['platform']>('iOS & Android');
  const [durationDays, setDurationDays] = useState(30);
  const [customDaysInput, setCustomDaysInput] = useState(30);
  const [useCustomDays, setUseCustomDays] = useState(false);
  const [maxDevicesMode, setMaxDevicesMode] = useState<'1' | '10' | '20' | '50' | 'unlimited' | 'custom'>('10');
  const [customMaxDevices, setCustomMaxDevices] = useState(15);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [vpnTestLoading, setVpnTestLoading] = useState(false);
  const [vpnTestResult, setVpnTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  // Add server form
  const [srvName, setSrvName] = useState('');
  const [srvRegion, setSrvRegion] = useState('');
  const [srvEndpoint, setSrvEndpoint] = useState('');
  const [srvProtocol, setSrvProtocol] = useState<ServerNode['protocol']>('VLESS');
  const [srvLatency] = useState(22);
  const [srvError, setSrvError] = useState<string | null>(null);

  // Add option form
  const [optName, setOptName] = useState('');
  const [optDesc, setOptDesc] = useState('');
  const [optCategory, setOptCategory] = useState<OptionCategory>('Aim');
  const [optRiskTag, setOptRiskTag] = useState<OptionSafetyTag>('SAFE');
  const [optDefaultOn, setOptDefaultOn] = useState(false);
  const [optLocked, setOptLocked] = useState(false);
  const [optScriptCode, setOptScriptCode] = useState('');
  const [optError, setOptError] = useState<string | null>(null);

  // Per-switch inline code editor state
  const [editingOptId, setEditingOptId] = useState<string | null>(null);
  const [editingOptCode, setEditingOptCode] = useState('');
  const [editingOptFileName, setEditingOptFileName] = useState('');
  const [editingPointerKey, setEditingPointerKey] = useState<'main' | AimbotPresetKey>('main');
  const [optUploadError, setOptUploadError] = useState<string | null>(null);

  // Resources manager form state
  const [resName, setResName] = useState('');
  const [resDesc, setResDesc] = useState('');
  const [resType, setResType] = useState<ResourceType>('config_uri');
  const [resTarget, setResTarget] = useState<ResourceTarget>('install');
  const [resTargetOptionId, setResTargetOptionId] = useState('');
  const [resFileExt, setResFileExt] = useState('');
  const [resCode, setResCode] = useState('');
  const [resEnabled, setResEnabled] = useState(true);
  const [resError, setResError] = useState<string | null>(null);

  // Auto-update publisher form
  const [updVersion, setUpdVersion] = useState(settings.updateVersion || '2.1');
  const [updTitle, setUpdTitle] = useState(settings.updateTitle || '');
  const [updNote, setUpdNote] = useState(settings.updateNote || '');
  const [updCode, setUpdCode] = useState(settings.updateCode || '');

  // Settings form
  const [draftSettings, setDraftSettings] = useState<PortalSettings>(settings);

  const metrics = useMemo(() => computePortalMetrics(keys, servers), [keys, servers]);
  const filteredKeys = useMemo(
    () => filterAccessKeys(keys, keyQuery, keyFilter),
    [keys, keyQuery, keyFilter]
  );

  const notify = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const handleCopyKey = async (id: string, code: string) => {
    await copyTextSafe(code);
    setCopiedKeyId(id);
    window.setTimeout(() => setCopiedKeyId((curr) => (curr === id ? null : curr)), 1500);
  };

  const handleCreateKeysSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedDays = useCustomDays ? Math.max(0, Math.floor(customDaysInput || 0)) : durationDays;
    const resolvedMaxDevices: number | null =
      maxDevicesMode === 'unlimited'
        ? null
        : maxDevicesMode === 'custom'
        ? Math.max(1, Math.floor(customMaxDevices || 1))
        : Number(maxDevicesMode);
    const created = onCreateKeys({
      prefix: prefix.trim() || settings.brandPrimary,
      planName: planName.trim() || 'Standard Plan',
      platform,
      durationDays: resolvedDays,
      maxDevices: resolvedMaxDevices,
      quantity: Math.min(200, Math.max(1, Math.floor(quantity || 1))),
      note: note.trim(),
    });
    setNote('');
    const limitTxt = resolvedMaxDevices === null ? 'Unlimited users' : `${resolvedMaxDevices} users`;
    notify(
      created.length === 1
        ? `Created key ${created[0].key} (${limitTxt})`
        : `Created ${created.length} new keys (${limitTxt}).`
    );
  };

  const handleTestVpnNode = async (rawInput: string) => {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      setVpnTestResult({
        ok: false,
        message: 'Paste a real VLESS/VMess/Trojan/SS URI or HTTPS subscription URL first.',
      });
      return;
    }
    setVpnTestLoading(true);
    setVpnTestResult(null);
    try {
      const resp = await fetch('/api/test-node', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: trimmed }),
      });
      const data = (await resp.json()) as { ok?: boolean; message?: string };
      setVpnTestResult({
        ok: Boolean(data.ok),
        message: data.message || (data.ok ? 'VPN server is ONLINE!' : 'Server did not respond.'),
      });
    } catch {
      setVpnTestResult({ ok: false, message: 'Could not reach node tester endpoint.' });
    } finally {
      setVpnTestLoading(false);
    }
  };

  const handleAddServerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!srvName.trim() || !srvEndpoint.trim()) {
      setSrvError('Server name and endpoint are required.');
      return;
    }
    setSrvError(null);
    onAddServer({
      name: srvName.trim(),
      region: srvRegion.trim() || 'Global',
      endpoint: srvEndpoint.trim(),
      protocol: srvProtocol,
      latencyMs: Math.max(1, srvLatency),
    });
    notify(`Added server node "${srvName.trim()}".`);
    setSrvName('');
    setSrvRegion('');
    setSrvEndpoint('');
  };

  const handleAddOptionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!optName.trim()) {
      setOptError('Option name is required.');
      return;
    }
    setOptError(null);
    onAddOption({
      name: optName.trim(),
      description: optDesc.trim() || 'Custom toggleable module inside the user console.',
      category: optCategory,
      defaultEnabled: optDefaultOn,
      adminLocked: optLocked,
      riskTag: optRiskTag,
      scriptCode: optScriptCode,
    });
    notify(`Added "${optName.trim()}" — auto-synced to user console & subscription.`);
    setOptName('');
    setOptDesc('');
    setOptScriptCode('');
  };

  const handlePublishUpdateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onPublishUpdate({
      version: updVersion.trim() || '2.1',
      title: updTitle.trim() || 'Live Update',
      note: updNote.trim(),
      code: updCode.trim(),
    });
    notify(`Published live update v${updVersion.trim() || '2.1'} — customers auto-update without logout.`);
  };

  const handleSaveSettingsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sanitized: PortalSettings = {
      ...draftSettings,
      brandPrimary: draftSettings.brandPrimary.trim() || 'TAMILAN',
      brandAccent: draftSettings.brandAccent.trim(),
      editionLabel: draftSettings.editionLabel.trim() || 'Ultimate Edition',
      footerLabel: draftSettings.footerLabel.trim() || 'TAMILAN iOS & Android',
      adminUsername: draftSettings.adminUsername.trim() || 'admin',
      adminPassword: draftSettings.adminPassword.trim() || settings.adminPassword,
      happProfileName: draftSettings.happProfileName.trim() || 'TAMILAN-PRO',
      happSchemeTemplate: draftSettings.happSchemeTemplate.trim() || 'happ://add/{URI}',
      customHappLink: draftSettings.customHappLink?.trim() || '',
    };
    onSaveSettings(sanitized);
    setDraftSettings(sanitized);
    notify('Portal settings updated and synced to index.php export.');
  };

  const MAX_TEXT_FILE_BYTES = 150 * 1024;
  const ALLOWED_CODE_ACCEPT =
    '.cs,.xaml,.csproj,.java,.txt,.cfg,.json,.ini,.conf,.xml,.yaml,.yml,.lua,.sh,.py,.js,.css,.md,.ovpn';

  const UNITY_CS_STARTER = `using UnityEngine;\n\npublic class PortalSwitchHandler : MonoBehaviour\n{\n    public bool switchEnabled = true;\n\n    public void ApplySwitchState(bool active)\n    {\n        switchEnabled = active;\n        Debug.Log($"[TAMILAN] Switch state: {(active ? "ON" : "OFF")}");\n    }\n}`;

  const MAUI_CS_STARTER = `using Microsoft.Maui.Controls;\n\nnamespace TamilanPortalApp;\n\npublic partial class SwitchControlPage : ContentPage\n{\n    public bool IsSwitchEnabled { get; private set; } = true;\n\n    public void OnPortalSwitchChanged(bool active)\n    {\n        IsSwitchEnabled = active;\n    }\n}`;

  const handleSwitchFileUpload = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_TEXT_FILE_BYTES) {
      setOptUploadError('File is too large. Max size is 150 KB plain text/source code.');
      return;
    }
    setOptUploadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setEditingOptFileName(file.name);
      setEditingOptCode(text);
    };
    reader.onerror = () => {
      setOptUploadError('Could not read file. Choose a plain-text, .cs, or .java source file.');
    };
    reader.readAsText(file);
  };

  const handleResourceFileUpload = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_TEXT_FILE_BYTES) {
      setResError('File is too large. Max size is 150 KB plain text/source code.');
      return;
    }
    setResError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const dotIdx = file.name.lastIndexOf('.');
      const ext = dotIdx >= 0 ? file.name.slice(dotIdx + 1).toLowerCase() : '';
      if (!resName.trim()) {
        setResName(dotIdx > 0 ? file.name.slice(0, dotIdx) : file.name);
      }
      if (ext) setResFileExt(ext);
      const detectedCs = detectCSharpFramework(text, file.name);
      if (detectedCs) {
        setResType(detectedCs);
      } else if (ext === 'cs' || ext === 'xaml' || isCSharpCode(text, file.name)) {
        setResType(ext === 'xaml' ? 'maui_csharp' : 'unity_csharp');
      } else if (ext === 'java' || isJavaCode(text, file.name)) {
        setResType('java');
      } else if (ext === 'json') {
        setResType('json');
      } else if (isVpnConfigUri(text)) {
        setResType('config_uri');
      } else {
        setResType('code');
      }
      setResCode(text);
    };
    reader.onerror = () => {
      setResError('Could not read file. Choose a plain-text, .cs, or .java source file.');
    };
    reader.readAsText(file);
  };

  const handleAddResourceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resName.trim() || !resCode.trim()) {
      setResError('Resource name and code/URL are required.');
      return;
    }
    if (resType === 'json') {
      const check = parseResourceJson(resCode.trim());
      if (!check.ok) {
        setResError(check.error);
        return;
      }
    }
    if (resType === 'link' && !safeHttpUrl(resCode.trim())) {
      setResError('Please enter a valid http:// or https:// URL.');
      return;
    }
    if (resType === 'image' && !safeImageUrl(resCode.trim())) {
      setResError('Please enter a valid HTTPS image URL or base64 image.');
      return;
    }
    setResError(null);
    onAddResource({
      name: resName.trim(),
      description: resDesc.trim(),
      type: resType,
      target: resTarget,
      targetOptionId: resTargetOptionId || undefined,
      code: resCode.trim(),
      fileExt:
        resFileExt.trim() ||
        (resType === 'unity_csharp' || resType === 'maui_csharp'
          ? 'cs'
          : resType === 'java'
          ? 'java'
          : undefined),
      enabled: resEnabled,
    });
    notify(`Saved resource "${resName.trim()}" — auto-synced live to user console.`);
    setResName('');
    setResDesc('');
    setResTargetOptionId('');
    setResFileExt('');
    setResCode('');
    setResEnabled(true);
  };

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'keys', label: 'Access Keys', icon: KeyRound },
    { id: 'servers', label: 'Server Nodes', icon: Server },
    { id: 'options', label: 'Console Options', icon: SlidersHorizontal },
    { id: 'resources', label: 'Resources', icon: Package },
    { id: 'settings', label: 'Portal Settings', icon: Settings },
    { id: 'export', label: 'Export index.php', icon: FileCode2 },
  ];

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full shrink-0 border-b border-zinc-200 bg-white dark:border-[#22222f] dark:bg-[#0e0e14] lg:w-64 lg:border-b-0 lg:border-r">
        <div className="flex h-full flex-col justify-between p-5">
          <div>
            <div className="pb-5 pr-40 border-b border-zinc-200/80 dark:border-zinc-800/80 lg:pr-0">
              <BrandMark
                primary={settings.brandPrimary}
                accent="ADMIN"
                subtitle="Admin Control"
                size="sm"
              />
            </div>

            <nav
              aria-label="Admin Control sections"
              className="mt-5 flex flex-row gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-red-600/12 text-red-700 font-semibold dark:bg-red-500/15 dark:text-amber-300'
                        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mt-5 hidden flex-col gap-2 border-t border-zinc-200/80 pt-5 dark:border-zinc-800/80 lg:flex">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#15151f] dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <span>Open Customer Website</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={onSignOut}
              className="flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out of Admin</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0">
        <header className="border-b border-zinc-200 bg-white/80 px-5 py-4 backdrop-blur dark:border-[#22222f] dark:bg-[#0e0e14]/90 sm:px-8 lg:pr-48">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {settings.brandPrimary} Admin Control /{' '}
                <span className="text-zinc-900 dark:text-zinc-200 font-medium">
                  {navItems.find((n) => n.id === activeTab)?.label}
                </span>
              </p>
              <h1 className="mt-0.5 font-display text-2xl font-bold text-zinc-950 dark:text-white truncate">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h1>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {activeTab !== 'export' ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('export')}
                  className="violet-cta inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export index.php</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveTab('keys')}
                  className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-[#171722] dark:text-zinc-100 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Manage Keys</span>
                </button>
              )}
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out"
                className="inline-flex lg:hidden items-center justify-center rounded-xl border border-zinc-200 bg-white p-2 text-zinc-600 dark:border-zinc-800 dark:bg-[#171722] dark:text-zinc-300 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 space-y-6">
          {firebaseSync && (
            <div
              className={`flex flex-col gap-3 rounded-2xl border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between ${
                firebaseSync.connected
                  ? 'border-emerald-200 bg-emerald-50/80 dark:border-emerald-500/25 dark:bg-emerald-500/10'
                  : 'border-amber-200 bg-amber-50/80 dark:border-amber-500/25 dark:bg-amber-500/10'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <Cloud
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    firebaseSync.connected
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                    {firebaseSync.connected
                      ? `Free Firebase Cloud Active (${firebaseSync.email})`
                      : 'Connect Free Firebase Cloud Sync'}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300">
                    {firebaseSync.connected
                      ? 'All Admin keys, servers, and Happ settings save permanently to Firestore and work on every iPhone & Android.'
                      : 'Sign in once with your Google account so all Admin keys save permanently to Firebase and work on other phones.'}
                  </p>
                  {firebaseSync.error && (
                    <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                      {firebaseSync.error}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {firebaseSync.connected ? (
                  <>
                    <button
                      type="button"
                      disabled={firebaseSync.busy}
                      onClick={firebaseSync.onSyncNow}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${firebaseSync.busy ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>{firebaseSync.busy ? 'Syncing...' : 'Sync Now'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={firebaseSync.onDisconnect}
                      className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#171722] dark:text-zinc-200 cursor-pointer"
                    >
                      Disconnect
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={firebaseSync.busy}
                    onClick={firebaseSync.onConnect}
                    className="violet-cta inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-60 cursor-pointer"
                  >
                    <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{firebaseSync.busy ? 'Connecting...' : 'Connect Google Firebase'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {feedback && (
            <div
              role="status"
              className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
            >
              <span>{feedback}</span>
            </div>
          )}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <section
                aria-label="Key metrics"
                className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
              >
                <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-[#232330] dark:bg-[#121218]">
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Active Keys
                  </p>
                  <p className="mt-2 font-mono text-3xl font-bold text-zinc-950 tabular-nums dark:text-white">
                    {metrics.activeKeys}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {metrics.totalKeys} total keys issued
                  </p>
                </div>

                <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-[#232330] dark:bg-[#121218]">
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Bound Devices
                  </p>
                  <p className="mt-2 font-mono text-3xl font-bold text-zinc-950 tabular-nums dark:text-white">
                    {metrics.boundDevices}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    {settings.enforceDeviceLock ? 'Lock enforced' : 'Lock relaxed'}
                  </p>
                </div>

                <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-[#232330] dark:bg-[#121218]">
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Online Servers
                  </p>
                  <p className="mt-2 font-mono text-3xl font-bold text-zinc-950 tabular-nums dark:text-white">
                    {metrics.onlineServers}
                    <span className="text-lg font-medium text-zinc-400">
                      /{metrics.totalServers}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    Managed connection nodes
                  </p>
                </div>

                <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-[#232330] dark:bg-[#121218]">
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Console Options
                  </p>
                  <p className="mt-2 font-mono text-3xl font-bold text-zinc-950 tabular-nums dark:text-white">
                    {options.filter((o) => o.defaultEnabled).length}
                    <span className="text-lg font-medium text-zinc-400">/{options.length}</span>
                  </p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    ON by default ({options.filter((o) => o.adminLocked).length} locked)
                  </p>
                </div>
              </section>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
                <section className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-[#232330] dark:bg-[#121218] lg:col-span-3">
                  <div className="flex items-center justify-between gap-4 border-b border-zinc-200/80 pb-4 dark:border-zinc-800/80">
                    <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                      Recent Activity
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('keys')}
                      className="text-xs font-semibold text-red-600 hover:underline dark:text-amber-400 cursor-pointer"
                    >
                      View all keys
                    </button>
                  </div>
                  <div className="mt-4 divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                    {activity.slice(0, 6).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-4 py-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {entry.action}
                          </p>
                          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 truncate">
                            {entry.actor} · <span className="font-mono">{entry.target}</span>
                          </p>
                        </div>
                        <span className="font-mono text-xs text-zinc-400 whitespace-nowrap shrink-0">
                          {new Date(entry.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-[#232330] dark:bg-[#121218] lg:col-span-2 flex flex-col justify-between">
                  <div>
                    <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                      Quick Actions
                    </h2>
                    <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                      Manage keys, toggle console options, or download your ready-to-host{' '}
                      <code className="font-mono">index.php</code>.
                    </p>
                  </div>

                  <div className="mt-6 space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab('options')}
                      className="flex w-full items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm font-semibold text-zinc-900 transition-colors hover:border-red-400 dark:border-zinc-800 dark:bg-[#171722] dark:text-zinc-100 dark:hover:border-red-500 cursor-pointer"
                    >
                      <span>Manage Switch Codes</span>
                      <SlidersHorizontal className="h-4 w-4 text-red-500" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('resources')}
                      className="flex w-full items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm font-semibold text-zinc-900 transition-colors hover:border-red-400 dark:border-zinc-800 dark:bg-[#171722] dark:text-zinc-100 dark:hover:border-red-500 cursor-pointer"
                    >
                      <span>Manage Resources ({resources.length})</span>
                      <Package className="h-4 w-4 text-amber-500" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('export')}
                      className="violet-cta flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-sm cursor-pointer"
                    >
                      <span>Download Single-File index.php</span>
                      <FileCode2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* CONSOLE OPTIONS TAB */}
          {activeTab === 'options' && (
            <div className="space-y-6">
              <section className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-[#232330] dark:bg-[#121218]">
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                  Add Custom Console Option
                </h2>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Every option you add appears as a live ON/OFF toggle inside the user Console and
                  inside your exported <code className="font-mono">index.php</code>.
                </p>

                <form
                  onSubmit={handleAddOptionSubmit}
                  className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12"
                >
                  <div className="lg:col-span-3">
                    <label
                      htmlFor="opt-name"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Option Name
                    </label>
                    <input
                      id="opt-name"
                      type="text"
                      value={optName}
                      onChange={(e) => setOptName(e.target.value)}
                      placeholder="Game Ping Stabilizer"
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>

                  <div className="lg:col-span-4">
                    <label
                      htmlFor="opt-desc"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Description
                    </label>
                    <input
                      id="opt-desc"
                      type="text"
                      value={optDesc}
                      onChange={(e) => setOptDesc(e.target.value)}
                      placeholder="Reduce packet jitter on mobile networks"
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <label
                      htmlFor="opt-cat"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Category
                    </label>
                    <select
                      id="opt-cat"
                      value={optCategory}
                      onChange={(e) => setOptCategory(e.target.value as OptionCategory)}
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    >
                      <option value="Aim">Aim</option>
                      <option value="Visuals">Visuals</option>
                      <option value="Freeze">Freeze</option>
                      <option value="Combat & Move">Combat &amp; Move</option>
                    </select>
                  </div>

                  <div className="flex items-end gap-3 lg:col-span-3">
                    <button
                      type="submit"
                      className="violet-cta inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add Option</span>
                    </button>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-12">
                    <label
                      htmlFor="opt-script"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Script / Config Code (Optional)
                    </label>
                    <textarea
                      id="opt-script"
                      rows={3}
                      value={optScriptCode}
                      onChange={(e) => setOptScriptCode(e.target.value)}
                      placeholder="Paste vless:// URI, wg:// config, or custom script/code snippet..."
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 font-mono text-xs text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                    <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                      Auto-adds to User <strong className="font-semibold">FUNCTIONS</strong>,{' '}
                      <strong className="font-semibold">GUIDE</strong>, and exported /{' '}
                      <code className="font-mono">?sub=</code> bundles immediately (stored safely as plain text).
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-5 sm:col-span-2 lg:col-span-12">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={optDefaultOn}
                        onChange={(e) => setOptDefaultOn(e.target.checked)}
                        className="h-4 w-4 rounded accent-red-600"
                      />
                      <span>Default ON for users</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={optLocked}
                        onChange={(e) => setOptLocked(e.target.checked)}
                        className="h-4 w-4 rounded accent-amber-500"
                      />
                      <span>Lock option (users cannot override)</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      <span>Badge:</span>
                      <select
                        value={optRiskTag}
                        onChange={(e) => setOptRiskTag(e.target.value as OptionSafetyTag)}
                        className="rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs dark:border-zinc-700 dark:bg-[#181822]"
                      >
                        <option value="SAFE">SAFE</option>
                        <option value="UNDER TESTING">UNDER TESTING</option>
                        <option value="RISK">RISK</option>
                        <option value="NONE">NONE</option>
                      </select>
                    </label>
                  </div>
                </form>

                {optError && (
                  <p role="alert" className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">
                    {optError}
                  </p>
                )}
              </section>

              {/* LIVE AUTO-UPDATE PUBLISHER */}
              <section className="rounded-2xl border border-emerald-500/35 bg-white p-6 dark:border-emerald-500/30 dark:bg-[#121218]">
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                  Live Auto-Update Publisher
                </h2>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Push a new update version, message, or config code. Open customer portals
                  auto-sync in place without closing or logging out.
                </p>

                <form
                  onSubmit={handlePublishUpdateSubmit}
                  className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12"
                >
                  <div className="lg:col-span-2">
                    <label
                      htmlFor="upd-version"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Version
                    </label>
                    <input
                      id="upd-version"
                      type="text"
                      value={updVersion}
                      onChange={(e) => setUpdVersion(e.target.value)}
                      placeholder="2.1"
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 font-mono text-sm text-zinc-900 focus:border-emerald-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>
                  <div className="lg:col-span-4">
                    <label
                      htmlFor="upd-title"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Update Title
                    </label>
                    <input
                      id="upd-title"
                      type="text"
                      value={updTitle}
                      onChange={(e) => setUpdTitle(e.target.value)}
                      placeholder="Sri Lanka fast route update"
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 focus:border-emerald-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>
                  <div className="lg:col-span-6">
                    <label
                      htmlFor="upd-note"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Update Note (shown to customers)
                    </label>
                    <input
                      id="upd-note"
                      type="text"
                      value={updNote}
                      onChange={(e) => setUpdNote(e.target.value)}
                      placeholder="New Colombo VLESS node & multi-VPN configs synced."
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 focus:border-emerald-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-9">
                    <label
                      htmlFor="upd-code"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Update Coding / Config Snippet (Optional)
                    </label>
                    <textarea
                      id="upd-code"
                      rows={3}
                      value={updCode}
                      onChange={(e) => setUpdCode(e.target.value)}
                      placeholder="Paste updated vless:// URI or config code here..."
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 font-mono text-xs text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>
                  <div className="flex items-end sm:col-span-2 lg:col-span-3">
                    <button
                      type="submit"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500 cursor-pointer whitespace-nowrap"
                    >
                      <span>Publish Live Update</span>
                    </button>
                  </div>
                </form>
              </section>

              <section className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-[#232330] dark:bg-[#121218]">
                <div className="flex items-center justify-between border-b border-zinc-200/80 pb-4 dark:border-zinc-800/80">
                  <div>
                    <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                      Active Console Toggles ({options.length})
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Turn defaults ON/OFF or lock policies across every signed-in device.
                    </p>
                  </div>
                </div>

                <div className="mt-2 divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                  {options.map((opt) => {
                    const isEditing = editingOptId === opt.id;
                    const codeTrim = opt.scriptCode?.trim() || '';
                    const detectedBadge = codeTrim
                      ? isVpnConfigUri(codeTrim)
                        ? 'VPN URI'
                        : isJavaCode(codeTrim, opt.scriptFileName)
                        ? 'JAVA'
                        : safeHttpUrl(codeTrim)
                        ? 'LINK'
                        : (codeTrim.startsWith('{') || codeTrim.startsWith('[')) &&
                          parseResourceJson(codeTrim).ok
                        ? 'JSON'
                        : 'SCRIPT'
                      : null;
                    const boundResources = resources.filter((r) => r.targetOptionId === opt.id);
                    return (
                      <div key={opt.id} className="py-4 space-y-3">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                                {opt.name}
                              </h3>
                              {opt.scriptFileName?.trim() && (
                                <span
                                  data-testid={`admin-switch-filename-${opt.key}`}
                                  className="inline-flex items-center gap-1 rounded-md border border-sky-500/45 bg-sky-500/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-700 dark:text-sky-300"
                                >
                                  <FileText className="h-3 w-3" aria-hidden="true" />
                                  <span>{opt.scriptFileName.trim()}</span>
                                </span>
                              )}
                              {detectedBadge && (
                                <span className="inline-flex items-center rounded-md border border-amber-500/40 bg-amber-500/12 px-1.5 py-0.5 text-[10px] font-bold tracking-[0.06em] uppercase text-amber-700 dark:text-amber-300">
                                  {detectedBadge}
                                </span>
                              )}
                              {boundResources.map((br) => (
                                <span
                                  key={br.id}
                                  className="inline-flex items-center rounded-md border border-emerald-500/40 bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300"
                                >
                                  {br.name}
                                </span>
                              ))}
                              {opt.pointerCodes &&
                                AIMBOT_PRESETS.filter((p) => opt.pointerCodes?.[p.key]?.code).map((p) => (
                                  <span
                                    key={p.key}
                                    data-testid={`admin-pointer-badge-${opt.key}-${p.key}`}
                                    className="inline-flex items-center gap-1 rounded-md border border-amber-500/45 bg-amber-500/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-700 dark:text-amber-300"
                                  >
                                    <Crosshair className="h-2.5 w-2.5" aria-hidden="true" />
                                    <span>
                                      {p.label}: {opt.pointerCodes?.[p.key]?.fileName || 'CODE'}
                                    </span>
                                  </span>
                                ))}
                              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                · {opt.category}
                              </span>
                              <span className="font-mono text-[11px] text-zinc-400">
                                {opt.key}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                              {opt.description}
                            </p>
                            {!isEditing && opt.scriptCode && (
                              <pre className="mt-1.5 max-w-full overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono text-[10.5px] text-zinc-700 dark:border-zinc-800 dark:bg-[#0d0a0f] dark:text-amber-200/90">
                                {opt.scriptCode.slice(0, 180)}
                                {opt.scriptCode.length > 180 ? '…' : ''}
                              </pre>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              aria-label={`Edit code for ${opt.name}`}
                              onClick={() => {
                                if (isEditing) {
                                  setEditingOptId(null);
                                  setEditingOptCode('');
                                  setEditingOptFileName('');
                                  setEditingPointerKey('main');
                                  setOptUploadError(null);
                                } else {
                                  setEditingOptId(opt.id);
                                  setEditingPointerKey('main');
                                  setEditingOptCode(opt.scriptCode ?? '');
                                  setEditingOptFileName(opt.scriptFileName ?? '');
                                  setOptUploadError(null);
                                }
                              }}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                                isEditing || opt.scriptCode || opt.scriptFileName
                                  ? 'border-amber-400/60 bg-amber-500/12 text-amber-800 dark:text-amber-300'
                                  : 'border-zinc-200 bg-white text-zinc-700 hover:border-red-400 dark:border-zinc-700 dark:bg-[#181822] dark:text-zinc-200'
                              }`}
                            >
                              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>
                                {isEditing
                                  ? 'Close Editor'
                                  : opt.scriptCode || opt.scriptFileName
                                  ? 'Edit File / Code'
                                  : 'Add File / Code'}
                              </span>
                            </button>

                            <button
                              type="button"
                              role="switch"
                              aria-checked={opt.defaultEnabled}
                              aria-label={`Default state for ${opt.name}`}
                              onClick={() => {
                                onToggleOptionDefault(opt.id);
                                notify(
                                  `${opt.name} default set to ${
                                    !opt.defaultEnabled ? 'ON' : 'OFF'
                                  }.`
                                );
                              }}
                              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                                opt.defaultEnabled
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                                  : 'border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-[#181822] dark:text-zinc-400'
                              }`}
                            >
                              <span>{opt.defaultEnabled ? 'Default ON' : 'Default OFF'}</span>
                            </button>

                            <button
                              type="button"
                              aria-label={
                                opt.adminLocked ? `Unlock ${opt.name}` : `Lock ${opt.name}`
                              }
                              onClick={() => {
                                onToggleOptionLock(opt.id);
                                notify(
                                  `${opt.name} ${
                                    !opt.adminLocked ? 'locked by Admin' : 'unlocked for users'
                                  }.`
                                );
                              }}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                                opt.adminLocked
                                  ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
                                  : 'border-zinc-200 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-[#181822] dark:text-zinc-300'
                              }`}
                            >
                              {opt.adminLocked ? (
                                <>
                                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Locked</span>
                                </>
                              ) : (
                                <>
                                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Unlocked</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              aria-label={`Delete option ${opt.name}`}
                              onClick={() => {
                                onDeleteOption(opt.id);
                                notify(`Deleted option "${opt.name}".`);
                              }}
                              className="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:border-red-300 hover:text-red-600 dark:border-zinc-700 dark:bg-[#181822] dark:text-zinc-300 dark:hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-3.5 dark:bg-[#18130e]">
                            {opt.featuredType === 'aimbot' && (
                              <div className="mb-3 border-b border-amber-500/20 pb-3">
                                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-amber-800 dark:text-amber-300">
                                  <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Select Target Pointer to Attach Source Code</span>
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingPointerKey('main');
                                      setEditingOptFileName(opt.scriptFileName ?? '');
                                      setEditingOptCode(opt.scriptCode ?? '');
                                      setOptUploadError(null);
                                    }}
                                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                                      editingPointerKey === 'main'
                                        ? 'border-amber-400 bg-amber-500/25 text-amber-900 dark:text-amber-100'
                                        : 'border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-[#141115] dark:text-zinc-300'
                                    }`}
                                  >
                                    <span>Main Switch</span>
                                    {opt.scriptCode && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
                                  </button>
                                  {AIMBOT_PRESETS.map((preset) => {
                                    const hasCode = Boolean(opt.pointerCodes?.[preset.key]?.code);
                                    const selected = editingPointerKey === preset.key;
                                    return (
                                      <button
                                        key={preset.key}
                                        type="button"
                                        data-testid={`admin-pointer-btn-${preset.key}`}
                                        onClick={() => {
                                          setEditingPointerKey(preset.key);
                                          setEditingOptFileName(opt.pointerCodes?.[preset.key]?.fileName ?? '');
                                          setEditingOptCode(opt.pointerCodes?.[preset.key]?.code ?? '');
                                          setOptUploadError(null);
                                        }}
                                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                                          selected
                                            ? 'border-red-400 bg-red-500/20 text-red-900 dark:text-amber-100'
                                            : 'border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-[#141115] dark:text-zinc-300'
                                        }`}
                                      >
                                        <Crosshair className="h-3 w-3" aria-hidden="true" />
                                        <span>
                                          {preset.label} ({preset.percent}%)
                                        </span>
                                        {hasCode && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                              <div>
                                <label
                                  htmlFor={`edit-filename-${opt.id}`}
                                  className="block text-xs font-semibold text-zinc-800 dark:text-amber-200"
                                >
                                  File / Resource Name (
                                  {opt.featuredType === 'aimbot' && editingPointerKey !== 'main'
                                    ? `${AIMBOT_PRESETS.find((p) => p.key === editingPointerKey)?.label ?? editingPointerKey} pointer`
                                    : opt.name}
                                  )
                                </label>
                                <input
                                  id={`edit-filename-${opt.id}`}
                                  type="text"
                                  value={editingOptFileName}
                                  onChange={(e) => setEditingOptFileName(e.target.value)}
                                  placeholder={
                                    opt.featuredType === 'aimbot' && editingPointerKey !== 'main'
                                      ? `e.g. ${AIMBOT_PRESETS.find((p) => p.key === editingPointerKey)?.label ?? 'Neck'}.java`
                                      : 'e.g. Aimbot.java, aimbot-neck.json, preset.cfg'
                                  }
                                  className="mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 focus:border-amber-500 focus:outline-none dark:border-zinc-700 dark:bg-[#0e0b0d] dark:text-amber-100"
                                />
                              </div>
                              <label
                                htmlFor={`upload-file-${opt.id}`}
                                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-500/45 bg-sky-500/12 px-3.5 py-2 text-xs font-bold text-sky-800 hover:bg-sky-500/20 dark:text-sky-300 cursor-pointer"
                              >
                                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Upload File (.java / .json / .cfg)</span>
                                <input
                                  id={`upload-file-${opt.id}`}
                                  type="file"
                                  accept={ALLOWED_CODE_ACCEPT}
                                  className="sr-only"
                                  onChange={(e) => {
                                    handleSwitchFileUpload(e.target.files?.[0]);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                            </div>
                            {optUploadError && (
                              <p role="alert" className="mt-2 text-xs font-medium text-red-600 dark:text-red-400">
                                {optUploadError}
                              </p>
                            )}
                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-zinc-500 dark:text-zinc-400">
                                C# Target:
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!editingOptFileName.trim() || !editingOptFileName.endsWith('.cs')) {
                                    setEditingOptFileName(`${opt.key.replace(/[^a-zA-Z0-9]+/g, '_')}_Unity.cs`);
                                  }
                                  if (!editingOptCode.trim()) {
                                    setEditingOptCode(UNITY_CS_STARTER);
                                  }
                                }}
                                className="rounded-lg border border-sky-500/45 bg-sky-500/12 px-2.5 py-1 text-[11px] font-bold text-sky-800 hover:bg-sky-500/20 dark:text-sky-300 cursor-pointer"
                              >
                                Unity (C# .cs)
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!editingOptFileName.trim() || !editingOptFileName.endsWith('.cs')) {
                                    setEditingOptFileName(`${opt.key.replace(/[^a-zA-Z0-9]+/g, '_')}_Maui.cs`);
                                  }
                                  if (!editingOptCode.trim()) {
                                    setEditingOptCode(MAUI_CS_STARTER);
                                  }
                                }}
                                className="rounded-lg border border-violet-500/45 bg-violet-500/12 px-2.5 py-1 text-[11px] font-bold text-violet-800 hover:bg-violet-500/20 dark:text-violet-300 cursor-pointer"
                              >
                                .NET MAUI (C# .cs)
                              </button>
                            </div>
                            <label
                              htmlFor={`edit-code-${opt.id}`}
                              className="mt-3 block text-xs font-semibold text-zinc-800 dark:text-amber-200"
                            >
                              C# (Unity / .NET MAUI) / Java / Source Code attached to{' '}
                              <strong>
                                {opt.featuredType === 'aimbot' && editingPointerKey !== 'main'
                                  ? `${opt.name} → ${AIMBOT_PRESETS.find((p) => p.key === editingPointerKey)?.label ?? editingPointerKey} Pointer`
                                  : opt.name}
                              </strong>{' '}
                              (auto-syncs live)
                            </label>
                            <textarea
                              id={`edit-code-${opt.id}`}
                              rows={5}
                              value={editingOptCode}
                              onChange={(e) => setEditingOptCode(e.target.value)}
                              placeholder="Paste Unity C# (.cs), .NET MAUI C# (.cs), Java source code, vless:// URI, JSON preset, or HTTPS link..."
                              className="mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 focus:border-amber-500 focus:outline-none dark:border-zinc-700 dark:bg-[#0e0b0d] dark:text-amber-100"
                            />
                            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                Displays filename &amp; source safely inside the <strong>{opt.name}</strong> switch (plain text, never executed).
                              </p>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingOptId(null);
                                    setEditingOptCode('');
                                    setEditingOptFileName('');
                                    setEditingPointerKey('main');
                                    setOptUploadError(null);
                                  }}
                                  className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-[#1a161c] dark:text-zinc-300 cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const pKey =
                                      opt.featuredType === 'aimbot' && editingPointerKey !== 'main'
                                        ? editingPointerKey
                                        : undefined;
                                    onUpdateOptionCode(opt.id, editingOptCode, editingOptFileName, pKey);
                                    if (!pKey) {
                                      setEditingOptId(null);
                                    }
                                    setOptUploadError(null);
                                    notify(
                                      pKey
                                        ? `Saved source code for ${AIMBOT_PRESETS.find((p) => p.key === pKey)?.label ?? pKey} pointer!`
                                        : `Saved "${editingOptFileName || opt.name}" — auto-updated live across website!`
                                    );
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
                                >
                                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>
                                    {opt.featuredType === 'aimbot' && editingPointerKey !== 'main'
                                      ? 'Save Pointer Source'
                                      : 'Save File & Auto-Update'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* RESOURCES TAB */}
          {activeTab === 'resources' && (
            <div className="space-y-6">
              <section className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-[#232330] dark:bg-[#121218]">
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                  Add Live Resource Code
                </h2>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Add Unity (C#), .NET MAUI (C#), Java, VPN URIs, JSON presets, config files, links, or images.
                  Bind to any switch or tab — synced live for copy &amp; download.
                </p>

                {/* 2-Option C# Platform Quick Selector: Unity or .NET MAUI */}
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    data-testid="quick-select-unity-csharp"
                    onClick={() => {
                      setResType('unity_csharp');
                      setResTarget('functions');
                      setResFileExt('cs');
                      if (!resName.trim()) setResName('Unity Switch Handler');
                      if (!resCode.trim()) setResCode(UNITY_CS_STARTER);
                    }}
                    className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition-all cursor-pointer ${
                      resType === 'unity_csharp'
                        ? 'border-sky-500 bg-sky-500/12 shadow-sm dark:border-sky-400 dark:bg-sky-500/15'
                        : 'border-zinc-200 bg-zinc-50 hover:border-sky-400 dark:border-[#2a2a38] dark:bg-[#181822]'
                    }`}
                  >
                    <div>
                      <p className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                        Unity (C#)
                      </p>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                        Attach Unity MonoBehaviour / C# (.cs) source code
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-sky-500/20 px-2 py-0.5 font-mono text-[10px] font-extrabold text-sky-700 dark:text-sky-300">
                      .CS
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="quick-select-maui-csharp"
                    onClick={() => {
                      setResType('maui_csharp');
                      setResTarget('functions');
                      setResFileExt('cs');
                      if (!resName.trim()) setResName('.NET MAUI Switch Page');
                      if (!resCode.trim()) setResCode(MAUI_CS_STARTER);
                    }}
                    className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition-all cursor-pointer ${
                      resType === 'maui_csharp'
                        ? 'border-violet-500 bg-violet-500/12 shadow-sm dark:border-violet-400 dark:bg-violet-500/15'
                        : 'border-zinc-200 bg-zinc-50 hover:border-violet-400 dark:border-[#2a2a38] dark:bg-[#181822]'
                    }`}
                  >
                    <div>
                      <p className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                        .NET MAUI (C#)
                      </p>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                        Attach .NET MAUI ContentPage / C# (.cs) source code
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-violet-500/20 px-2 py-0.5 font-mono text-[10px] font-extrabold text-violet-700 dark:text-violet-300">
                      .CS
                    </span>
                  </button>
                </div>

                <form
                  onSubmit={handleAddResourceSubmit}
                  className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12"
                >
                  <div className="lg:col-span-4">
                    <label
                      htmlFor="res-name"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Resource Name
                    </label>
                    <input
                      id="res-name"
                      type="text"
                      value={resName}
                      onChange={(e) => setResName(e.target.value)}
                      placeholder="Unity Script / .NET MAUI Page / Preset"
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>

                  <div className="lg:col-span-3">
                    <label
                      htmlFor="res-type"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Platform / Type
                    </label>
                    <select
                      id="res-type"
                      value={resType}
                      onChange={(e) => {
                        const next = e.target.value as ResourceType;
                        setResType(next);
                        if (next === 'unity_csharp' || next === 'maui_csharp') {
                          setResFileExt('cs');
                        } else if (next === 'java') {
                          setResFileExt('java');
                        }
                      }}
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    >
                      <option value="unity_csharp">Unity (C# .cs)</option>
                      <option value="maui_csharp">.NET MAUI (C# .cs)</option>
                      <option value="config_uri">VPN Config URI (vless/wg/trojan)</option>
                      <option value="java">Java Source Code (.java)</option>
                      <option value="json">JSON Preset Table</option>
                      <option value="code">Source Code / Config File</option>
                      <option value="link">External HTTPS Link</option>
                      <option value="image">Image (HTTPS / base64)</option>
                    </select>
                  </div>

                  <div className="lg:col-span-3">
                    <label
                      htmlFor="res-target"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Show In Tab
                    </label>
                    <select
                      id="res-target"
                      value={resTarget}
                      onChange={(e) => setResTarget(e.target.value as ResourceTarget)}
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    >
                      <option value="all">All Tabs</option>
                      <option value="functions">Functions</option>
                      <option value="skin">Skin</option>
                      <option value="install">Install</option>
                      <option value="guide">Guide</option>
                    </select>
                  </div>

                  <div className="lg:col-span-2">
                    <label
                      htmlFor="res-ext"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      File Ext
                    </label>
                    <input
                      id="res-ext"
                      type="text"
                      value={resFileExt}
                      onChange={(e) => setResFileExt(e.target.value)}
                      placeholder="java / cfg / json"
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 font-mono text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-6">
                    <label
                      htmlFor="res-option"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Attach to Switch (optional)
                    </label>
                    <select
                      id="res-option"
                      value={resTargetOptionId}
                      onChange={(e) => setResTargetOptionId(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    >
                      <option value="">None (tab only)</option>
                      {options.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.name} ({opt.category})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-6 flex flex-col justify-end">
                    <label
                      htmlFor="res-file-upload"
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-500/45 bg-sky-500/12 px-4 py-2.5 text-xs font-bold text-sky-800 hover:bg-sky-500/20 dark:text-sky-300 cursor-pointer"
                    >
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      <span>Upload C# (.cs) / Java / Config File</span>
                      <input
                        id="res-file-upload"
                        type="file"
                        accept={ALLOWED_CODE_ACCEPT}
                        className="sr-only"
                        onChange={(e) => {
                          handleResourceFileUpload(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-12">
                    <label
                      htmlFor="res-desc"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Description (optional)
                    </label>
                    <input
                      id="res-desc"
                      type="text"
                      value={resDesc}
                      onChange={(e) => setResDesc(e.target.value)}
                      placeholder="Shown above this resource in the user console"
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-12">
                    <label
                      htmlFor="res-code"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Resource Code / URL / JSON
                    </label>
                    <textarea
                      id="res-code"
                      rows={4}
                      value={resCode}
                      onChange={(e) => setResCode(e.target.value)}
                      placeholder={
                        resType === 'unity_csharp'
                          ? 'using UnityEngine;\npublic class PortalSwitchHandler : MonoBehaviour {\n  public void ApplySwitchState(bool active) { Debug.Log(active); }\n}'
                          : resType === 'maui_csharp'
                          ? 'using Microsoft.Maui.Controls;\npublic partial class SwitchControlPage : ContentPage {\n  public void OnPortalSwitchChanged(bool active) {}\n}'
                          : resType === 'config_uri'
                          ? 'vless://user@lk-res.example.com:443?encryption=none#SLExtra'
                          : resType === 'java'
                          ? 'public class PortalPreset {\n  public static void main(String[] args) {\n    System.out.println("Ready");\n  }\n}'
                          : resType === 'json'
                          ? '{"dpi":"800","scope":"90","sensi":"high"}'
                          : resType === 'link'
                          ? 'https://example.com/resource'
                          : resType === 'image'
                          ? 'https://example.com/banner.png'
                          : 'Paste config/source code to preview, copy & download...'
                      }
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 font-mono text-xs text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                    {resCode.trim() && (
                      <p className="mt-1 text-[11px] font-semibold">
                        {resType === 'unity_csharp' && (
                          <span className="text-sky-600 dark:text-sky-400">
                            Unity C# (.cs) source ready — stored safely for preview, copy &amp; download (never executed in browser)
                          </span>
                        )}
                        {resType === 'maui_csharp' && (
                          <span className="text-violet-600 dark:text-violet-400">
                            .NET MAUI C# (.cs) source ready — stored safely for preview, copy &amp; download (never executed in browser)
                          </span>
                        )}
                        {resType === 'config_uri' && (
                          <span className={isVpnConfigUri(resCode) ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                            {isVpnConfigUri(resCode)
                              ? 'Valid VPN URI detected — auto-included in bundle & ?sub='
                              : 'Tip: start each line with vless://, vmess://, trojan://, wg://, or ss://'}
                          </span>
                        )}
                        {resType === 'java' && (
                          <span className="text-emerald-600 dark:text-emerald-400">
                            {isJavaCode(resCode)
                              ? 'Java source detected — stored safely as downloadable .java file'
                              : 'Saved as plain-text .java source code (never executed)'}
                          </span>
                        )}
                        {resType === 'json' && (
                          <span className={parseResourceJson(resCode).ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                            {parseResourceJson(resCode).ok
                              ? 'Valid JSON preset — will render as a live table'
                              : 'Invalid JSON syntax'}
                          </span>
                        )}
                        {resType === 'link' && (
                          <span className={safeHttpUrl(resCode) ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                            {safeHttpUrl(resCode)
                              ? 'Valid HTTP(S) URL'
                              : 'Only http:// and https:// URLs are allowed'}
                          </span>
                        )}
                        {resType === 'image' && (
                          <span className={safeImageUrl(resCode) ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                            {safeImageUrl(resCode)
                              ? 'Valid image source'
                              : 'Use an https:// image URL or base64 data:image string'}
                          </span>
                        )}
                        {resType === 'code' && (
                          <span className="text-emerald-600 dark:text-emerald-400">
                            Ready as downloadable plain-text config/source file
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 sm:col-span-2 lg:col-span-12">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={resEnabled}
                        onChange={(e) => setResEnabled(e.target.checked)}
                        className="h-4 w-4 rounded accent-red-600"
                      />
                      <span>Active ON (show immediately in User Console)</span>
                    </label>
                    <button
                      type="submit"
                      className="violet-cta inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm cursor-pointer"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add Resource</span>
                    </button>
                  </div>
                </form>

                {resError && (
                  <p role="alert" className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">
                    {resError}
                  </p>
                )}
              </section>

              <section className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-[#232330] dark:bg-[#121218]">
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                  Active Resources ({resources.length})
                </h2>
                {resources.length === 0 ? (
                  <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                    No resources added yet. Add one above and it will go live immediately.
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                    {resources.map((res) => (
                      <div
                        key={res.id}
                        className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                              {res.name}
                            </h3>
                            <span className="rounded-md border border-amber-500/40 bg-amber-500/12 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                              {getResourceTypeLabel(res.type)}
                            </span>
                            <span className="rounded-md border border-zinc-300 px-1.5 py-0.5 text-[10px] font-bold uppercase text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
                              tab: {res.target}
                            </span>
                            {res.targetOptionId && (
                              <span
                                data-testid={`resource-switch-badge-${res.id}`}
                                className="rounded-md border border-emerald-500/40 bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300"
                              >
                                switch: {options.find((o) => o.id === res.targetOptionId)?.name ?? res.targetOptionId}
                              </span>
                            )}
                          </div>
                          {res.description && (
                            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                              {res.description}
                            </p>
                          )}
                          <pre className="mt-1.5 max-w-full overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono text-[10.5px] text-zinc-700 dark:border-zinc-800 dark:bg-[#0d0a0f] dark:text-amber-200/90">
                            {res.code.slice(0, 180)}
                            {res.code.length > 180 ? '…' : ''}
                          </pre>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={res.enabled}
                            aria-label={`Toggle resource ${res.name}`}
                            onClick={() => {
                              onToggleResource(res.id);
                              notify(`Resource "${res.name}" turned ${!res.enabled ? 'ON' : 'OFF'}.`);
                            }}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                              res.enabled
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-[#181822] dark:text-zinc-400'
                            }`}
                          >
                            {res.enabled ? 'ON' : 'OFF'}
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete resource ${res.name}`}
                            onClick={() => {
                              onDeleteResource(res.id);
                              notify(`Deleted resource "${res.name}".`);
                            }}
                            className="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:border-red-300 hover:text-red-600 dark:border-zinc-700 dark:bg-[#181822] dark:text-zinc-300 dark:hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ACCESS KEYS TAB */}
          {activeTab === 'keys' && (
            <div className="space-y-6">
              <section
                aria-labelledby="create-key-heading"
                className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-[#232330] dark:bg-[#121218]"
              >
                <h2
                  id="create-key-heading"
                  className="font-display text-lg font-bold text-zinc-950 dark:text-white"
                >
                  Generate Access Keys
                </h2>
                <form
                  onSubmit={handleCreateKeysSubmit}
                  className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6"
                >
                  <div>
                    <label
                      htmlFor="gen-prefix"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Prefix
                    </label>
                    <input
                      id="gen-prefix"
                      type="text"
                      value={prefix}
                      onChange={(e) => setPrefix(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 font-mono text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="gen-plan"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Plan Name
                    </label>
                    <input
                      id="gen-plan"
                      type="text"
                      value={planName}
                      onChange={(e) => setPlanName(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="gen-duration"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Duration (Days)
                    </label>
                    <select
                      id="gen-duration"
                      value={useCustomDays ? 'custom' : String(durationDays)}
                      onChange={(e) => {
                        if (e.target.value === 'custom') {
                          setUseCustomDays(true);
                        } else {
                          setUseCustomDays(false);
                          setDurationDays(Number(e.target.value));
                        }
                      }}
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    >
                      <option value="1">1 Day</option>
                      <option value="3">3 Days</option>
                      <option value="7">7 Days</option>
                      <option value="15">15 Days</option>
                      <option value="30">30 Days</option>
                      <option value="90">90 Days</option>
                      <option value="365">365 Days</option>
                      <option value="0">Lifetime (No Expiry)</option>
                      <option value="custom">Custom Days...</option>
                    </select>
                    {useCustomDays && (
                      <input
                        type="number"
                        min={0}
                        max={3650}
                        value={customDaysInput}
                        onChange={(e) => setCustomDaysInput(Number(e.target.value))}
                        placeholder="Days (0 = Lifetime)"
                        className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                      />
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="gen-user-limit"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Users Per Key
                    </label>
                    <select
                      id="gen-user-limit"
                      data-testid="gen-user-limit"
                      value={maxDevicesMode}
                      onChange={(e) =>
                        setMaxDevicesMode(
                          e.target.value as '1' | '10' | '20' | '50' | 'unlimited' | 'custom'
                        )
                      }
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    >
                      <option value="1">1 User</option>
                      <option value="10">10 Users</option>
                      <option value="20">20 Users</option>
                      <option value="50">50 Users</option>
                      <option value="unlimited">Unlimited Users</option>
                      <option value="custom">Custom Users...</option>
                    </select>
                    {maxDevicesMode === 'custom' && (
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        value={customMaxDevices}
                        onChange={(e) => setCustomMaxDevices(Number(e.target.value))}
                        placeholder="Max users"
                        className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                      />
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="gen-qty"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Quantity
                    </label>
                    <input
                      id="gen-qty"
                      type="number"
                      min={1}
                      max={200}
                      value={quantity}
                      onChange={(e) => setQuantity(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 font-mono text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>

                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="violet-cta inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Create Key</span>
                    </button>
                  </div>

                  <div className="sm:col-span-1 lg:col-span-2">
                    <label
                      htmlFor="gen-platform"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Platform
                    </label>
                    <select
                      id="gen-platform"
                      value={platform}
                      onChange={(e) =>
                        setPlatform(e.target.value as AccessKeyRecord['platform'])
                      }
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    >
                      <option value="iOS & Android">iOS & Android</option>
                      <option value="Android">Android</option>
                      <option value="iOS">iOS</option>
                      <option value="All Devices">All Devices</option>
                    </select>
                  </div>

                  <div className="sm:col-span-1 lg:col-span-4">
                    <label
                      htmlFor="gen-note"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Note (optional)
                    </label>
                    <input
                      id="gen-note"
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Customer label, reseller reference, or order ID"
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100 dark:placeholder:text-zinc-500"
                    />
                  </div>
                </form>
              </section>

              <section
                aria-labelledby="registry-heading"
                className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-[#232330] dark:bg-[#121218]"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <h2
                      id="registry-heading"
                      className="font-display text-lg font-bold text-zinc-950 dark:text-white"
                    >
                      Access Keys Registry
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      Showing {filteredKeys.length} of {keys.length} keys
                    </p>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        aria-label="Search access keys"
                        value={keyQuery}
                        onChange={(e) => setKeyQuery(e.target.value)}
                        placeholder="Search key, plan, device..."
                        className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100 sm:w-56"
                      />
                    </div>

                    <div
                      role="group"
                      aria-label="Filter keys by status"
                      className="inline-flex items-center gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-[#181822]"
                    >
                      {(
                        [
                          ['all', 'All'],
                          ['active', 'Active'],
                          ['bound', 'Bound'],
                          ['paused', 'Paused'],
                          ['expired', 'Expired'],
                          ['revoked', 'Revoked'],
                        ] as const
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setKeyFilter(val)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            keyFilter === val
                              ? 'bg-white text-zinc-950 shadow-xs dark:bg-[#262635] dark:text-white'
                              : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {filteredKeys.length === 0 ? (
                  <div className="py-12 text-center">
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                      No access keys match your current filter.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setKeyQuery('');
                        setKeyFilter('all');
                      }}
                      className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#191924] dark:text-zinc-200 cursor-pointer"
                    >
                      Clear filters
                    </button>
                  </div>
                ) : (
                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-zinc-200 text-xs font-semibold text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                          <th className="py-3 pr-4">Access Key</th>
                          <th className="py-3 px-3">Plan & Platform</th>
                          <th className="py-3 px-3">Status</th>
                          <th className="py-3 px-3">Remaining</th>
                          <th className="py-3 px-3">Device Lock</th>
                          <th className="py-3 pl-3 text-right">Admin Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                        {filteredKeys.map((k) => {
                          const status = getComputedKeyStatus(k);
                          return (
                            <tr
                              key={k.id}
                              className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/40"
                            >
                              <td className="py-3.5 pr-4 whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-semibold text-zinc-950 dark:text-white">
                                    {k.key}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`Copy key ${k.key}`}
                                    onClick={() => handleCopyKey(k.id, k.key)}
                                    className="rounded p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                                  >
                                    {copiedKeyId === k.id ? (
                                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </div>
                                {k.note && (
                                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 max-w-[240px] truncate">
                                    {k.note}
                                  </p>
                                )}
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                  {k.planName}
                                </p>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                  {k.platform}
                                </p>
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <span
                                  className={`text-xs font-semibold capitalize ${STATUS_STYLE[status]}`}
                                >
                                  {status}
                                </span>
                              </td>
                              <td className="py-3.5 px-3 font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                                {formatRemainingDuration(k.expiresAt)}
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                {(() => {
                                  const boundList = getKeyBoundDevices(k);
                                  const maxDev = getEffectiveMaxDevices(k);
                                  const selectVal =
                                    maxDev === null
                                      ? '0'
                                      : [1, 10, 20, 50].includes(maxDev)
                                      ? String(maxDev)
                                      : 'custom';
                                  return (
                                    <div className="space-y-1">
                                      <div className="flex items-center gap-1.5">
                                        <span
                                          className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                                            maxDev === null
                                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                              : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                          }`}
                                        >
                                          {formatKeyDeviceLimit(k)}
                                        </span>
                                        <select
                                          aria-label={`Change user limit for ${k.key}`}
                                          value={selectVal}
                                          onChange={(e) => {
                                            const v = e.target.value;
                                            if (v === 'custom') return;
                                            const num = Number(v);
                                            onUpdateKeyLimit(k.id, num === 0 ? null : num);
                                            notify(
                                              `Updated ${k.key} limit to ${num === 0 ? 'Unlimited' : `${num} users`}.`
                                            );
                                          }}
                                          className="rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-[#181822] dark:text-zinc-200 cursor-pointer"
                                        >
                                          <option value="1">1</option>
                                          <option value="10">10</option>
                                          <option value="20">20</option>
                                          <option value="50">50</option>
                                          <option value="0">∞ Unlim</option>
                                          {selectVal === 'custom' && (
                                            <option value="custom">{maxDev}</option>
                                          )}
                                        </select>
                                      </div>
                                      {boundList.length > 0 && (
                                        <p className="font-mono text-[10.5px] text-zinc-500 dark:text-zinc-400">
                                          {boundList[0].label}
                                          {boundList.length > 1 ? ` +${boundList.length - 1} more` : ''}
                                        </p>
                                      )}
                                    </div>
                                  );
                                })()}
                              </td>
                              <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={getKeyBoundDevices(k).length === 0}
                                    onClick={() => {
                                      onResetDevice(k.id);
                                      notify(`Reset device lock for ${k.key}.`);
                                    }}
                                    title="Reset linked devices"
                                    aria-label={`Reset device lock for ${k.key}`}
                                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:border-red-400 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-zinc-200 disabled:hover:text-zinc-700 dark:border-zinc-700 dark:bg-[#181822] dark:text-zinc-300 dark:hover:border-red-500 dark:disabled:hover:border-zinc-700 dark:disabled:hover:text-zinc-300 cursor-pointer"
                                  >
                                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                    <span>Reset Device</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      onExtendKey(k.id, 30);
                                      notify(`Extended ${k.key} by 30 days.`);
                                    }}
                                    aria-label={`Extend ${k.key} by 30 days`}
                                    className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 font-mono text-xs font-medium text-zinc-700 hover:border-amber-400 hover:text-amber-700 dark:border-zinc-700 dark:bg-[#181822] dark:text-zinc-300 dark:hover:border-amber-500 cursor-pointer"
                                  >
                                    +30d
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      onTogglePauseKey(k.id);
                                      notify(
                                        k.state === 'paused'
                                          ? `Resumed ${k.key}.`
                                          : `Paused ${k.key}.`
                                      );
                                    }}
                                    aria-label={
                                      k.state === 'paused'
                                        ? `Resume ${k.key}`
                                        : `Pause ${k.key}`
                                    }
                                    className="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:text-zinc-950 dark:border-zinc-700 dark:bg-[#181822] dark:text-zinc-300 dark:hover:text-white cursor-pointer"
                                  >
                                    {k.state === 'paused' ? (
                                      <Play className="h-3.5 w-3.5 text-emerald-500" />
                                    ) : (
                                      <Pause className="h-3.5 w-3.5 text-amber-500" />
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      onToggleRevokeKey(k.id);
                                      notify(
                                        k.state === 'revoked'
                                          ? `Restored ${k.key}.`
                                          : `Revoked ${k.key}.`
                                      );
                                    }}
                                    aria-label={
                                      k.state === 'revoked'
                                        ? `Restore ${k.key}`
                                        : `Revoke ${k.key}`
                                    }
                                    className="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:text-red-600 dark:border-zinc-700 dark:bg-[#181822] dark:text-zinc-300 dark:hover:text-red-400 cursor-pointer"
                                  >
                                    <Ban className="h-3.5 w-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteKey(k.id);
                                      notify(`Deleted ${k.key}.`);
                                    }}
                                    aria-label={`Delete ${k.key}`}
                                    className="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:border-red-300 hover:text-red-600 dark:border-zinc-700 dark:bg-[#181822] dark:text-zinc-300 dark:hover:border-red-500/40 dark:hover:text-red-400 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* SERVER NODES TAB */}
          {activeTab === 'servers' && (
            <div className="space-y-6">
              <section className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-[#232330] dark:bg-[#121218]">
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                  Add Server Node
                </h2>
                <form
                  onSubmit={handleAddServerSubmit}
                  className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6"
                >
                  <div>
                    <label
                      htmlFor="srv-name"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Server Name
                    </label>
                    <input
                      id="srv-name"
                      type="text"
                      value={srvName}
                      onChange={(e) => setSrvName(e.target.value)}
                      placeholder="Chennai Ultra 02"
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="srv-region"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Region
                    </label>
                    <input
                      id="srv-region"
                      type="text"
                      value={srvRegion}
                      onChange={(e) => setSrvRegion(e.target.value)}
                      placeholder="India · Chennai"
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <label
                      htmlFor="srv-endpoint"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Real VPN URI (vless://, vmess://, trojan://, ss://) or Host:Port
                    </label>
                    <input
                      id="srv-endpoint"
                      type="text"
                      value={srvEndpoint}
                      onChange={(e) => setSrvEndpoint(e.target.value)}
                      placeholder="vless://uuid@your-real-server.com:443?... or host:443"
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 font-mono text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="srv-protocol"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Protocol
                    </label>
                    <select
                      id="srv-protocol"
                      value={srvProtocol}
                      onChange={(e) =>
                        setSrvProtocol(e.target.value as ServerNode['protocol'])
                      }
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    >
                      <option value="VLESS">VLESS</option>
                      <option value="WireGuard">WireGuard</option>
                      <option value="OpenVPN">OpenVPN</option>
                      <option value="SOCKS5">SOCKS5</option>
                    </select>
                  </div>

                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="violet-cta inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add Server</span>
                    </button>
                  </div>
                </form>

                {srvError && (
                  <p role="alert" className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">
                    {srvError}
                  </p>
                )}
              </section>

              <section className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-[#232330] dark:bg-[#121218]">
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                  Managed Server Nodes
                </h2>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 text-xs font-semibold text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                        <th className="py-3 pr-4">Name</th>
                        <th className="py-3 px-4">Region</th>
                        <th className="py-3 px-4">Protocol</th>
                        <th className="py-3 px-4">Endpoint</th>
                        <th className="py-3 px-4 text-right">Latency</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 pl-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                      {servers.map((srv) => (
                        <tr key={srv.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/40">
                          <td className="py-3.5 pr-4 font-semibold text-zinc-950 dark:text-white whitespace-nowrap">
                            {srv.name}
                          </td>
                          <td className="py-3.5 px-4 text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
                            {srv.region}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                            {srv.protocol}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                            {srv.endpoint}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                            {srv.latencyMs} ms
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`text-xs font-semibold ${
                                srv.status === 'online'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {srv.status === 'online' ? 'Online' : 'Maintenance'}
                            </span>
                          </td>
                          <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  onToggleServerStatus(srv.id);
                                  notify(`Toggled status for ${srv.name}.`);
                                }}
                                className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-red-400 dark:border-zinc-700 dark:bg-[#181822] dark:text-zinc-200 cursor-pointer"
                              >
                                {srv.status === 'online' ? 'Set Maintenance' : 'Set Online'}
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete server ${srv.name}`}
                                onClick={() => {
                                  onDeleteServer(srv.id);
                                  notify(`Removed server ${srv.name}.`);
                                }}
                                className="rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:border-red-300 hover:text-red-600 dark:border-zinc-700 dark:bg-[#181822] dark:text-zinc-300 dark:hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* PORTAL SETTINGS TAB */}
          {activeTab === 'settings' && (
            <section className="max-w-2xl rounded-2xl border border-zinc-200 bg-white p-6 dark:border-[#232330] dark:bg-[#121218]">
              <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                Branding, Happ Profile & Security
              </h2>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                Changes saved here update both the live preview and the exported{' '}
                <code className="font-mono">index.php</code> file.
              </p>

              <form onSubmit={handleSaveSettingsSubmit} className="mt-6 space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="set-brand-primary"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Brand Name
                    </label>
                    <input
                      id="set-brand-primary"
                      type="text"
                      value={draftSettings.brandPrimary}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, brandPrimary: e.target.value })
                      }
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="set-brand-accent"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Accent Suffix
                    </label>
                    <input
                      id="set-brand-accent"
                      type="text"
                      value={draftSettings.brandAccent}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, brandAccent: e.target.value })
                      }
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="set-edition"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Edition Subtitle
                    </label>
                    <input
                      id="set-edition"
                      type="text"
                      value={draftSettings.editionLabel}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, editionLabel: e.target.value })
                      }
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="set-footer"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Footer Platform Label
                    </label>
                    <input
                      id="set-footer"
                      type="text"
                      value={draftSettings.footerLabel}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, footerLabel: e.target.value })
                      }
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="set-happ-name"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Happ Profile Name
                    </label>
                    <input
                      id="set-happ-name"
                      type="text"
                      value={draftSettings.happProfileName}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, happProfileName: e.target.value })
                      }
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 font-mono text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="set-happ-scheme"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Happ Import Scheme
                    </label>
                    <input
                      id="set-happ-scheme"
                      type="text"
                      value={draftSettings.happSchemeTemplate}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          happSchemeTemplate: e.target.value,
                        })
                      }
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 font-mono text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-amber-500/35 bg-amber-500/5 p-4 dark:bg-[#1a140d]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="set-custom-happ-link"
                      className="block text-xs font-bold text-zinc-900 dark:text-amber-300"
                    >
                      Real Working VPN Node(s) or Upstream Happ Subscription URL (Required for Happ ON)
                    </label>
                    <button
                      type="button"
                      disabled={vpnTestLoading}
                      onClick={() => handleTestVpnNode(draftSettings.customHappLink ?? '')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-500/25 disabled:opacity-60 dark:text-emerald-300 cursor-pointer"
                    >
                      <span>{vpnTestLoading ? 'Testing Server...' : 'Test VPN Server'}</span>
                    </button>
                  </div>
                  <textarea
                    id="set-custom-happ-link"
                    rows={3}
                    value={draftSettings.customHappLink ?? ''}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        customHappLink: e.target.value,
                      })
                    }
                    placeholder={'Paste 1 or more real working vless://, vmess://, trojan://, ss://, hysteria2:// links (one per line)\nOR paste a working https://... subscription URL'}
                    className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#121218] dark:text-zinc-100"
                  />
                  {vpnTestResult && (
                    <p
                      role="status"
                      className={`mt-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                        vpnTestResult.ok
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-red-500/15 text-red-700 dark:text-red-300'
                      }`}
                    >
                      {vpnTestResult.message}
                    </p>
                  )}
                  <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                    When you save real VLESS/VMess/Trojan/SS node(s) or a working HTTPS subscription here, <code className="font-mono">/api/sub</code> automatically strips demo placeholder servers and delivers ONLY your real live nodes to all customers &amp; Happ VPN so the VPN turns ON cleanly.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="set-admin-user"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Admin Username
                    </label>
                    <input
                      id="set-admin-user"
                      type="text"
                      value={draftSettings.adminUsername}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, adminUsername: e.target.value })
                      }
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="set-admin-pass"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                    >
                      Admin Password
                    </label>
                    <input
                      id="set-admin-pass"
                      type="password"
                      value={draftSettings.adminPassword}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, adminPassword: e.target.value })
                      }
                      autoComplete="new-password"
                      className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 font-mono text-sm text-zinc-900 focus:border-red-500 focus:outline-none dark:border-[#2a2a38] dark:bg-[#181822] dark:text-zinc-100"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-[#2a2a38] dark:bg-[#181822] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftSettings.enforceDeviceLock}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        enforceDeviceLock: e.target.checked,
                      })
                    }
                    className="mt-0.5 h-4 w-4 rounded border-zinc-300 accent-red-600"
                  />
                  <div>
                    <span className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      Enforce First-Sign-In Device Lock
                    </span>
                    <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                      Automatically binds each access key to the first device that signs in until
                      an administrator resets the lock.
                    </span>
                  </div>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetDemoData();
                      notify('Restored default TAMILAN seed data and options.');
                    }}
                    className="rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-[#181822] dark:text-zinc-300 cursor-pointer"
                  >
                    Reset Demo Data
                  </button>

                  <button
                    type="submit"
                    className="violet-cta rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm cursor-pointer"
                  >
                    Save Settings
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* EXPORT PHP TAB */}
          {activeTab === 'export' && (
            <PhpExportTab
              settings={settings}
              keys={keys}
              servers={servers}
              options={options}
              resources={resources}
            />
          )}
        </main>
      </div>
    </div>
  );
}
