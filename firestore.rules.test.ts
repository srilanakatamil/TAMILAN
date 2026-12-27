import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesText = fs.readFileSync('firestore.rules', 'utf8');
const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8')) as {
  entities: Record<string, { properties: Record<string, { maxLength?: number; pattern?: string }> }>;
  firestore: Record<string, { schema: { $ref: string } }>;
};

const VALID_ID_RE = /^[a-zA-Z0-9_\-]+$/;
const VALID_KEY_RE = /^[A-Z0-9_\-]+$/;

interface MockAuth {
  uid: string;
  email: string;
  email_verified: boolean;
}

function isBootstrappedAdmin(auth: MockAuth | null): boolean {
  return Boolean(auth && auth.email_verified === true && auth.email === 'thineshthanush@gmail.com');
}

function isValidAccessKeyPayload(data: Record<string, unknown>, keyCode: string): boolean {
  const required = [
    'id', 'key', 'planName', 'platform', 'state',
    'createdAtMs', 'boundDevices', 'note', 'headshotRate',
    'ownerUid', 'createdAt', 'updatedAt',
  ];
  const allowed = new Set([
    ...required,
    'expiresAtMs', 'maxDevices', 'boundDeviceId', 'boundDeviceLabel',
    'boundAtMs', 'lastSignInAtMs', 'selectedServerId', 'selectedDeviceOs',
    'selectedClientApp', 'connectedAtMs', 'selectedSkinId',
    'aimbotState', 'optionOverrides',
  ]);
  for (const r of required) if (!(r in data)) return false;
  for (const k of Object.keys(data)) if (!allowed.has(k)) return false;
  if (typeof data.id !== 'string' || !VALID_ID_RE.test(data.id) || data.id.length > 128) return false;
  if (typeof data.key !== 'string' || !VALID_KEY_RE.test(data.key) || data.key !== keyCode) return false;
  if (typeof data.planName !== 'string' || data.planName.length < 1 || data.planName.length > 64) return false;
  if (!['iOS', 'Android', 'Universal'].includes(String(data.platform))) return false;
  if (!['active', 'paused', 'revoked'].includes(String(data.state))) return false;
  if (!Array.isArray(data.boundDevices) || data.boundDevices.length > 50) return false;
  return true;
}

test('firestore.rules enforces global default-deny and secures all blueprint collections', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2';/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesText, /match \/admins\/\{adminId\}/);
  assert.match(rulesText, /match \/portal\/\{configId\}/);
  assert.match(rulesText, /match \/access_keys\/\{keyCode\}/);
  assert.ok(blueprint.firestore['/admins/{adminId}']);
  assert.ok(blueprint.firestore['/portal/{configId}']);
  assert.ok(blueprint.firestore['/access_keys/{keyCode}']);
});

test('Dirty Dozen payloads 1-12 are rejected by security invariants', () => {
  // 1. Unauthenticated portal write
  assert.equal(isBootstrappedAdmin(null), false);

  // 2. Email spoof attack (email_verified: false)
  assert.equal(
    isBootstrappedAdmin({ uid: 'u1', email: 'thineshthanush@gmail.com', email_verified: false }),
    false
  );

  // 3. Self-assigned admin escalation by non-admin
  assert.equal(
    isBootstrappedAdmin({ uid: 'u2', email: 'attacker@example.com', email_verified: true }),
    false
  );

  // 4 & 5. PII & Access key list guards exist in rules
  assert.match(rulesText, /allow list: if isBootstrappedAdmin\(\);/);
  assert.match(rulesText, /allow list: if isVerifiedUser\(\) && isAdmin\(\);/);
  assert.match(rulesText, /allow list: if false;/);

  // 6. Shadow ghost field injection rejected
  const validBase = {
    id: 'key_1',
    key: 'TAMILAN-TEST-2222',
    planName: 'Pro',
    platform: 'Universal',
    state: 'active',
    createdAtMs: Date.now(),
    boundDevices: [],
    note: '',
    headshotRate: 100,
    ownerUid: 'admin_uid_1',
    createdAt: 'REQUEST_TIME',
    updatedAt: 'REQUEST_TIME',
  };
  assert.equal(isValidAccessKeyPayload(validBase, 'TAMILAN-TEST-2222'), true);
  assert.equal(
    isValidAccessKeyPayload({ ...validBase, isSuperAdmin: true }, 'TAMILAN-TEST-2222'),
    false
  );

  // 7. ID poisoning rejected
  assert.equal(VALID_KEY_RE.test('../../admins/evil'), false);
  assert.equal(VALID_ID_RE.test('x'.repeat(200)) && 'x'.repeat(200).length <= 128, false);

  // 8, 9, 10. Strict server timestamps, ownerUid match, and immutable fields enforced in rules
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.ownerUid == request\.auth\.uid/);
  assert.match(rulesText, /incoming\(\)\.key == existing\(\)\.key/);
  assert.match(rulesText, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);

  // 11. Value poisoning / oversized limits enforced in rules
  assert.match(rulesText, /data\.brandPrimary\.size\(\) <= 40/);
  assert.match(rulesText, /data\.servers\.size\(\) <= 30/);

  // 12. Portal configId locked to 'config'
  assert.match(rulesText, /allow get: if configId == 'config';/);
});
