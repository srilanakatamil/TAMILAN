import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectCSharpFramework,
  extractResourceNodeUris,
  filterResourcesForTarget,
  getResourceDownloadFilename,
  getResourceTypeLabel,
  isCSharpCode,
  isJavaCode,
  isVpnConfigUri,
  parseResourceJson,
  safeHttpUrl,
  safeImageUrl,
} from './resourceLogic';
import type { PortalResource } from '../types/portal';

const SAMPLE_RESOURCES: PortalResource[] = [
  {
    id: 'r1',
    name: 'SL Extra Node',
    description: 'Colombo extra URI',
    type: 'config_uri',
    target: 'install',
    code: 'vless://res-lk@lk-res.example.com:443#SLExtra\n# comment line',
    enabled: true,
    createdAt: 1_750_000_000_000,
  },
  {
    id: 'r2',
    name: 'Sensitivity Preset',
    description: 'DPI JSON',
    type: 'json',
    target: 'functions',
    code: '{"dpi":"800","scope":"90"}',
    enabled: true,
    createdAt: 1_750_000_000_000,
  },
  {
    id: 'r3',
    name: 'Disabled Node',
    description: 'Should be skipped',
    type: 'config_uri',
    target: 'all',
    code: 'vless://off@off.example.com:443#Off',
    enabled: false,
    createdAt: 1_750_000_000_000,
  },
];

test('safeHttpUrl and safeImageUrl allow safe URLs and block javascript/data html schemes', () => {
  assert.equal(safeHttpUrl('https://example.com/a'), 'https://example.com/a');
  assert.equal(safeHttpUrl('http://example.com/b'), 'http://example.com/b');
  assert.equal(safeHttpUrl('javascript:alert(1)'), null);
  assert.equal(safeHttpUrl('data:text/html,<script>alert(1)</script>'), null);

  assert.ok(safeImageUrl('https://example.com/banner.png'));
  assert.ok(safeImageUrl('data:image/png;base64,iVBORw0KGgo='));
  assert.equal(safeImageUrl('data:text/html;base64,PGh0bWw+'), null);
  assert.equal(safeImageUrl('javascript:alert(1)'), null);
});

test('isVpnConfigUri and extractResourceNodeUris extract only enabled VPN URIs', () => {
  assert.equal(isVpnConfigUri('vless://a@b:443#x'), true);
  assert.equal(isVpnConfigUri('wg://a@b:51820#x'), true);
  assert.equal(isVpnConfigUri('{"dpi": 800}'), false);

  const uris = extractResourceNodeUris(SAMPLE_RESOURCES);
  assert.deepEqual(uris, ['vless://res-lk@lk-res.example.com:443#SLExtra']);
});

test('parseResourceJson safely parses valid JSON objects/arrays and rejects invalid syntax', () => {
  const ok = parseResourceJson('{"dpi":"800","nested":{"a":1}}');
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.deepEqual(ok.entries, [
      ['dpi', '800'],
      ['nested', '{"a":1}'],
    ]);
  }
  const bad = parseResourceJson('{not json');
  assert.equal(bad.ok, false);
});

test('getResourceDownloadFilename sanitizes name and extension safely', () => {
  assert.equal(getResourceDownloadFilename(SAMPLE_RESOURCES[0]), 'sl-extra-node.txt');
  assert.equal(getResourceDownloadFilename(SAMPLE_RESOURCES[1]), 'sensitivity-preset.json');
  assert.equal(
    getResourceDownloadFilename({
      ...SAMPLE_RESOURCES[0],
      name: 'My Config!!',
      type: 'code',
      fileExt: '..cfg/../../sh',
    }),
    'my-config.cfgsh'
  );
});

test('filterResourcesForTarget returns only enabled matching or all-target resources', () => {
  assert.equal(filterResourcesForTarget(SAMPLE_RESOURCES, 'install').length, 1);
  assert.equal(filterResourcesForTarget(SAMPLE_RESOURCES, 'functions')[0].id, 'r2');
  assert.equal(filterResourcesForTarget(SAMPLE_RESOURCES, 'skin').length, 0);
});

test('isJavaCode detects Java source by filename or syntax and sets .java fallback ext', () => {
  assert.equal(isJavaCode('anything', 'AimbotPreset.java'), true);
  assert.equal(isJavaCode('public class Aimbot { public static void main(String[] a) {} }'), true);
  assert.equal(isJavaCode('import java.util.List;\nclass Demo {}'), true);
  assert.equal(isJavaCode('{"dpi":"800"}'), false);
  assert.equal(isJavaCode('vless://a@b:443#x'), false);

  assert.equal(
    getResourceDownloadFilename({
      ...SAMPLE_RESOURCES[0],
      name: 'Aimbot Core',
      type: 'java',
      fileExt: undefined,
    }),
    'aimbot-core.java'
  );
});

test('Unity and .NET MAUI C# detection, labels, and .cs download extension work accurately', () => {
  const unitySample = 'using UnityEngine;\npublic class SwitchSync : MonoBehaviour { void Start() { Debug.Log("ON"); } }';
  const mauiSample = 'using Microsoft.Maui.Controls;\npublic partial class MainPage : ContentPage { public MainPage() { InitializeComponent(); } }';

  assert.equal(isCSharpCode(unitySample), true);
  assert.equal(isCSharpCode(mauiSample), true);
  assert.equal(isCSharpCode('anything', 'ConfigHandler.cs'), true);
  assert.equal(detectCSharpFramework(unitySample), 'unity_csharp');
  assert.equal(detectCSharpFramework(mauiSample), 'maui_csharp');
  assert.equal(isJavaCode(unitySample), false);
  assert.equal(isJavaCode(mauiSample), false);

  assert.equal(getResourceTypeLabel('unity_csharp'), 'UNITY · C#');
  assert.equal(getResourceTypeLabel('maui_csharp'), '.NET MAUI · C#');

  assert.equal(
    getResourceDownloadFilename({
      ...SAMPLE_RESOURCES[0],
      name: 'Unity Switch Sync',
      type: 'unity_csharp',
      fileExt: undefined,
    }),
    'unity-switch-sync.cs'
  );
  assert.equal(
    getResourceDownloadFilename({
      ...SAMPLE_RESOURCES[0],
      name: 'MAUI Toggle Page',
      type: 'maui_csharp',
      fileExt: undefined,
    }),
    'maui-toggle-page.cs'
  );
});
