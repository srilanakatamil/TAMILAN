import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAndroidIntentUrl,
  getClientDeviceLabel,
  getOpenInChromeIntentUrl,
  isAndroidDevice,
  isAndroidWebView,
  isRestrictedInAppBrowser,
} from './androidCompat';

test('detects standard Android Chrome browser vs Android WebView', () => {
  const androidChrome =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';
  const androidWv =
    'Mozilla/5.0 (Linux; Android 13; SM-A546E Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.6099.230 Mobile Safari/537.36';
  const iosSafari =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';

  assert.equal(isAndroidDevice(androidChrome), true);
  assert.equal(isAndroidWebView(androidChrome), false);
  assert.equal(getClientDeviceLabel(androidChrome), 'Android Phone');

  assert.equal(isAndroidDevice(androidWv), true);
  assert.equal(isAndroidWebView(androidWv), true);
  assert.equal(getClientDeviceLabel(androidWv), 'Android WebView');

  assert.equal(isAndroidDevice(iosSafari), false);
  assert.equal(isAndroidWebView(iosSafari), false);
  assert.equal(getClientDeviceLabel(iosSafari), 'iPhone (iOS)');
});

test('detects restricted social in-app browsers and builds Android intent:// URLs cleanly', () => {
  const whatsappUa =
    'Mozilla/5.0 (Linux; Android 13; SM-A145F) AppleWebKit/537.36 WhatsApp/2.24.10 Chrome/120.0.0.0 Mobile Safari/537.36';
  const chromeUa =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0.0.0 Mobile Safari/537.36';

  assert.equal(isRestrictedInAppBrowser(whatsappUa), true);
  assert.equal(isRestrictedInAppBrowser(chromeUa), false);

  const intent = buildAndroidIntentUrl(
    'happ://add/https%3A%2F%2Fexample.com%2Fapi%2Fsub',
    'Happ',
    'https://play.google.com/store/apps/details?id=com.happproxy'
  );
  assert.match(intent, /^intent:\/\/add\/https%3A%2F%2Fexample\.com%2Fapi%2Fsub#Intent;scheme=happ;package=com\.happproxy;S\.browser_fallback_url=/);

  const chromeIntent = getOpenInChromeIntentUrl('https://tamilan.pro/admin.html');
  assert.equal(
    chromeIntent,
    'intent://tamilan.pro/admin.html#Intent;scheme=https;package=com.android.chrome;end'
  );
});
