import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Globe,
  Shield,
  Users,
} from 'lucide-react';
import type {
  AccessKeyRecord,
  ConsoleOption,
  PortalResource,
  PortalSettings,
  ServerNode,
} from '../types/portal';
import {
  generateAdminPhp,
  generateCustomerPhp,
} from '../utils/phpGenerator';
import { copyTextSafe, downloadTextFileSafe } from '../utils/androidCompat';

const DOCKERFILE_CONTENT = `FROM php:8.2-cli
WORKDIR /app
COPY customer/index.php /app/index.php
COPY admin/index.php /app/admin/index.php
ENV PORT=8080
EXPOSE 8080
CMD ["sh", "-c", "php -S 0.0.0.0:\${PORT:-8080} -t /app"]
`;

const HTACCESS_CONTENT = `Options -Indexes
<Files "tamilan_store.php">
  Require all denied
</Files>
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteCond %{HTTPS} !=on
  RewriteCond %{HTTP:X-Forwarded-Proto} !https [NC]
  RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
</IfModule>
`;

interface PhpExportTabProps {
  settings: PortalSettings;
  keys: AccessKeyRecord[];
  servers: ServerNode[];
  options: ConsoleOption[];
  resources: PortalResource[];
}

export function PhpExportTab({
  settings,
  keys,
  servers,
  options,
  resources,
}: PhpExportTabProps) {
  const [previewTarget, setPreviewTarget] = useState<'customer' | 'admin'>('customer');
  const [copiedWhich, setCopiedWhich] = useState<'customer' | 'admin' | null>(null);
  const [downloadedWhich, setDownloadedWhich] = useState<'customer' | 'admin' | null>(null);
  const [downloadedExtra, setDownloadedExtra] = useState<string | null>(null);

  const customerPhp = useMemo(
    () => generateCustomerPhp(settings, keys, servers, options, resources),
    [settings, keys, servers, options, resources]
  );

  const adminPhp = useMemo(
    () => generateAdminPhp(settings, keys, servers, options, resources),
    [settings, keys, servers, options, resources]
  );

  const customerStats = useMemo(
    () => ({
      lines: customerPhp.split('\n').length,
      kb: (new Blob([customerPhp]).size / 1024).toFixed(1),
    }),
    [customerPhp]
  );

  const adminStats = useMemo(
    () => ({
      lines: adminPhp.split('\n').length,
      kb: (new Blob([adminPhp]).size / 1024).toFixed(1),
    }),
    [adminPhp]
  );

  const activeSource = previewTarget === 'customer' ? customerPhp : adminPhp;

  const handleCopy = async (which: 'customer' | 'admin') => {
    await copyTextSafe(which === 'customer' ? customerPhp : adminPhp);
    setCopiedWhich(which);
    window.setTimeout(() => setCopiedWhich((curr) => (curr === which ? null : curr)), 2000);
  };

  const handleDownload = (which: 'customer' | 'admin') => {
    const filename = which === 'customer' ? 'customer-index.php' : 'admin-index.php';
    const content = which === 'customer' ? customerPhp : adminPhp;
    downloadTextFileSafe(filename, content, 'application/x-httpd-php;charset=utf-8');
    setDownloadedWhich(which);
    window.setTimeout(() => setDownloadedWhich((curr) => (curr === which ? null : curr)), 2500);
  };

  const handleDownloadExtra = (filename: string, content: string) => {
    downloadTextFileSafe(filename, content, 'text/plain;charset=utf-8');
    setDownloadedExtra(filename);
    window.setTimeout(() => setDownloadedExtra((curr) => (curr === filename ? null : curr)), 2200);
  };

  return (
    <div className="space-y-6">
      {/* Two Completely Separate Websites Export */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-[#232330] dark:bg-[#121218]">
        <div className="flex items-center gap-2.5">
          <FileCode2 className="h-5 w-5 text-amber-500" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold text-zinc-950 dark:text-white">
            Two Separate Websites Export (Customer &amp; Admin)
          </h2>
        </div>
        <p className="mt-1.5 max-w-3xl text-sm text-zinc-600 dark:text-zinc-400">
          Customer and Admin are generated as{' '}
          <span className="font-semibold text-zinc-900 dark:text-zinc-200">
            two completely separate PHP websites
          </span>
          . The Customer website contains zero Admin login or Admin links; the Admin website runs
          strictly on its own separate URL/folder.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Website 1: Customer-Only Website */}
          <article className="flex flex-col justify-between rounded-2xl border border-emerald-500/35 bg-emerald-500/[0.04] p-5 dark:border-emerald-500/30 dark:bg-[#111917]">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-extrabold tracking-[0.08em] uppercase text-emerald-700 dark:text-emerald-300">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  Website 1 · Customer Only
                </span>
                <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {customerStats.lines} lines · {customerStats.kb} KB
                </span>
              </div>
              <h3 className="mt-3 font-display text-lg font-bold text-zinc-950 dark:text-white">
                Customer Portal Website
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                Upload as <code className="font-mono font-semibold">customer/index.php</code> (or
                root <code className="font-mono font-semibold">public_html/index.php</code>).
                Contains ONLY Customer Sign-In, 5-tab console ({options.length} functions), Skin,
                Install/Happ, Guide, and User profile —{' '}
                <strong className="text-zinc-900 dark:text-zinc-200">zero Admin code</strong>.
              </p>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleDownload('customer')}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
              >
                {downloadedWhich === 'customer' ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Downloaded customer-index.php</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Download Customer Website</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleCopy('customer')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-[#161a1d] dark:text-zinc-100 cursor-pointer"
              >
                {copiedWhich === 'customer' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedWhich === 'customer' ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>
          </article>

          {/* Website 2: Admin-Only Website */}
          <article className="flex flex-col justify-between rounded-2xl border border-red-500/35 bg-red-500/[0.04] p-5 dark:border-red-500/30 dark:bg-[#191114]">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 px-2.5 py-1 text-[10px] font-extrabold tracking-[0.08em] uppercase text-red-700 dark:text-red-300">
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                  Website 2 · Admin Only
                </span>
                <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {adminStats.lines} lines · {adminStats.kb} KB
                </span>
              </div>
              <h3 className="mt-3 font-display text-lg font-bold text-zinc-950 dark:text-white">
                Admin Control Website
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                Upload as <code className="font-mono font-semibold">admin/index.php</code> (or on a
                separate private subdomain). Contains ONLY private Admin Login, Keys, Servers,
                Functions, {resources.length} Resources, and Live Updates —{' '}
                <strong className="text-zinc-900 dark:text-zinc-200">zero Customer console</strong>.
              </p>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleDownload('admin')}
                className="crimson-cta inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-sm cursor-pointer"
              >
                {downloadedWhich === 'admin' ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Downloaded admin-index.php</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Download Admin Website</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleCopy('admin')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-[#1d1417] dark:text-zinc-100 cursor-pointer"
              >
                {copiedWhich === 'admin' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedWhich === 'admin' ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>
          </article>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-zinc-200/80 pt-5 text-xs text-zinc-600 dark:border-zinc-800/80 dark:text-zinc-400 md:grid-cols-3">
          <div>
            <p className="font-semibold text-zinc-900 dark:text-zinc-100">
              01. Live App URLs (Already Separated)
            </p>
            <p className="mt-1 leading-relaxed">
              Customer Website: <code className="font-mono text-emerald-600 dark:text-emerald-400">/</code>
              <br />
              Admin Website: <code className="font-mono text-red-600 dark:text-amber-400">/admin</code>
            </p>
          </div>
          <div>
            <p className="font-semibold text-zinc-900 dark:text-zinc-100">
              02. Shared Live Sync on PHP Hosting
            </p>
            <p className="mt-1 leading-relaxed">
              Place <code className="font-mono">customer/index.php</code> and{' '}
              <code className="font-mono">admin/index.php</code> under the same parent folder — both
              automatically share <code className="font-mono">../tamilan_store.php</code>.
            </p>
          </div>
          <div>
            <p className="font-semibold text-zinc-900 dark:text-zinc-100">
              03. Zero Cross-Mixing
            </p>
            <p className="mt-1 leading-relaxed">
              Customers cannot see or open any Admin link, button, or login screen from the Customer
              Website or Android WebView APK.
            </p>
          </div>
        </div>
      </section>

      {/* Free Hosting & Publish Kit */}
      <section className="rounded-2xl border border-emerald-500/35 bg-white p-6 dark:border-emerald-500/30 dark:bg-[#121218]">
        <div className="flex items-center gap-2.5">
          <Globe className="h-5 w-5 text-emerald-500" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
            Hosting Helper Files (.htaccess &amp; Dockerfile)
          </h2>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => handleDownloadExtra('.htaccess', HTACCESS_CONTENT)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2 text-xs font-semibold text-zinc-800 hover:border-emerald-400 dark:border-zinc-700 dark:bg-[#171722] dark:text-zinc-200 cursor-pointer"
          >
            {downloadedExtra === '.htaccess' ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {downloadedExtra === '.htaccess' ? 'Downloaded .htaccess' : 'Download .htaccess'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleDownloadExtra('Dockerfile', DOCKERFILE_CONTENT)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2 text-xs font-semibold text-zinc-800 hover:border-amber-400 dark:border-zinc-700 dark:bg-[#171722] dark:text-zinc-200 cursor-pointer"
          >
            {downloadedExtra === 'Dockerfile' ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {downloadedExtra === 'Dockerfile' ? 'Downloaded Dockerfile' : 'Download Dockerfile'}
            </span>
          </button>

          <a
            href="https://www.infinityfree.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2 text-xs font-semibold text-zinc-800 hover:border-emerald-400 dark:border-zinc-700 dark:bg-[#171722] dark:text-zinc-200"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>InfinityFree</span>
          </a>
        </div>
      </section>

      {/* Source Code Preview Switcher */}
      <section
        aria-label="PHP source code preview"
        className="overflow-hidden rounded-2xl border border-zinc-200 bg-[#0d0e14] dark:border-[#232330]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-5 py-3 text-xs text-zinc-400">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewTarget('customer')}
              className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                previewTarget === 'customer'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              customer/index.php
            </button>
            <button
              type="button"
              onClick={() => setPreviewTarget('admin')}
              className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                previewTarget === 'admin'
                  ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              admin/index.php
            </button>
          </div>
          <span className="font-mono tabular-nums">UTF-8 · PHP 8.0+</span>
        </div>
        <pre className="max-h-[520px] overflow-auto p-5 font-mono text-xs leading-relaxed text-zinc-200">
          <code>{activeSource}</code>
        </pre>
      </section>
    </div>
  );
}
