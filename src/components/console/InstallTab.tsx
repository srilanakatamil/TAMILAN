import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Link2,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Signal,
  Smartphone,
  X,
} from 'lucide-react';
import type {
  AccessKeyRecord,
  ConsoleOption,
  PortalResource,
  PortalSettings,
  ServerNode,
} from '../../types/portal';
import {
  buildClientImportUrl,
  buildServerConfigUri,
  buildSubscriptionBundle,
  computeInstallProgress,
  computeServerCoverage,
  getFixedApiEndpoint,
  getFixedServerIp,
} from '../../utils/keyLogic';
import { QrCodeBox } from '../QrCodeBox';
import { CircularRing } from './consoleUi';
import { HappTimerCard } from './HappTimerCard';
import { ResourcesPanel } from './ResourcesPanel';
import {
  copyTextSafe,
  downloadTextFileSafe,
  launchVpnDeepLinkUniversal,
} from '../../utils/androidCompat';

interface InstallTabProps {
  settings: PortalSettings;
  userKey: AccessKeyRecord;
  servers: ServerNode[];
  options: ConsoleOption[];
  resources: PortalResource[];
  onUpdateInstallState: (patch: {
    hasHappInstalled?: boolean;
    selectedServerId?: string;
    selectedDeviceOs?: 'Android' | 'iOS';
    selectedClientApp?: 'WireBox' | 'Happ' | 'v2rayNG' | 'NekoBox';
    customHappLink?: string;
    connectedAt?: number | null;
  }) => void;
}

const FLAG_EMOJI: Record<string, string> = {
  LK: '🇱🇰',
  IN: '🇮🇳',
  SG: '🇸🇬',
  AE: '🇦🇪',
  JP: '🇯🇵',
  DE: '🇩🇪',
};

const VPN_APPS: {
  id: 'Happ' | 'v2rayNG' | 'NekoBox';
  name: string;
  desc: string;
  androidUrl: string;
  apkUrl?: string;
  iosUrl: string;
}[] = [
  {
    id: 'Happ',
    name: 'Happ Proxy',
    desc: 'Best for live timer, Auto-Update 1h & Sri Lanka VLESS',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.happproxy',
    apkUrl: 'https://github.com/Happ-proxy/happ-android/releases/latest',
    iosUrl: 'https://apps.apple.com/app/happ-proxy-utility/id6504287215',
  },
  {
    id: 'v2rayNG',
    name: 'v2rayNG / v2RayTun',
    desc: 'Fast VLESS, VMess & Trojan client',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.v2ray.ang',
    iosUrl: 'https://apps.apple.com/app/v2raytun/id6476628951',
  },
  {
    id: 'NekoBox',
    name: 'NekoBox / WireGuard',
    desc: 'Universal multi-protocol VPN runner',
    androidUrl: 'https://github.com/MatsuriDayo/NekoBoxForAndroid/releases',
    iosUrl: 'https://apps.apple.com/app/wireguard/id1441195209',
  },
];

export function InstallTab({
  settings,
  userKey,
  servers,
  options,
  resources,
  onUpdateInstallState,
}: InstallTabProps) {
  const onlineServers = useMemo(() => {
    const active = servers.filter((s) => s.status === 'online');
    return active.length > 0 ? active : servers;
  }, [servers]);

  const selectedServer =
    onlineServers.find((s) => s.id === userKey.selectedServerId) ?? onlineServers[0];
  const deviceOs = userKey.selectedDeviceOs ?? 'Android';
  const clientApp = userKey.selectedClientApp ?? 'Happ';
  const happInstalled = Boolean(userKey.hasHappInstalled);
  const configInstalled = Boolean(userKey.connectedAt);

  const [pingMap, setPingMap] = useState<Record<string, number>>({});
  const [pinging, setPinging] = useState(false);
  const [verifiedMsg, setVerifiedMsg] = useState<string | null>(null);
  const [happLinkDraft, setHappLinkDraft] = useState<string>(
    userKey.customHappLink ?? settings.customHappLink ?? ''
  );
  const [showQr, setShowQr] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);
  const [copiedHappLink, setCopiedHappLink] = useState(false);
  const [didLaunchAttempt, setDidLaunchAttempt] = useState(configInstalled);
  const [showFallback, setShowFallback] = useState(configInstalled);
  const [installPhase, setInstallPhase] = useState<'idle' | 'creating' | 'launching'>('idle');
  const [launchStatus, setLaunchStatus] = useState<string>(
    configInstalled ? `IP ON · Running in ${clientApp}` : ''
  );
  const launchTimerRef = useRef<number | null>(null);
  const phaseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const incoming = userKey.customHappLink ?? settings.customHappLink ?? '';
    setHappLinkDraft((prev) => (prev === incoming ? prev : incoming));
  }, [userKey.customHappLink, settings.customHappLink]);

  const progressCount = computeInstallProgress({
    happInstalled,
    serverSelected: Boolean(selectedServer),
    deviceSelected: true,
    configInstalled,
  });

  const configUri = selectedServer
    ? buildServerConfigUri(selectedServer, userKey, options, settings)
    : '';
  const liveHappSubUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/sub?key=${encodeURIComponent(userKey.key)}`
      : '';
  const activeCustomHappLink =
    happLinkDraft.trim() || userKey.customHappLink?.trim() || settings.customHappLink?.trim() || '';
  const effectiveTargetUri =
    activeCustomHappLink || (clientApp === 'Happ' && liveHappSubUrl ? liveHappSubUrl : configUri);
  const clientImportUrl = effectiveTargetUri
    ? buildClientImportUrl(effectiveTargetUri, clientApp, settings)
    : '';
  const fixedIp = selectedServer ? getFixedServerIp(selectedServer) : '';
  const fixedApiUrl = selectedServer
    ? getFixedApiEndpoint(selectedServer, userKey, settings)
    : '';
  const profileSlug = `${(settings.happProfileName || settings.brandPrimary || 'TAMILAN')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')}-${selectedServer?.name ?? 'India'}`;
  const activeVpnMeta =
    VPN_APPS.find((v) => v.id === clientApp) ?? VPN_APPS[0];
  const storeUrl = deviceOs === 'iOS' ? activeVpnMeta.iosUrl : activeVpnMeta.androidUrl;
  const storeButtonLabel =
    deviceOs === 'iOS' ? `Get ${activeVpnMeta.name} (iOS)` : `Get ${activeVpnMeta.name} (Android)`;

  const expiresDateObj = new Date(
    userKey.expiresAt ?? (userKey.connectedAt ?? Date.now()) + 30 * 24 * 60 * 60 * 1000
  );
  const formattedExpireDate = `${String(expiresDateObj.getDate()).padStart(2, '0')}.${String(
    expiresDateObj.getMonth() + 1
  ).padStart(2, '0')}.${expiresDateObj.getFullYear()}`;

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden' && launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
        launchTimerRef.current = null;
        setInstallPhase('idle');
        setLaunchStatus(`Opened ${clientApp}`);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
      }
      if (phaseTimerRef.current !== null) {
        window.clearTimeout(phaseTimerRef.current);
      }
    };
  }, [clientApp]);

  const getPing = (srv: ServerNode) => pingMap[srv.id] ?? srv.latencyMs;
  const coverage = selectedServer
    ? computeServerCoverage(getPing(selectedServer), selectedServer.loadPercent)
    : null;

  const handlePingAll = () => {
    setPinging(true);
    setVerifiedMsg(null);
    window.setTimeout(() => {
      const next: Record<string, number> = {};
      for (const s of onlineServers) {
        const jitter = Math.floor(Math.random() * 7) - 3;
        next[s.id] = Math.max(8, s.latencyMs + jitter);
      }
      setPingMap(next);
      setPinging(false);
    }, 550);
  };

  const handleVerify = () => {
    if (!selectedServer) return;
    const cov = computeServerCoverage(getPing(selectedServer), selectedServer.loadPercent);
    setVerifiedMsg(
      `${selectedServer.name} verified (${getPing(selectedServer)} ms · ${cov.percent}% ${cov.label} Coverage · IP Ready).`
    );
  };

  const handleCopyUri = async () => {
    await copyTextSafe(effectiveTargetUri);
    setCopiedUri(true);
    window.setTimeout(() => setCopiedUri(false), 1800);
  };

  const handleDownloadBundle = () => {
    const content = buildSubscriptionBundle(userKey, servers, options, settings, resources);
    downloadTextFileSafe(
      `${(settings.happProfileName || 'TAMILAN').toLowerCase()}-profile.txt`,
      content,
      'text/plain;charset=utf-8'
    );
  };

  const handleCopyHappLink = async () => {
    await copyTextSafe(clientImportUrl);
    setCopiedHappLink(true);
    window.setTimeout(() => setCopiedHappLink(false), 1800);
  };

  const triggerClientLaunch = (
    targetUrl: string,
    appLabel: 'WireBox' | 'Happ' | 'v2rayNG' | 'NekoBox',
    directNavigate: boolean
  ) => {
    if (launchTimerRef.current !== null) {
      window.clearTimeout(launchTimerRef.current);
      launchTimerRef.current = null;
    }
    if (phaseTimerRef.current !== null) {
      window.clearTimeout(phaseTimerRef.current);
      phaseTimerRef.current = null;
    }

    const isMobileUa =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    // Reveal active IP card immediately & trigger deep-link synchronously within the click gesture
    // so iOS Safari and Android Chrome never block the happ:// handoff.
    setInstallPhase('launching');
    setDidLaunchAttempt(true);
    setLaunchStatus(`IP ON · Opening ${appLabel}...`);

    if (directNavigate && isMobileUa && targetUrl) {
      launchVpnDeepLinkUniversal({
        deepLink: targetUrl,
        rawSubUrl: effectiveTargetUri,
        clientApp: appLabel,
        fallbackStoreUrl: storeUrl,
      });
    }

    launchTimerRef.current = window.setTimeout(() => {
      launchTimerRef.current = null;
      setInstallPhase('idle');
      setLaunchStatus(`IP ON · Running in ${appLabel}`);
      if (document.visibilityState === 'visible') {
        setShowFallback(true);
      }
    }, 900);
  };

  const handleInstallConfig = () => {
    onUpdateInstallState({
      hasHappInstalled: true,
      selectedClientApp: clientApp,
      customHappLink: happLinkDraft.trim(),
      connectedAt: userKey.connectedAt ?? Date.now(),
    });
    triggerClientLaunch(clientImportUrl, clientApp, true);
  };

  const handleReopenClient = () => {
    onUpdateInstallState({
      hasHappInstalled: true,
      selectedClientApp: clientApp,
      customHappLink: happLinkDraft.trim(),
      connectedAt: userKey.connectedAt ?? Date.now(),
    });
    triggerClientLaunch(clientImportUrl, clientApp, false);
  };

  const StepNode = ({ num, done }: { num: number; done: boolean }) => (
    <div
      className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-xs font-extrabold transition-all ${
        done || num === 1
          ? 'crimson-cta border-red-400/60 text-white shadow-[0_6px_18px_rgba(220,38,38,0.35)]'
          : 'border-zinc-300 bg-white text-zinc-600 dark:border-[#2e262e] dark:bg-[#171318] dark:text-zinc-300'
      }`}
    >
      {done ? <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" /> : num}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header + X/4 Ring */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] uppercase text-red-600 dark:text-amber-400">
            <span className="h-[2px] w-4 rounded bg-red-500 dark:bg-amber-400" />
            INSTALL
          </p>
          <h1 className="mt-1 font-display text-[28px] sm:text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-white leading-none">
            Connect <span className="crimson-text-gradient">VPN</span>
          </h1>
        </div>
        <CircularRing
          percent={(progressCount / 4) * 100}
          label={`${progressCount}/4`}
          active={progressCount > 0}
          size={58}
          strokeWidth={5}
          gradientId="installProgressRing"
        />
      </div>

      {/* Live Happ-Style Subscription Card & Real-Time Running Timer */}
      <HappTimerCard
        settings={settings}
        userKey={userKey}
        selectedServer={selectedServer}
        linkedUrl={effectiveTargetUri}
        clientImportUrl={clientImportUrl}
        clientApp={clientApp}
        onToggleConnect={(nextConnected) => {
          onUpdateInstallState({
            hasHappInstalled: nextConnected ? true : userKey.hasHappInstalled,
            connectedAt: nextConnected ? Date.now() : null,
          });
          setDidLaunchAttempt(nextConnected);
          setLaunchStatus(nextConnected ? `IP ON · Running in ${clientApp}` : '');
        }}
      />

      {/* Vertical 4-Step Timeline */}
      <div className="relative space-y-4">
        {/* Timeline rail */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-10 left-[17px] top-6 w-[2px] bg-gradient-to-b from-red-500 via-amber-500/60 to-zinc-700/40"
        />

        {/* STEP 1: Download VPN App (3 options — works with Sri Lanka & all servers) */}
        <div className="flex items-start gap-3">
          <StepNode num={1} done={happInstalled} />
          <section className="min-w-0 flex-1 rounded-[24px] border border-red-500/40 bg-white p-4 sm:p-5 dark:border-red-500/35 dark:bg-[#120f14]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white leading-tight">
                  Download VPN App
                </h2>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                  Pick any VPN app below. All 3 work with Sri Lanka &amp; global nodes.
                </p>
              </div>
              <span
                className={`inline-flex shrink-0 items-center rounded-lg px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] uppercase ${
                  happInstalled
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                }`}
              >
                {happInstalled ? 'DONE' : 'NEXT'}
              </span>
            </div>

            <div className="mt-4 space-y-2.5">
              {VPN_APPS.map((vpn) => (
                <div
                  key={vpn.id}
                  className="flex flex-col gap-2.5 rounded-2xl border border-zinc-200 bg-zinc-50 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-[#2e262e] dark:bg-[#161218]"
                >
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                      {vpn.name}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {vpn.desc}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <a
                      href={vpn.androidUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        onUpdateInstallState({ hasHappInstalled: true, selectedClientApp: vpn.id })
                      }
                      className="crimson-cta inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold text-white shadow-sm touch-manipulation whitespace-nowrap"
                    >
                      <span aria-hidden="true">▶</span>
                      <span>Play Store</span>
                    </a>
                    {vpn.apkUrl && (
                      <a
                        href={vpn.apkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          onUpdateInstallState({ hasHappInstalled: true, selectedClientApp: vpn.id })
                        }
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-amber-500/45 bg-amber-500/12 px-2.5 py-2 text-[11px] font-bold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300 touch-manipulation whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>APK</span>
                      </a>
                    )}
                    <a
                      href={vpn.iosUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        onUpdateInstallState({ hasHappInstalled: true, selectedClientApp: vpn.id })
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[11px] font-bold text-zinc-900 hover:border-red-400 dark:border-[#2e262e] dark:bg-[#1d1820] dark:text-white touch-manipulation whitespace-nowrap"
                    >
                      <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>iOS</span>
                    </a>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onUpdateInstallState({ hasHappInstalled: true })}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-zinc-800 transition-colors hover:border-red-400 dark:border-[#2a222a] dark:bg-[#151117] dark:text-zinc-100 cursor-pointer touch-manipulation"
            >
              {happInstalled && (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
              )}
              <span>I already have a VPN app</span>
            </button>
          </section>
        </div>

        {/* STEP 2: Choose server */}
        <div className="flex items-start gap-3">
          <StepNode num={2} done={Boolean(selectedServer)} />
          <section className="min-w-0 flex-1 rounded-[24px] border border-zinc-200 bg-white p-4 sm:p-5 dark:border-[#2a2228] dark:bg-[#120f14]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white leading-tight">
                  Choose server
                </h2>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                  Auto-selected {selectedServer?.name} (about{' '}
                  {selectedServer ? getPing(selectedServer) : 13} ms). You can change it below.
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center rounded-lg bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] uppercase text-emerald-700 dark:text-emerald-400">
                DONE
              </span>
            </div>

            {selectedServer && coverage && (
              <div
                data-testid="install-coverage-banner"
                className="mt-3.5 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 dark:bg-[#0d1f17]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                    <Signal className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                    <span className="truncate">
                      {selectedServer.name} · {getPing(selectedServer)} ms
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <div
                      className="flex items-end gap-[2.5px] h-4"
                      aria-label={`Coverage ${coverage.percent}% (${coverage.bars} of 5 bars)`}
                    >
                      {[1, 2, 3, 4, 5].map((barIdx) => (
                        <span
                          key={barIdx}
                          style={{ height: `${barIdx * 3 + 2}px` }}
                          className={`w-[3.5px] rounded-sm ${
                            barIdx <= coverage.bars
                              ? 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.65)]'
                              : 'bg-zinc-300 dark:bg-zinc-700'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="font-mono text-xs font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {coverage.percent}%
                    </span>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-500/20 pt-2 text-[11px]">
                  <span className="font-bold text-emerald-700 dark:text-emerald-200">
                    COVERAGE: {coverage.label} · {coverage.detail}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold tracking-[0.06em] uppercase text-emerald-800 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    {configInstalled ? 'IP RUNNING' : 'IP READY'}
                  </span>
                </div>
              </div>
            )}

            {/* Server Dropdown */}
            <div className="relative mt-3">
              <label htmlFor="install-server-select" className="sr-only">
                Select server node
              </label>
              <div className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-3 dark:border-[#2e262e] dark:bg-[#0d0a0f]">
                <span className="text-2xl leading-none" aria-hidden="true">
                  {selectedServer ? FLAG_EMOJI[selectedServer.flag] ?? '🌐' : '🌐'}
                </span>
                <div className="min-w-0 flex-1">
                  <select
                    id="install-server-select"
                    value={selectedServer?.id ?? ''}
                    onChange={(e) => {
                      onUpdateInstallState({ selectedServerId: e.target.value });
                      setVerifiedMsg(null);
                    }}
                    className="w-full appearance-none bg-transparent font-display text-sm font-bold text-zinc-950 focus:outline-none dark:text-white cursor-pointer"
                  >
                    {onlineServers.map((srv) => (
                      <option
                        key={srv.id}
                        value={srv.id}
                        className="bg-white text-zinc-900 dark:bg-[#151118] dark:text-white"
                      >
                        {srv.name} — {srv.region} (~{getPing(srv)} ms)
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Available · {deviceOs} · {selectedServer?.protocol}
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  ~{selectedServer ? getPing(selectedServer) : 13} ms
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handlePingAll}
                disabled={pinging}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs sm:text-sm font-bold text-zinc-900 transition-colors hover:border-red-400 dark:border-[#2e262e] dark:bg-[#151117] dark:text-white cursor-pointer touch-manipulation"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${pinging ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{pinging ? 'Pinging...' : 'Ping all'}</span>
              </button>
              <button
                type="button"
                onClick={handleVerify}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-red-400/50 bg-red-500/8 px-4 py-2.5 text-xs sm:text-sm font-bold text-red-700 transition-colors hover:bg-red-500/15 dark:border-red-500/45 dark:bg-red-500/12 dark:text-amber-300 cursor-pointer touch-manipulation"
              >
                <span>Verify</span>
              </button>
            </div>

            {verifiedMsg && (
              <p
                role="status"
                className="mt-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
              >
                {verifiedMsg}
              </p>
            )}
          </section>
        </div>

        {/* STEP 3: Your device */}
        <div className="flex items-start gap-3">
          <StepNode num={3} done={true} />
          <section className="min-w-0 flex-1 rounded-[24px] border border-zinc-200 bg-white p-4 sm:p-5 dark:border-[#2a2228] dark:bg-[#120f14]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white leading-tight">
                  Your device
                </h2>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                  Tap the phone and app you play on.
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center rounded-lg bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] uppercase text-emerald-700 dark:text-emerald-400">
                DONE
              </span>
            </div>

            {/* 2x2 Cards */}
            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              {(
                [
                  { id: 'Android', title: 'Android', sub: 'Phone & tablet' },
                  { id: 'iOS', title: 'iOS', sub: 'iPhone & iPad' },
                ] as const
              ).map((os) => {
                const selected = deviceOs === os.id;
                return (
                  <button
                    key={os.id}
                    type="button"
                    onClick={() => onUpdateInstallState({ selectedDeviceOs: os.id })}
                    className={`relative flex flex-col items-start rounded-2xl border p-3.5 text-left transition-all cursor-pointer touch-manipulation ${
                      selected
                        ? 'border-red-500/70 bg-red-50/70 shadow-[0_0_18px_rgba(239,68,68,0.12)] dark:border-amber-500/70 dark:bg-[#231412]'
                        : 'border-zinc-200 bg-zinc-50 hover:border-red-300 dark:border-[#2a2228] dark:bg-[#161218]'
                    }`}
                  >
                    <span
                      className={`absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                        selected ? 'border-red-500 bg-red-500' : 'border-zinc-400 dark:border-zinc-600'
                      }`}
                    >
                      {selected && <span className="h-2 w-2 rounded-full bg-white" />}
                    </span>
                    <Smartphone
                      className={`h-5 w-5 ${
                        selected ? 'text-red-600 dark:text-amber-400' : 'text-zinc-500'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="mt-2 font-display text-sm font-bold text-zinc-950 dark:text-white">
                      {os.title}
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {os.sub}
                    </span>
                  </button>
                );
              })}

              {(['Happ', 'v2rayNG', 'NekoBox', 'WireBox'] as const).map((app) => {
                const selected = clientApp === app;
                return (
                  <button
                    key={app}
                    type="button"
                    onClick={() => {
                      onUpdateInstallState({ selectedClientApp: app });
                      if (didLaunchAttempt) setLaunchStatus(`Opening ${app}...`);
                    }}
                    className={`relative flex items-center justify-between rounded-2xl border px-3.5 py-3.5 text-left transition-all cursor-pointer touch-manipulation ${
                      selected
                        ? 'border-red-500/70 bg-red-50/70 shadow-[0_0_18px_rgba(239,68,68,0.12)] dark:border-amber-500/70 dark:bg-[#231412]'
                        : 'border-zinc-200 bg-zinc-50 hover:border-red-300 dark:border-[#2a2228] dark:bg-[#161218]'
                    }`}
                  >
                    <span className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                      {app}
                    </span>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                        selected ? 'border-red-500 bg-red-500' : 'border-zinc-400 dark:border-zinc-600'
                      }`}
                    >
                      {selected && <span className="h-2 w-2 rounded-full bg-white" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* STEP 4: Install config */}
        <div className="flex items-start gap-3">
          <StepNode num={4} done={configInstalled} />
          <section className="min-w-0 flex-1 rounded-[24px] border border-zinc-200 bg-white p-4 sm:p-5 dark:border-[#2a2228] dark:bg-[#120f14]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white leading-tight">
                  Install config
                </h2>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                  We create your secure profile and open it in {clientApp}.
                </p>
              </div>
              <span
                className={`inline-flex shrink-0 items-center rounded-lg px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] uppercase ${
                  configInstalled
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                    : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                }`}
              >
                {configInstalled ? 'DONE' : 'TO DO'}
              </span>
            </div>

            <div className="mt-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs dark:border-[#262028] dark:bg-[#0d0a0f]">
                <span className="font-bold tracking-[0.08em] uppercase text-zinc-500 dark:text-zinc-400">
                  SERVER &amp; DEVICE
                </span>
                <span className="font-bold text-zinc-950 dark:text-white truncate">
                  {selectedServer?.name} · {deviceOs}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs dark:border-[#262028] dark:bg-[#0d0a0f]">
                <span className="font-bold tracking-[0.08em] uppercase text-zinc-500 dark:text-zinc-400">
                  FIXED IP · API
                </span>
                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 truncate">
                  {fixedIp}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs dark:border-[#262028] dark:bg-[#0d0a0f]">
                <span className="font-bold tracking-[0.08em] uppercase text-zinc-500 dark:text-zinc-400">
                  PLAN
                </span>
                <span className="font-bold text-zinc-950 dark:text-white truncate">
                  {settings.brandPrimary} {settings.brandAccent}
                </span>
              </div>

              {/* Direct Happ Link Input — instantly opens Happ & turns IP ON */}
              <div className="rounded-2xl border border-red-500/30 bg-red-50/40 p-3 dark:border-red-500/30 dark:bg-[#171015]">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="install-happ-link"
                    className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.08em] uppercase text-red-700 dark:text-amber-300"
                  >
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Direct Happ Link (Auto-Start IP)</span>
                  </label>
                  {happLinkDraft.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setHappLinkDraft('');
                        onUpdateInstallState({ customHappLink: '' });
                      }}
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold text-zinc-500 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 cursor-pointer"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                      Clear
                    </button>
                  )}
                </div>
                <input
                  id="install-happ-link"
                  data-testid="install-happ-link-input"
                  type="text"
                  value={happLinkDraft}
                  onChange={(e) => {
                    const val = e.target.value;
                    setHappLinkDraft(val);
                    onUpdateInstallState({ customHappLink: val.trim() });
                  }}
                  placeholder="Paste happ://add/... or https://sub... or vless://..."
                  className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-red-500 focus:outline-none dark:border-[#322630] dark:bg-[#0e0a0f] dark:text-zinc-100"
                />
                <p className="mt-1.5 text-[10.5px] leading-snug text-zinc-600 dark:text-zinc-400">
                  Leave empty to use your built-in live auto-update Happ stream (<code className="font-mono text-[10px]">Autoupdate · 1 h.</code>), or paste a custom Happ/VLESS URL above.
                </p>
                {liveHappSubUrl && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-2 text-[10.5px]">
                    <span className="truncate font-mono text-emerald-800 dark:text-emerald-300">
                      {liveHappSubUrl}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyUri}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-emerald-500 cursor-pointer"
                    >
                      {copiedUri ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedUri ? 'Copied' : 'Copy Link'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleInstallConfig}
              disabled={installPhase !== 'idle'}
              className="crimson-cta mt-4 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-extrabold tracking-[0.04em] uppercase text-white shadow-lg shadow-red-600/30 transition-transform active:scale-[0.99] disabled:opacity-85 cursor-pointer touch-manipulation"
            >
              <span>
                {installPhase === 'creating'
                  ? 'CREATING SECURE LINK...'
                  : installPhase === 'launching'
                  ? `LAUNCHING ${clientApp.toUpperCase()}...`
                  : `Install & Open ${clientApp}`}
              </span>
            </button>

            <p className="mt-2.5 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
              Opens {clientApp} directly, turns IP ON, and runs with full coverage
            </p>

            {/* Post-click green status card & amber fallback card (matches reference screenshots) */}
            {didLaunchAttempt && selectedServer && (
              <div className="mt-4 space-y-3">
                {/* Green Profile Summary Card */}
                <dl className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs space-y-2.5 dark:bg-[#0f1f18]">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="font-bold tracking-[0.1em] uppercase text-zinc-500 dark:text-zinc-400">
                      NODE
                    </dt>
                    <dd className="font-bold text-emerald-700 dark:text-emerald-400 truncate">
                      {selectedServer.name}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="font-bold tracking-[0.1em] uppercase text-zinc-500 dark:text-zinc-400">
                      TIER
                    </dt>
                    <dd className="font-bold text-emerald-700 dark:text-emerald-400 truncate">
                      {settings.brandPrimary} {settings.brandAccent}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="font-bold tracking-[0.1em] uppercase text-zinc-500 dark:text-zinc-400">
                      PLATFORM
                    </dt>
                    <dd className="font-bold text-emerald-700 dark:text-emerald-400 truncate">
                      {deviceOs} ({clientApp})
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="font-bold tracking-[0.1em] uppercase text-zinc-500 dark:text-zinc-400">
                      PROFILE
                    </dt>
                    <dd className="font-mono font-bold text-emerald-700 dark:text-emerald-400 truncate">
                      {profileSlug}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="shrink-0 whitespace-nowrap font-bold tracking-[0.08em] uppercase text-zinc-500 dark:text-zinc-400">
                      FIXED IP
                    </dt>
                    <dd className="inline-flex min-w-0 items-center gap-1.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                      <span className="truncate">{fixedIp}</span>
                      <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[8.5px] font-extrabold tracking-[0.06em] uppercase text-emerald-700 dark:text-emerald-300">
                        LOCKED
                      </span>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="shrink-0 whitespace-nowrap font-bold tracking-[0.08em] uppercase text-zinc-500 dark:text-zinc-400">
                      API STATUS
                    </dt>
                    <dd className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400 truncate">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                      <span>RUNNING</span>
                    </dd>
                  </div>
                  {coverage && (
                    <div className="flex items-center justify-between gap-2">
                      <dt className="shrink-0 whitespace-nowrap font-bold tracking-[0.08em] uppercase text-zinc-500 dark:text-zinc-400">
                        COVERAGE
                      </dt>
                      <dd className="inline-flex items-center gap-2 font-mono text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                        <span className="inline-flex items-end gap-[2px] h-3.5" aria-hidden="true">
                          {[1, 2, 3, 4, 5].map((b) => (
                            <span
                              key={b}
                              style={{ height: `${b * 2.5 + 2}px` }}
                              className={`w-[3px] rounded-xs ${
                                b <= coverage.bars
                                  ? 'bg-emerald-500'
                                  : 'bg-zinc-300 dark:bg-zinc-700'
                              }`}
                            />
                          ))}
                        </span>
                        <span>
                          {coverage.percent}% · {coverage.label}
                        </span>
                      </dd>
                    </div>
                  )}
                  {activeCustomHappLink && (
                    <div className="flex items-center justify-between gap-2">
                      <dt className="shrink-0 whitespace-nowrap font-bold tracking-[0.08em] uppercase text-zinc-500 dark:text-zinc-400">
                        HAPP LINK
                      </dt>
                      <dd
                        className="max-w-[70%] font-mono text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300 truncate"
                        title={activeCustomHappLink}
                      >
                        {activeCustomHappLink}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <dt className="shrink-0 whitespace-nowrap font-bold tracking-[0.08em] uppercase text-zinc-500 dark:text-zinc-400">
                      API
                    </dt>
                    <dd className="max-w-[78%] font-mono text-[10.5px] font-semibold text-emerald-700/95 dark:text-emerald-300 truncate" title={fixedApiUrl}>
                      {fixedApiUrl.replace(/^https?:\/\//, '')}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="shrink-0 whitespace-nowrap font-bold tracking-[0.08em] uppercase text-zinc-500 dark:text-zinc-400">
                      EXPIRES
                    </dt>
                    <dd className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400 truncate">
                      {formattedExpireDate} · 0B/∞
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="shrink-0 whitespace-nowrap font-bold tracking-[0.08em] uppercase text-zinc-500 dark:text-zinc-400">
                      STATUS
                    </dt>
                    <dd className="font-bold text-emerald-700 dark:text-emerald-400 truncate">
                      {launchStatus || `IP ON · Running in ${clientApp}`}
                    </dd>
                  </div>
                  <div className="pt-1.5 border-t border-emerald-500/20">
                    <a
                      href={clientImportUrl}
                      onClick={handleReopenClient}
                      data-testid="direct-open-happ-link"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-extrabold tracking-[0.04em] uppercase text-white shadow-sm hover:bg-emerald-500 transition-colors touch-manipulation"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open {clientApp} &amp; Start IP</span>
                    </a>
                  </div>
                </dl>

                {/* Amber Fallback Recovery Card */}
                {showFallback && (
                  <div className="rounded-2xl border border-amber-500/45 bg-amber-500/8 p-4 dark:bg-[#1d170c]">
                    <p className="inline-flex items-center gap-2 font-display text-sm font-bold text-amber-700 dark:text-amber-400">
                      <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{clientApp} did not open</span>
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                      Your profile is ready. Open it in {clientApp}, or install {clientApp} first if
                      you don&apos;t have it yet.
                    </p>

                    <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <a
                        href={storeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="crimson-cta inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-xs font-extrabold text-white shadow-sm touch-manipulation"
                      >
                        {storeButtonLabel}
                      </a>
                      <a
                        href={clientImportUrl}
                        onClick={handleReopenClient}
                        className="inline-flex items-center justify-center rounded-xl border border-amber-500/55 bg-amber-500/10 px-4 py-2.5 text-xs font-extrabold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300 touch-manipulation"
                      >
                        Reopen {clientApp}
                      </a>
                    </div>

                    <p className="mt-3 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
                      Link stays valid — no need to reconnect
                    </p>
                    <p className="mt-1.5 text-center text-[10.5px] leading-snug text-amber-800/80 dark:text-amber-300/80">
                      For live VPN &amp; expiry timer inside {clientApp}, host <strong className="font-mono">index.php</strong> on HTTPS and point your server node to a real VLESS endpoint.
                    </p>
                  </div>
                )}

                {/* Expandable QR Code & URI Tools */}
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => setShowQr((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-red-600 dark:text-zinc-400 dark:hover:text-amber-300 cursor-pointer"
                  >
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{showQr ? 'Hide QR code & manual URI' : 'Show QR code & manual URI'}</span>
                  </button>
                </div>

                {showQr && effectiveTargetUri && (
                  <div className="flex flex-col items-center gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5 sm:flex-row sm:items-start dark:border-zinc-800 dark:bg-[#0d0a0f]">
                    <QrCodeBox
                      value={effectiveTargetUri}
                      label={`${selectedServer.name} config QR code`}
                      size={140}
                    />
                    <div className="min-w-0 flex-1 space-y-2 w-full">
                      <p className="break-all rounded-xl border border-zinc-200 bg-white p-2.5 font-mono text-[10.5px] text-zinc-700 dark:border-zinc-800 dark:bg-[#141016] dark:text-zinc-300">
                        {effectiveTargetUri}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleCopyUri}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 hover:border-red-400 dark:border-zinc-700 dark:bg-[#19151c] dark:text-zinc-100 cursor-pointer"
                        >
                          {copiedUri ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedUri ? 'Copied' : 'Copy URI'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyHappLink}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/45 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300 cursor-pointer"
                        >
                          {copiedHappLink ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedHappLink ? 'Copied Link' : `Copy ${clientApp} Link`}</span>
                        </button>
                        <a
                          href={clientImportUrl}
                          onClick={handleReopenClient}
                          className="crimson-cta inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>Open in {clientApp}</span>
                        </a>
                        <button
                          type="button"
                          onClick={handleDownloadBundle}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 hover:border-red-400 dark:border-zinc-700 dark:bg-[#19151c] dark:text-zinc-100 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download Bundle</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      <ResourcesPanel
        resources={resources}
        settings={settings}
        userKey={userKey}
        target="install"
      />
    </div>
  );
}
