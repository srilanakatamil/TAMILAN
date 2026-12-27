import type { PortalResource, ResourceTarget, ResourceType } from '../types/portal';

const VPN_URI_RE = /^(vless|vmess|trojan|ss|wg|ovpn|https?):\/\//i;

export function safeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function safeImageUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed;
  }
  return safeHttpUrl(trimmed);
}

export function isVpnConfigUri(raw: string): boolean {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.length > 0 && lines.some((l) => VPN_URI_RE.test(l));
}

export function isJavaCode(raw: string, fileName?: string): boolean {
  if (fileName && /\.java$/i.test(fileName.trim())) return true;
  if (fileName && /\.(cs|xaml)$/i.test(fileName.trim())) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/\busing\s+(System|UnityEngine|Microsoft\.Maui)\b/.test(trimmed)) return false;
  return (
    /\b(public|private|protected)?\s*(class|interface|enum)\s+[A-Z]\w*/.test(trimmed) ||
    /^package\s+[a-z0-9_.]+;/im.test(trimmed) ||
    /^import\s+java(x)?\.[a-z0-9_.*]+;/im.test(trimmed) ||
    /\bSystem\.out\.println\s*\(/.test(trimmed) ||
    /\bpublic\s+static\s+void\s+main\s*\(/.test(trimmed)
  );
}

export function detectCSharpFramework(
  raw: string,
  fileName?: string
): 'unity_csharp' | 'maui_csharp' | null {
  const trimmed = raw.trim();
  if (
    /\busing\s+UnityEngine\b/.test(trimmed) ||
    /\bMonoBehaviour\b/.test(trimmed) ||
    /\bScriptableObject\b/.test(trimmed) ||
    /\bDebug\.Log\s*\(/.test(trimmed)
  ) {
    return 'unity_csharp';
  }
  if (
    (fileName && /\.xaml(\.cs)?$/i.test(fileName.trim())) ||
    /\busing\s+Microsoft\.Maui\b/.test(trimmed) ||
    /\bContentPage\b/.test(trimmed) ||
    /\bMauiAppBuilder\b/.test(trimmed) ||
    /\bInitializeComponent\s*\(/.test(trimmed)
  ) {
    return 'maui_csharp';
  }
  return null;
}

export function isCSharpCode(raw: string, fileName?: string): boolean {
  if (fileName && /\.(cs|xaml)$/i.test(fileName.trim())) return true;
  if (detectCSharpFramework(raw, fileName)) return true;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return (
    /^using\s+System(\.[A-Za-z0-9_]+)*;/im.test(trimmed) ||
    /^namespace\s+[A-Za-z0-9_.]+/im.test(trimmed) ||
    /\bConsole\.WriteLine\s*\(/.test(trimmed) ||
    /\bpublic\s+(partial\s+)?class\s+[A-Z]\w*\s*:\s*[A-Z]\w*/.test(trimmed)
  );
}

export function getResourceTypeLabel(type: ResourceType): string {
  if (type === 'unity_csharp') return 'UNITY · C#';
  if (type === 'maui_csharp') return '.NET MAUI · C#';
  if (type === 'java') return 'JAVA SOURCE';
  return type.replace('_', ' ').toUpperCase();
}

export function extractResourceNodeUris(resources: PortalResource[]): string[] {
  const uris: string[] = [];
  for (const res of resources) {
    if (!res.enabled || res.type !== 'config_uri') continue;
    const lines = res.code
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => VPN_URI_RE.test(l));
    uris.push(...lines);
  }
  return uris;
}

export function parseResourceJson(
  raw: string
): { ok: true; entries: [string, string][] } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const entries = Object.entries(parsed as Record<string, unknown>).map(([k, v]) => [
        k,
        typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v),
      ]) as [string, string][];
      return { ok: true, entries };
    }
    if (Array.isArray(parsed)) {
      return {
        ok: true,
        entries: parsed.map((item, idx) => [
          `#${idx + 1}`,
          typeof item === 'object' && item !== null ? JSON.stringify(item) : String(item),
        ]),
      };
    }
    return { ok: true, entries: [['value', String(parsed)]] };
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }
}

export function getResourceDownloadFilename(resource: PortalResource): string {
  const slug =
    resource.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'resource';
  const rawExt = (resource.fileExt || '').trim().toLowerCase().replace(/^\.+/, '');
  const allowedExt = rawExt.replace(/[^a-z0-9]/g, '').slice(0, 8);
  const fallbackExt =
    resource.type === 'unity_csharp' || resource.type === 'maui_csharp'
      ? 'cs'
      : resource.type === 'java'
      ? 'java'
      : resource.type === 'json'
      ? 'json'
      : resource.type === 'config_uri'
      ? 'txt'
      : 'cfg';
  return `${slug}.${allowedExt || fallbackExt}`;
}

export function filterResourcesForTarget(
  resources: PortalResource[],
  target: Exclude<ResourceTarget, 'all'>
): PortalResource[] {
  return resources.filter((r) => r.enabled && (r.target === 'all' || r.target === target));
}
