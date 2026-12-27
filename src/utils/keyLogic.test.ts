import test from 'node:test';
import assert from 'node:assert/strict';
import type { AccessKeyRecord } from '../types/portal';
import {
  AIMBOT_PRESETS,
  applyUserOptionToggle,
  buildClientImportUrl,
  buildHappImportUrl,
  buildServerConfigUri,
  buildSubscriptionBundle,
  clampCustomAimbotPercent,
  clampHeadshotRate,
  computeInstallProgress,
  computePortalMetrics,
  computeServerCoverage,
  countEnabledOptions,
  extendKeyDuration,
  filterAccessKeys,
  formatRemainingDuration,
  generateKeyCode,
  getAimbotLabel,
  getAimbotPercent,
  getAimbotReticleTop,
  getComputedKeyStatus,
  getFixedApiEndpoint,
  getFixedServerIp,
  getHeadshotLabel,
  getHeadshotRate,
  maskAccessKey,
  maskDeviceId,
  resetKeyDeviceLock,
  resolveOptionEnabled,
  validateAccessKeySignIn,
} from './keyLogic';
import { createSeedStore } from '../data/seedData';

const NOW = 1_750_000_000_000;
const DAY_MS = 24 * 60 * 60 * 1000;

test('seed store provides exact 17 functions and 7 online server nodes with Sri Lanka first', () => {
  const store = createSeedStore(NOW);
  assert.equal(store.options.length, 17);
  assert.equal(store.options.filter((o) => o.category === 'Aim').length, 7);
  assert.equal(store.options.filter((o) => o.category === 'Visuals').length, 4);
  assert.equal(store.options.filter((o) => o.category === 'Freeze').length, 1);
  assert.equal(store.options.filter((o) => o.category === 'Combat & Move').length, 5);
  assert.equal(store.servers.length, 7);
  assert.equal(store.servers[0].name, 'Sri Lanka');
  assert.equal(store.servers[0].flag, 'LK');
  assert.equal(store.servers[0].recommended, true);
  assert.equal(store.servers[1].name, 'India');
  assert.equal(store.settings.adminUsername, 'Thinesh');
  assert.equal(countEnabledOptions(store.options, store.keys[0]), 1);
});

test('aimbot presets, custom clamp (40-90%), reticle vertical position, and headshot labels work', () => {
  assert.equal(AIMBOT_PRESETS.length, 6);
  assert.equal(clampCustomAimbotPercent(20), 40);
  assert.equal(clampCustomAimbotPercent(120), 90);
  assert.equal(clampCustomAimbotPercent(67.4), 67);
  assert.equal(clampHeadshotRate(-10), 0);
  assert.equal(clampHeadshotRate(145), 100);
  assert.equal(getHeadshotLabel(100), 'Full Headshot Focus');
  assert.equal(getHeadshotLabel(25), 'Body-Priority Profile');

  const store = createSeedStore(NOW);
  const key = store.keys[0];
  assert.equal(getAimbotPercent(key), 90);
  assert.equal(getAimbotLabel(key), 'Neck');
  assert.equal(getHeadshotRate(key), 100);

  const headKey = { ...key, aimbotState: { mode: 'presets' as const, presetKey: 'head' as const, customPercent: 90 } };
  const pelvisKey = { ...key, aimbotState: { mode: 'presets' as const, presetKey: 'pelvis' as const, customPercent: 90 } };
  assert.ok(getAimbotReticleTop(headKey) < getAimbotReticleTop(pelvisKey));
});

test('maskAccessKey, maskDeviceId, and computeInstallProgress return accurate values', () => {
  assert.equal(maskAccessKey('TAMILAN-VIP-2026'), 'TAMILAN-•••••••2026');
  assert.equal(maskDeviceId(null), 'Not linked');
  assert.equal(maskDeviceId('4051a89f545c'), '4051••••545c');
  assert.equal(
    computeInstallProgress({
      happInstalled: false,
      serverSelected: true,
      deviceSelected: true,
      configInstalled: false,
    }),
    2
  );
  assert.equal(
    computeInstallProgress({
      happInstalled: true,
      serverSelected: true,
      deviceSelected: true,
      configInstalled: true,
    }),
    4
  );
});

test('generateKeyCode formats uppercase prefix and segments cleanly', () => {
  const code = generateKeyCode('tamilan pro!', 2, 4);
  assert.match(code, /^TAMILANPRO-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
});

test('validateAccessKeySignIn binds unbound key on first login and blocks different device', () => {
  const store = createSeedStore(NOW);
  const firstAttempt = validateAccessKeySignIn(
    store.keys,
    '  tamilan-vip-2026 ',
    'dev_alpha_1',
    'Chrome Desktop',
    store.settings,
    NOW
  );
  assert.equal(firstAttempt.ok, true);
  if (!firstAttempt.ok) return;
  assert.equal(firstAttempt.newlyBound, true);

  const updatedKeys = store.keys.map((k) =>
    k.id === firstAttempt.keyRecord.id ? firstAttempt.keyRecord : k
  );

  const otherDevice = validateAccessKeySignIn(
    updatedKeys,
    'TAMILAN-VIP-2026',
    'dev_beta_2',
    'Safari iOS',
    store.settings,
    NOW + 2000
  );
  assert.equal(otherDevice.ok, false);
  if (!otherDevice.ok) assert.equal(otherDevice.code, 'DEVICE_MISMATCH');
});

test('multi-user keys support 10 users, 20 users, and Unlimited devices per key', () => {
  const store = createSeedStore(NOW);
  const base = store.keys[0];

  // 10-user key allows 10 unique devices and blocks the 11th
  let key10: AccessKeyRecord = { ...base, id: 'k10', key: 'TAMILAN-TEN-0010', maxDevices: 10, boundDevices: [], boundDeviceId: null };
  for (let i = 1; i <= 10; i++) {
    const res = validateAccessKeySignIn([key10], key10.key, `dev_${i}`, `Phone ${i}`, store.settings, NOW + i * 100);
    assert.equal(res.ok, true);
    if (res.ok) key10 = res.keyRecord;
  }
  const eleventh = validateAccessKeySignIn([key10], key10.key, 'dev_11', 'Phone 11', store.settings, NOW + 2000);
  assert.equal(eleventh.ok, false);
  if (!eleventh.ok) assert.equal(eleventh.code, 'DEVICE_MISMATCH');

  // Unlimited key (maxDevices: null) allows 25+ unique devices cleanly
  let keyUnlim: AccessKeyRecord = { ...base, id: 'kunlim', key: 'TAMILAN-UNLIM-9999', maxDevices: null, boundDevices: [], boundDeviceId: null };
  for (let i = 1; i <= 25; i++) {
    const res = validateAccessKeySignIn([keyUnlim], keyUnlim.key, `unlim_${i}`, `User ${i}`, store.settings, NOW + i * 100);
    assert.equal(res.ok, true);
    if (res.ok) keyUnlim = res.keyRecord;
  }
  assert.equal(keyUnlim.boundDevices?.length, 25);
});

test('resetKeyDeviceLock and extendKeyDuration update key records properly', () => {
  const store = createSeedStore(NOW);
  const goldKey = store.keys.find((k) => k.key === 'TAMILAN-GOLD-8842')!;
  const reset = resetKeyDeviceLock(goldKey);
  assert.equal(reset.boundDeviceId, null);

  const expired = store.keys.find((k) => k.key === 'TAMILAN-OLD-330M')!;
  const renewed = extendKeyDuration(expired, 30, NOW);
  assert.equal(getComputedKeyStatus(renewed, NOW), 'active');
  assert.equal(renewed.expiresAt, NOW + 30 * DAY_MS);
});

test('metrics, filters, duration formatting, toggles, URI, and Happ URL work end-to-end', () => {
  const store = createSeedStore(NOW);
  const metrics = computePortalMetrics(store.keys, store.servers, NOW);
  assert.equal(metrics.totalKeys, 5);
  assert.equal(metrics.onlineServers, 7);
  assert.equal(filterAccessKeys(store.keys, 'gold', 'all', NOW).length, 1);
  assert.equal(formatRemainingDuration(null, NOW), 'Lifetime');
  assert.equal(formatRemainingDuration(NOW + 2 * DAY_MS + 3 * 3600 * 1000, NOW), '2d 3h left');

  const vipKey = store.keys[0];
  const sniper = store.options.find((o) => o.key === 'sniper_assist')!;
  const updated = applyUserOptionToggle(sniper, vipKey, true);
  assert.equal(resolveOptionEnabled(sniper, updated), true);

  const uri = buildServerConfigUri(store.servers[0], updated, store.options, store.settings);
  assert.ok(uri.startsWith('vless://'));
  assert.ok(uri.includes('sniper_assist'));
  assert.ok(uri.includes('aim=90'));
  assert.ok(uri.includes('hs=100'));

  const happUrl = buildHappImportUrl(uri, store.settings);
  assert.ok(happUrl.startsWith('happ://add/vless://'));
  assert.equal(
    buildHappImportUrl('happ://add/https://sub.example.com/lk', store.settings),
    'happ://add/https://sub.example.com/lk'
  );
  assert.equal(
    buildClientImportUrl('happ://add/https://sub.example.com/lk', 'Happ', store.settings),
    'happ://add/https://sub.example.com/lk'
  );
  assert.ok(buildClientImportUrl(uri, 'Happ', store.settings).startsWith('happ://add/vless://'));
  assert.ok(buildClientImportUrl(uri, 'WireBox', store.settings).startsWith('wirebox://add/vless://'));
  assert.ok(buildClientImportUrl(uri, 'v2rayNG', store.settings).startsWith('v2rayng://install-config?url='));
  assert.ok(buildClientImportUrl(uri, 'NekoBox', store.settings).startsWith('sn://subscription?url='));

  const cov = computeServerCoverage(14, 24);
  assert.equal(cov.label, 'EXCELLENT');
  assert.equal(cov.bars, 5);
  assert.ok(cov.percent >= 92);

  const customOpts = [
    ...store.options,
    {
      id: 'opt_custom_script',
      key: 'lk_script',
      name: 'Sri Lanka Script',
      description: 'Custom script',
      category: 'Aim' as const,
      defaultEnabled: true,
      adminLocked: false,
      scriptCode: 'vless://custom-lk@lk.example.com:443#LKCustom',
    },
  ];
  const settingsWithUpdate = {
    ...store.settings,
    updateVersion: '2.5',
    updateTitle: 'SL Fast Route',
    updateCode: 'vless://upd-lk@lk2.example.com:443#SLUpdate',
  };
  const bundle = buildSubscriptionBundle(updated, store.servers, customOpts, settingsWithUpdate, [
    {
      name: 'SL Extra Node',
      type: 'config_uri',
      code: 'vless://res-lk@lk-res.example.com:443#SLExtra',
      enabled: true,
    },
  ]);
  assert.ok(bundle.includes('[ON] Sniper Assist'));
  assert.ok(bundle.includes('Sri Lanka'));
  assert.ok(bundle.includes('India'));
  assert.ok(bundle.includes('vless://custom-lk@lk.example.com:443#LKCustom'));
  assert.ok(bundle.includes('# Auto-Update v2.5: SL Fast Route'));
  assert.ok(bundle.includes('vless://upd-lk@lk2.example.com:443#SLUpdate'));
  assert.ok(bundle.includes('# Admin Resources (VPN URIs):'));
  assert.ok(bundle.includes('vless://res-lk@lk-res.example.com:443#SLExtra'));

  const ip1 = getFixedServerIp(store.servers[0]);
  const ip2 = getFixedServerIp(store.servers[0]);
  assert.equal(ip1, ip2);
  assert.equal(ip1, '103.247.16.22:443');

  const indIp = getFixedServerIp(store.servers[1]);
  assert.equal(indIp, '103.168.44.12:443');

  const api1 = getFixedApiEndpoint(store.servers[1], updated, store.settings);
  const api2 = getFixedApiEndpoint(store.servers[1], updated, store.settings);
  assert.equal(api1, api2);
  assert.ok(api1.startsWith('https://in-core-01.tamilan.net/api/v1/'));
});
