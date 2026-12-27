import { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  ImageIcon,
  Link2,
  Package,
} from 'lucide-react';
import type {
  AccessKeyRecord,
  PortalResource,
  PortalSettings,
  ResourceTarget,
} from '../../types/portal';
import { buildClientImportUrl } from '../../utils/keyLogic';
import {
  filterResourcesForTarget,
  getResourceDownloadFilename,
  getResourceTypeLabel,
  isVpnConfigUri,
  parseResourceJson,
  safeHttpUrl,
  safeImageUrl,
} from '../../utils/resourceLogic';
import { copyTextSafe, downloadTextFileSafe } from '../../utils/androidCompat';

interface ResourcesPanelProps {
  resources: PortalResource[];
  settings: PortalSettings;
  userKey: AccessKeyRecord;
  target: Exclude<ResourceTarget, 'all'>;
  optionId?: string;
  compact?: boolean;
}

export function ResourcesPanel({
  resources,
  settings,
  userKey,
  target,
  optionId,
  compact = false,
}: ResourcesPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const visible = optionId
    ? resources.filter((r) => r.enabled && r.targetOptionId === optionId)
    : filterResourcesForTarget(resources, target).filter((r) => !r.targetOptionId);
  if (visible.length === 0) return null;

  const clientApp = userKey.selectedClientApp ?? 'Happ';

  const handleCopy = async (id: string, text: string) => {
    await copyTextSafe(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
  };

  const handleDownload = (res: PortalResource) => {
    const filename = getResourceDownloadFilename(res);
    const mime =
      res.type === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8';
    downloadTextFileSafe(filename, res.code, mime);
  };

  return (
    <section
      aria-label={optionId ? 'Switch resources' : 'Admin resources'}
      className={compact ? 'mt-3 space-y-2.5' : 'space-y-3 pt-1'}
      data-testid={optionId ? `switch-resources-${optionId}` : `resources-panel-${target}`}
    >
      {!compact && (
        <div className="flex items-center justify-between gap-2">
          <p className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.14em] uppercase text-red-600 dark:text-amber-400">
            <Package className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Resources</span>
          </p>
          <span className="text-[10.5px] font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
            {visible.length} active
          </span>
        </div>
      )}

      {visible.map((res) => {
        const raw = res.code.trim();
        const isCopied = copiedId === res.id;
        const firstUriLine =
          res.type === 'config_uri'
            ? raw
                .split(/\r?\n/)
                .map((l) => l.trim())
                .find((l) => isVpnConfigUri(l)) ?? ''
            : '';
        const safeLink = res.type === 'link' ? safeHttpUrl(raw) : null;
        const safeImg = res.type === 'image' ? safeImageUrl(raw) : null;
        const jsonParsed = res.type === 'json' ? parseResourceJson(raw) : null;

        return (
          <article
            key={res.id}
            data-testid={`resource-card-${res.id}`}
            className="rounded-[22px] border border-red-500/35 bg-white p-4 dark:border-[#3a282c] dark:bg-[#120f14]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white leading-tight">
                    {res.name}
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold tracking-[0.06em] uppercase ${
                      res.type === 'unity_csharp'
                        ? 'border-sky-500/45 bg-sky-500/12 text-sky-700 dark:text-sky-300'
                        : res.type === 'maui_csharp'
                        ? 'border-violet-500/45 bg-violet-500/12 text-violet-700 dark:text-violet-300'
                        : 'border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {res.type === 'json' && <FileJson className="h-3 w-3" aria-hidden="true" />}
                    {res.type === 'link' && <Link2 className="h-3 w-3" aria-hidden="true" />}
                    {res.type === 'image' && <ImageIcon className="h-3 w-3" aria-hidden="true" />}
                    {(res.type === 'code' ||
                      res.type === 'config_uri' ||
                      res.type === 'java' ||
                      res.type === 'unity_csharp' ||
                      res.type === 'maui_csharp') && (
                      <Code2 className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{getResourceTypeLabel(res.type)}</span>
                  </span>
                </div>
                {res.description && (
                  <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                    {res.description}
                  </p>
                )}
              </div>
              <span className="shrink-0 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[9.5px] font-extrabold tracking-[0.08em] uppercase text-emerald-700 dark:text-emerald-300">
                LIVE
              </span>
            </div>

            {res.type === 'json' && jsonParsed && (
              jsonParsed.ok ? (
                <div className="mt-3 overflow-hidden rounded-xl border border-zinc-200 dark:border-[#2a2228]">
                  <table className="w-full border-collapse text-left text-xs">
                    <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
                      {jsonParsed.entries.map(([k, v]) => (
                        <tr key={k} className="bg-zinc-50/70 dark:bg-[#0d0a0f]">
                          <th className="w-2/5 px-3 py-2 font-mono font-semibold text-zinc-600 dark:text-zinc-400">
                            {k}
                          </th>
                          <td className="px-3 py-2 font-mono font-bold text-zinc-950 dark:text-amber-300 break-all">
                            {v}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-3 rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300">
                  {jsonParsed.error}
                </p>
              )
            )}

            {res.type === 'image' && (
              safeImg && !failedImages[res.id] ? (
                <div className="mt-3 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 dark:border-[#2a2228] dark:bg-[#0b090d]">
                  <img
                    src={safeImg}
                    alt={res.name}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [res.id]: true }))
                    }
                    className="max-h-64 w-full object-contain"
                  />
                </div>
              ) : (
                <p className="mt-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-700 dark:text-amber-300">
                  Image URL could not be loaded. Use a valid HTTPS image URL or base64 image.
                </p>
              )
            )}

            {(res.type === 'config_uri' ||
              res.type === 'code' ||
              res.type === 'java' ||
              res.type === 'unity_csharp' ||
              res.type === 'maui_csharp') && (
              <pre
                className={`mt-3 max-h-44 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] leading-relaxed dark:border-[#2a2228] dark:bg-[#0b090d] ${
                  res.type === 'unity_csharp'
                    ? 'text-sky-900 dark:text-sky-200'
                    : res.type === 'maui_csharp'
                    ? 'text-violet-900 dark:text-violet-200'
                    : res.type === 'java'
                    ? 'text-emerald-800 dark:text-emerald-200'
                    : 'text-zinc-800 dark:text-amber-200/95'
                }`}
              >
                {raw}
              </pre>
            )}

            {res.type === 'link' && !safeLink && (
              <p className="mt-3 rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300">
                Invalid URL — only http:// and https:// links are allowed.
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              {res.type === 'config_uri' && firstUriLine && (
                <a
                  href={buildClientImportUrl(firstUriLine, clientApp, settings)}
                  className="crimson-cta inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white shadow-sm"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open in {clientApp}</span>
                </a>
              )}

              {res.type === 'link' && safeLink && (
                <a
                  href={safeLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="crimson-cta inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white shadow-sm"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open Resource</span>
                </a>
              )}

              {res.type === 'image' && safeImg && (
                <a
                  href={safeImg}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="crimson-cta inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white shadow-sm"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open Image</span>
                </a>
              )}

              {(res.type === 'config_uri' ||
                res.type === 'json' ||
                res.type === 'code' ||
                res.type === 'java' ||
                res.type === 'unity_csharp' ||
                res.type === 'maui_csharp') && (
                <>
                  <button
                    type="button"
                    onClick={() => handleCopy(res.id, raw)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-800 hover:border-red-400 dark:border-zinc-700 dark:bg-[#19151c] dark:text-zinc-100 cursor-pointer"
                  >
                    {isCopied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {isCopied
                        ? 'Copied'
                        : res.type === 'config_uri'
                        ? 'Copy URI'
                        : res.type === 'unity_csharp' || res.type === 'maui_csharp'
                        ? 'Copy C#'
                        : res.type === 'java'
                        ? 'Copy Java'
                        : res.type === 'json'
                        ? 'Copy JSON'
                        : 'Copy Code'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(res)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-800 hover:border-red-400 dark:border-zinc-700 dark:bg-[#19151c] dark:text-zinc-100 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download {getResourceDownloadFilename(res)}</span>
                  </button>
                </>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}
