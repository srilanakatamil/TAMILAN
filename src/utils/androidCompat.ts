/**
 * Android Browser & Android WebView compatibility helpers.
 * Safe fallbacks for restricted WebView clipboard, blob downloads, and UA detection.
 */

export function isAndroidDevice(ua?: string): boolean {
  const source = ua ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  return /Android/i.test(source);
}

export function isAndroidWebView(ua?: string): boolean {
  const source = ua ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  if (!/Android/i.test(source)) return false;
  // Standard Android WebView markers: "; wv)" or "Version/X.X ... Chrome/..."
  return /;\s*wv\)/i.test(source) || (/Version\/\d+\.\d+/i.test(source) && /Chrome\//i.test(source));
}

export function getClientDeviceLabel(ua?: string): string {
  const source = ua ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  if (/iPhone/i.test(source)) return 'iPhone (iOS)';
  if (/iPad/i.test(source)) return 'iPad (iPadOS)';
  if (isAndroidWebView(source)) return 'Android WebView';
  if (/Android/i.test(source)) return 'Android Phone';
  if (/Macintosh/i.test(source)) return 'macOS Browser';
  if (/Windows/i.test(source)) return 'Windows Browser';
  return 'Desktop Browser';
}

/**
 * Copies text reliably across Android Chrome, Samsung Internet, iOS Safari,
 * and Android WebView (where navigator.clipboard may be unavailable or denied).
 */
export async function copyTextSafe(text: string): Promise<boolean> {
  if (!text) return false;

  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea selection copy for Android WebView / HTTP
    }
  }

  if (typeof document === 'undefined' || !document.body) {
    return false;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);

  try {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

/**
 * Downloads a text file safely on desktop browsers, Android Chrome, and Android WebView.
 * Falls back to a data: URI anchor if blob: URL creation fails.
 */
export function downloadTextFileSafe(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8'
): boolean {
  if (typeof document === 'undefined' || !document.body) {
    return false;
  }

  const safeName = filename.trim() || 'download.txt';
  let objectUrl: string | null = null;

  try {
    const blob = new Blob([content], { type: mimeType });
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      objectUrl = URL.createObjectURL(blob);
    }

    const a = document.createElement('a');
    a.href = objectUrl ?? `data:${mimeType},${encodeURIComponent(content)}`;
    a.download = safeName;
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    if (objectUrl) {
      // Delay revoke slightly so Android Chrome / WebView finishes handing off the download intent
      const toRevoke = objectUrl;
      window.setTimeout(() => {
        try {
          URL.revokeObjectURL(toRevoke);
        } catch {
          // ignore
        }
      }, 1500);
    }
    return true;
  } catch {
    if (objectUrl) {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // ignore
      }
    }
    return false;
  }
}

/**
 * Detects restricted social/messenger in-app browsers (WhatsApp, Facebook, Instagram, Telegram, etc.)
 * that often block custom URL schemes (happ://) or isolate localStorage.
 */
export function isRestrictedInAppBrowser(ua?: string): boolean {
  const source = ua ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  return /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|BytedanceWebview|TikTok|Snapchat|Telegram/i.test(
    source
  );
}

/**
 * Converts a custom scheme link (happ://add/..., v2rayng://..., etc.) into a safe Android intent:// URL
 * with package targeting and browser fallback URL so Samsung Internet, Mi Browser, Chrome, Opera,
 * and Vivo/Oppo browsers open the VPN app cleanly instead of failing silently.
 */
export function buildAndroidIntentUrl(
  deepLink: string,
  clientApp: 'WireBox' | 'Happ' | 'v2rayNG' | 'NekoBox',
  fallbackStoreUrl?: string
): string {
  const trimmed = deepLink.trim();
  const match = trimmed.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):\/\/(.*)$/);
  if (!match) return trimmed;
  const scheme = match[1];
  const rest = match[2];
  const pkgMap: Record<string, string> = {
    Happ: 'com.happproxy',
    v2rayNG: 'com.v2ray.ang',
    NekoBox: 'moe.nb4a',
    WireBox: 'com.happproxy',
  };
  const pkg = pkgMap[clientApp] || 'com.happproxy';
  const fallbackPart = fallbackStoreUrl
    ? `;S.browser_fallback_url=${encodeURIComponent(fallbackStoreUrl)}`
    : '';
  return `intent://${rest}#Intent;scheme=${scheme};package=${pkg}${fallbackPart};end`;
}

/**
 * Opens the current page in Android Chrome from inside a restricted in-app browser (WhatsApp/FB/IG).
 */
export function getOpenInChromeIntentUrl(currentUrl?: string): string {
  const raw = currentUrl ?? (typeof window !== 'undefined' ? window.location.href : '');
  const noProto = raw.replace(/^https?:\/\//i, '');
  const scheme = /^http:\/\//i.test(raw) ? 'http' : 'https';
  return `intent://${noProto}#Intent;scheme=${scheme};package=com.android.chrome;end`;
}

/**
 * Universally launches a VPN app across Android Chrome, Samsung Internet, Mi Browser, UC Browser,
 * Vivo/Oppo browsers, iOS Safari, and Android WebView — while copying the subscription link
 * as an automatic backup if the browser restricts custom schemes.
 */
export function launchVpnDeepLinkUniversal(params: {
  deepLink: string;
  rawSubUrl: string;
  clientApp: 'WireBox' | 'Happ' | 'v2rayNG' | 'NekoBox';
  fallbackStoreUrl?: string;
}): void {
  const { deepLink, rawSubUrl, clientApp, fallbackStoreUrl } = params;
  if (!deepLink || typeof window === 'undefined') return;

  // Always copy raw subscription link quietly as backup if browser blocks scheme handoff
  if (rawSubUrl) {
    void copyTextSafe(rawSubUrl);
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isAndroid = isAndroidDevice(ua);
  const isWebView = isAndroidWebView(ua);
  const isIos = /iPhone|iPad|iPod/i.test(ua);

  // Android browsers (non-WebView) handle intent:// cleanly with automatic Play Store fallback;
  // iOS Safari & Android APK WebViews work best with the native custom scheme (happ://add/...).
  const target =
    isAndroid && !isWebView && !/Firefox/i.test(ua)
      ? buildAndroidIntentUrl(deepLink, clientApp, fallbackStoreUrl)
      : deepLink;

  try {
    if (isIos) {
      window.location.href = target;
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = target;
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } catch {
    try {
      window.location.href = deepLink;
    } catch {
      // handled gracefully by fallback UI
    }
  }
}

