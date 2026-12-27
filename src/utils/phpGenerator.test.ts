import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateAdminPhp,
  generateCustomerPhp,
  generateTamilanPhp,
} from './phpGenerator';
import { createSeedStore } from '../data/seedData';

test('generateTamilanPhp outputs crimson 5-tab single-file PHP with TAMILAN branding and security guards', () => {
  const store = createSeedStore(1_750_000_000_000);
  const php = generateTamilanPhp(store.settings, store.keys, store.servers, store.options);

  assert.ok(php.startsWith('<?php'));
  assert.ok(php.includes('TAMILAN'));
  assert.ok(php.includes('password_hash('));
  assert.ok(php.includes('password_verify('));
  assert.ok(php.includes('verifyCsrf()'));
  assert.ok(php.includes('hash_equals('));
  assert.ok(php.includes('http_response_code(403)'));
  assert.ok(php.includes('create_key'));
  assert.ok(php.includes('user_toggle'));
  assert.ok(php.includes('user_aimbot'));
  assert.ok(php.includes('user_headshot'));
  assert.ok(php.includes('user_install'));
  assert.ok(php.includes('reset_device'));
  assert.ok(php.includes('buildUri('));
  assert.ok(php.includes('happ://add/'));
  assert.ok(php.includes("in_array($view, ['login', 'console', 'admin'], true)"));
  assert.ok(php.includes("elseif ($view === 'admin' && $isAdmin):"));
  assert.ok(php.includes('viewport-fit=cover'));
  assert.ok(php.includes('Aimbot'));
  assert.ok(php.includes('Body Headshot'));
  assert.ok(php.includes('India'));
  assert.ok(php.includes('TAMILAN-VIP-2026'));
  assert.ok(php.includes('trRing'));
  assert.ok(php.includes('live-timer-pill'));
  assert.ok(php.includes('status-box'));
  assert.ok(php.includes('fallback-box'));
  assert.ok(php.includes('auto_open=1'));
  assert.ok(php.includes('wirebox://add/'));
  assert.ok(php.includes('tamilan_auth_key'));
  assert.ok(php.includes('hash_hmac('));
  assert.ok(php.includes('fixedServerIp('));
  assert.ok(php.includes('fixedApiUrl('));
  assert.ok(php.includes('FIXED IP'));
  assert.ok(php.includes('RUNNING'));
  assert.ok(php.includes('Subscription-Userinfo:'));
  assert.ok(php.includes('total=0; expire='));
  assert.ok(php.includes('buildCleanNodeUri('));
  assert.ok(php.includes('Announce: base64:'));
  assert.ok(php.includes('Profile-Title: base64:'));
  assert.ok(php.includes("isset($_GET['sub'])"));
  assert.ok(php.includes("isset($_GET['api']) && $_GET['api'] === 'state'"));
  assert.ok(php.includes('function detectBaseUrl('));
  assert.ok(php.includes('sys_get_temp_dir()'));
  assert.ok(php.includes('add_option'));
  assert.ok(php.includes('delete_option'));
  assert.ok(php.includes('add_server'));
  assert.ok(php.includes('delete_server'));
  assert.ok(php.includes('publish_update'));
  assert.ok(php.includes("'script_code' =>"));
  assert.ok(php.includes('Sri Lanka'));
  assert.ok(php.includes('v2rayNG'));
  assert.ok(php.includes('NekoBox'));
  assert.ok(php.includes('v2rayng://install-config?url='));
  assert.ok(php.includes('sn://subscription?url='));
  assert.ok(php.includes('live-update-banner'));
  assert.ok(php.includes('placeholder="Enter your access key"'));
  assert.ok(!php.includes('Default Admin Password:'));
  assert.ok(!php.includes('placeholder="TAMILAN-VIP-2026"'));
  assert.ok(!php.includes('value="<?= h($settings[\'admin_user\']) ?>"'));
  assert.ok(php.includes('update_option_code'));
  assert.ok(php.includes('renderSwitchCodeHtml('));
  assert.ok(php.includes('renderResourcesHtml('));
  assert.ok(php.includes('add_resource'));
  assert.ok(php.includes('toggle_resource'));
  assert.ok(php.includes('delete_resource'));
  assert.ok(php.includes("isset($_GET['dl_res'])"));
  assert.ok(php.includes('resources_count'));
  assert.ok(php.includes("'script_file_name' =>"));
  assert.ok(php.includes("'target_option_id' =>"));
  assert.ok(php.includes('opt_file_name'));
  assert.ok(php.includes('res_option_id'));
  assert.ok(php.includes('isJavaCodePhp('));
  assert.ok(php.includes('user_switch_back'));
  assert.ok(php.includes('toggleTamilanSfx'));
  assert.ok(php.includes('tamilanLoadSwitchFile'));
  assert.ok(php.includes('tamilanLoadResFile'));
  assert.ok(php.includes('value="java"'));
  assert.ok(php.includes("'pointer_codes' =>"));
  assert.ok(php.includes('opt_pointer_key'));
  assert.ok(php.includes('custom_happ_link'));
  assert.ok(php.includes('SIGNAL COVERAGE'));
  assert.ok(php.includes('COVERAGE'));
  assert.ok(php.includes('unity_csharp'));
  assert.ok(php.includes('maui_csharp'));
  assert.ok(php.includes('isCSharpCodePhp('));
});

test('generateTamilanPhp escapes single quotes safely in customized settings', () => {
  const store = createSeedStore(1_750_000_000_000);
  store.settings.brandPrimary = "Tamilan's";
  const php = generateTamilanPhp(store.settings, store.keys, store.servers, store.options);
  assert.ok(php.includes("'brand_primary' => 'Tamilan\\'s'"));
});

test('generateCustomerPhp builds strictly Customer-only website with zero Admin UI or actions', () => {
  const store = createSeedStore(1_750_000_000_000);
  const php = generateCustomerPhp(store.settings, store.keys, store.servers, store.options);
  assert.ok(php.startsWith('<?php'));
  assert.ok(php.includes('Sign in to your Console'));
  assert.ok(php.includes('user_login'));
  assert.ok(php.includes('user_toggle'));
  assert.ok(!php.includes('admin_login'));
  assert.ok(!php.includes('Admin Control Sign In'));
  assert.ok(!php.includes('?view=admin'));
  assert.ok(!php.includes('create_key'));
  assert.ok(!php.includes('__ADMIN_'));
  assert.ok(!php.includes('__CUSTOMER_'));
});

test('generateAdminPhp builds strictly Admin-only website with zero Customer console mixed in', () => {
  const store = createSeedStore(1_750_000_000_000);
  const php = generateAdminPhp(store.settings, store.keys, store.servers, store.options);
  assert.ok(php.startsWith('<?php'));
  assert.ok(php.includes('Admin Control Sign In'));
  assert.ok(php.includes('admin_login'));
  assert.ok(php.includes('create_key'));
  assert.ok(php.includes('publish_update'));
  assert.ok(!php.includes('Sign in to your Console'));
  assert.ok(!php.includes("action === 'user_login'"));
  assert.ok(!php.includes('Back to Sign In'));
  assert.ok(!php.includes('__ADMIN_'));
  assert.ok(!php.includes('__CUSTOMER_'));
});
