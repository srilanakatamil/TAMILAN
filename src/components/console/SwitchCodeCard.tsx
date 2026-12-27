import { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  Link2,
} from 'lucide-react';
import type { AccessKeyRecord, ConsoleOption, PortalSettings } from '../../types/portal';
import { buildClientImportUrl } from '../../utils/keyLogic';
import {
  detectCSharpFramework,
  isCSharpCode,
  isJavaCode,
  isVpnConfigUri,
  parseResourceJson,
  safeHttpUrl,
} from '../../utils/resourceLogic';
import { copyTextSafe, downloadTextFileSafe } from '../../utils/androidCompat';

interface SwitchCodeCardProps {
  option: ConsoleOption;
  settings: PortalSettings;
  userKey: AccessKeyRecord;
  compact?: boolean;
}

export function SwitchCodeCard({
  option,
  settings,
  userKey,
  compact = false,
}: SwitchCodeCardProps) {
  const [copied, setCopied] = useState(false);
  const raw = option.scriptCode?.trim() || '';
  if (!raw) return null;

  const clientApp = userKey.selectedClientApp ?? 'Happ';
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const isVpn = isVpnConfigUri(raw);
  const firstVpnLine = isVpn
    ? lines.find((l) => /^(vless|vmess|trojan|ss|wg|ovpn|https?):\/\//i.test(l)) ?? lines[0]
    : '';
  const singleHttpUrl = !isVpn && lines.length === 1 ? safeHttpUrl(lines[0]) : null;
  const jsonCheck =
    !isVpn && !singleHttpUrl && (raw.startsWith('{') || raw.startsWith('['))
      ? parseResourceJson(raw)
      : null;
  const csFramework =
    !isVpn && !singleHttpUrl && !jsonCheck?.ok
      ? detectCSharpFramework(raw, option.scriptFileName)
      : null;
  const isCSharp =
    !isVpn && !singleHttpUrl && !jsonCheck?.ok && isCSharpCode(raw, option.scriptFileName);
  const isJava =
    !isVpn && !singleHttpUrl && !jsonCheck?.ok && !isCSharp && isJavaCode(raw, option.scriptFileName);

  const handleCopy = async () => {
    await copyTextSafe(raw);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleDownload = () => {
    const slug =
      option.key
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'switch-code';
    const ext = isCSharp ? 'cs' : isJava ? 'java' : jsonCheck?.ok ? 'json' : isVpn ? 'txt' : 'cfg';
    const safeCustom = option.scriptFileName
      ?.trim()
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    downloadTextFileSafe(safeCustom || `${slug}.${ext}`, raw, 'text/plain;charset=utf-8');
  };

  return (
    <div
      data-testid={`switch-code-panel-${option.key}`}
      className={`${
        compact ? 'mt-3 p-2.5' : 'mt-4 p-3.5'
      } rounded-2xl border border-amber-500/35 bg-amber-500/6 dark:border-amber-500/30 dark:bg-[#17120e]`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-[10px] font-extrabold tracking-[0.09em] uppercase text-amber-700 dark:text-amber-300">
          {jsonCheck?.ok ? (
            <FileJson className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : isVpn ? (
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : singleHttpUrl ? (
            <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Code2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">
            {option.scriptFileName?.trim()
              ? option.scriptFileName.trim()
              : csFramework === 'unity_csharp'
              ? 'Unity · C# Source'
              : csFramework === 'maui_csharp'
              ? '.NET MAUI · C# Source'
              : isCSharp
              ? 'Active C# Source'
              : isJava
              ? 'Active Java Source'
              : jsonCheck?.ok
              ? 'Active JSON Preset'
              : isVpn
              ? 'Active VPN Config'
              : singleHttpUrl
              ? 'Active Link'
              : 'Active Switch Code'}
          </span>
        </span>
        <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-extrabold tracking-[0.08em] uppercase text-emerald-700 dark:text-emerald-300">
          {csFramework === 'unity_csharp'
            ? 'UNITY · C#'
            : csFramework === 'maui_csharp'
            ? '.NET MAUI · C#'
            : 'SYNCED'}
        </span>
      </div>

      {jsonCheck?.ok ? (
        <dl className="mt-2 divide-y divide-amber-500/15 rounded-xl border border-amber-500/20 bg-white/80 dark:bg-[#0e0b0d]">
          {jsonCheck.entries.map(([k, v]) => (
            <div
              key={k}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px]"
            >
              <dt className="font-mono font-semibold text-zinc-500 dark:text-zinc-400 truncate">
                {k}
              </dt>
              <dd className="font-mono font-bold text-zinc-900 dark:text-amber-200 truncate">
                {v}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <pre className="mt-2 max-h-24 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-amber-500/20 bg-white/80 px-2.5 py-1.5 font-mono text-[10.5px] leading-snug text-zinc-800 dark:bg-[#0e0b0d] dark:text-amber-100/95">
          {raw}
        </pre>
      )}

      <div className="mt-2 flex flex-wrap gap-1.5">
        {isVpn && firstVpnLine && (
          <a
            href={buildClientImportUrl(firstVpnLine, clientApp, settings)}
            className="crimson-cta inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10.5px] font-bold text-white shadow-sm"
          >
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
            <span>Open in {clientApp}</span>
          </a>
        )}
        {singleHttpUrl && (
          <a
            href={singleHttpUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="crimson-cta inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10.5px] font-bold text-white shadow-sm"
          >
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
            <span>Open Link</span>
          </a>
        )}
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[10.5px] font-semibold text-zinc-800 hover:border-amber-400 dark:border-zinc-700 dark:bg-[#191418] dark:text-zinc-200 cursor-pointer"
        >
          {copied ? (
            <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
          ) : (
            <Copy className="h-3 w-3" aria-hidden="true" />
          )}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[10.5px] font-semibold text-zinc-800 hover:border-amber-400 dark:border-zinc-700 dark:bg-[#191418] dark:text-zinc-200 cursor-pointer"
        >
          <Download className="h-3 w-3" aria-hidden="true" />
          <span>File</span>
        </button>
      </div>
    </div>
  );
}
