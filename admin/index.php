<?php
/**
 * TAMILAN PRO — Dedicated Admin Website (Admin Control Only)
 * Single-file PHP 8.0+ Deployment (Mobile, Tablet & Desktop Responsive)
 *
 * Setup:
 *   1. Upload this file as index.php to your PHP 8.0+ host.
 *   2. Ensure directory is writable so tamilan_store.php is created automatically.
 *   3. Admin-only website: place customer/index.php and admin/index.php under the same parent folder to share tamilan_store.php.
 */

declare(strict_types=1);

header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('Content-Type: text/html; charset=UTF-8');

$forwardedProto = strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''));
$isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || (($_SERVER['SERVER_PORT'] ?? null) == 443)
    || ($forwardedProto === 'https');

function detectBaseUrl(bool $isHttps): string {
    $scheme = $isHttps ? 'https' : 'http';
    $host = (string)($_SERVER['HTTP_HOST'] ?? $_SERVER['SERVER_NAME'] ?? 'localhost');
    $script = (string)($_SERVER['SCRIPT_NAME'] ?? '/index.php');
    $cleanPath = preg_replace('/\\/', '/', $script) ?: '/index.php';
    return $scheme . '://' . $host . $cleanPath;
}

session_set_cookie_params([
    'lifetime' => 34560000,
    'path' => '/',
    'secure' => $isHttps,
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();

$sharedStore = dirname(__DIR__) . '/tamilan_store.php';
$primaryStore = (file_exists($sharedStore) || is_writable(dirname(__DIR__))) ? $sharedStore : (__DIR__ . '/tamilan_store.php');
$usingTempStore = false;
if (!file_exists($primaryStore) && !is_writable(dirname($primaryStore))) {
    $primaryStore = rtrim(sys_get_temp_dir(), '/\\') . '/tamilan_store_' . substr(md5(__FILE__), 0, 8) . '.php';
    $usingTempStore = true;
}
define('STORE_FILE', $primaryStore);
define('STORE_GUARD', "<?php http_response_code(403); exit('Forbidden'); ?>\n");

function h(string $value): string {
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function getCsrfToken(): string {
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function verifyCsrf(): void {
    $token = (string)($_POST['csrf_token'] ?? '');
    if (!hash_equals(getCsrfToken(), $token)) {
        http_response_code(403);
        exit('Invalid security token. Please refresh and try again.');
    }
}

function getClientDeviceId(): string {
    if (!empty($_COOKIE['tamilan_dev_id']) && preg_match('/^[a-f0-9]{12,32}$/', $_COOKIE['tamilan_dev_id'])) {
        return $_COOKIE['tamilan_dev_id'];
    }
    $id = bin2hex(random_bytes(8));
    setcookie('tamilan_dev_id', $id, [
        'expires' => time() + (365 * 86400),
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    return $id;
}

function defaultStore(): array {
    return [
        'settings' => [
            'brand_primary' => 'TAMILAN',
            'brand_accent' => 'PRO',
            'edition' => 'ULTIMATE',
            'footer' => 'TAMILAN · ULTIMATE · IOS & ANDROID',
            'happ_name' => 'TAMILAN-PRO',
            'happ_scheme' => 'happ://add/{URI}',
            'custom_happ_link' => '',
            'enforce_device_lock' => true,
            'admin_user' => 'Thinesh',
            'admin_pass_hash' => password_hash('0775564112tT@', PASSWORD_DEFAULT),
            'session_secret' => bin2hex(random_bytes(32)),
            'update_version' => '2.0',
            'update_title' => 'Sri Lanka & Multi-VPN Ready',
            'update_note' => 'Works on Happ, v2rayNG, NekoBox & WireBox with live auto-sync.',
            'update_code' => '',
            'updated_at' => 1798382598,
        ],
        'keys' => [
        [
            'id' => 'key_vip_2026',
            'key' => 'TAMILAN-VIP-2026',
            'plan' => 'TAMILAN Ultimate',
            'platform' => 'iOS & Android',
            'state' => 'active',
            'created_at' => 1798209798,
            'expires_at' => 1800974598,
            'max_devices' => 1,
            'bound_devices' => [],
            'bound_device' => null,
            'bound_label' => null,
            'bound_at' => null,
            'last_login' => null,
            'connected_at' => null,
            'aimbot_preset' => 'neck',
            'aimbot_pct' => 90,
            'headshot_rate' => 100,
            'device_os' => 'Android',
            'client_app' => 'Happ',
            'custom_happ_link' => '',
            'selected_server' => 'srv_lka_01',
            'happ_installed' => false,
            'note' => 'Public demo key — works on any phone or desktop',
            'option_overrides' => [],
        ],
        [
            'id' => 'key_lifetime_01',
            'key' => 'TAMILAN-GOLD-8842',
            'plan' => 'Lifetime Ultimate',
            'platform' => 'All Devices',
            'state' => 'active',
            'created_at' => 1797172998,
            'expires_at' => null,
            'max_devices' => 1,
            'bound_devices' => [],
            'bound_device' => null,
            'bound_label' => null,
            'bound_at' => null,
            'last_login' => null,
            'connected_at' => null,
            'aimbot_preset' => 'neck',
            'aimbot_pct' => 90,
            'headshot_rate' => 100,
            'device_os' => 'Android',
            'client_app' => 'Happ',
            'custom_happ_link' => '',
            'selected_server' => 'srv_lka_01',
            'happ_installed' => false,
            'note' => 'Bound to another device (test device lock)',
            'option_overrides' => [],
        ],
        [
            'id' => 'key_weekly_02',
            'key' => 'TAMILAN-7D-491K',
            'plan' => '7-Day Express',
            'platform' => 'Android',
            'state' => 'active',
            'created_at' => 1798123398,
            'expires_at' => 1798728198,
            'max_devices' => 1,
            'bound_devices' => [],
            'bound_device' => null,
            'bound_label' => null,
            'bound_at' => null,
            'last_login' => null,
            'connected_at' => null,
            'aimbot_preset' => 'neck',
            'aimbot_pct' => 90,
            'headshot_rate' => 100,
            'device_os' => 'Android',
            'client_app' => 'Happ',
            'custom_happ_link' => '',
            'selected_server' => 'srv_lka_01',
            'happ_installed' => false,
            'note' => 'Weekly renewal user',
            'option_overrides' => [],
        ],
        [
            'id' => 'key_paused_03',
            'key' => 'TAMILAN-PAUS-771Q',
            'plan' => 'VIP 30 Days',
            'platform' => 'iOS',
            'state' => 'paused',
            'created_at' => 1797604998,
            'expires_at' => 1800196998,
            'max_devices' => 1,
            'bound_devices' => [],
            'bound_device' => null,
            'bound_label' => null,
            'bound_at' => null,
            'last_login' => null,
            'connected_at' => null,
            'aimbot_preset' => 'neck',
            'aimbot_pct' => 90,
            'headshot_rate' => 100,
            'device_os' => 'Android',
            'client_app' => 'Happ',
            'custom_happ_link' => '',
            'selected_server' => 'srv_lka_01',
            'happ_installed' => false,
            'note' => 'Paused during device switch',
            'option_overrides' => [],
        ],
        [
            'id' => 'key_expired_04',
            'key' => 'TAMILAN-OLD-330M',
            'plan' => 'Trial 3 Days',
            'platform' => 'Android',
            'state' => 'active',
            'created_at' => 1797518598,
            'expires_at' => 1797777798,
            'max_devices' => 1,
            'bound_devices' => [],
            'bound_device' => null,
            'bound_label' => null,
            'bound_at' => null,
            'last_login' => null,
            'connected_at' => null,
            'aimbot_preset' => 'neck',
            'aimbot_pct' => 90,
            'headshot_rate' => 100,
            'device_os' => 'Android',
            'client_app' => 'Happ',
            'custom_happ_link' => '',
            'selected_server' => 'srv_lka_01',
            'happ_installed' => false,
            'note' => 'Trial completed',
            'option_overrides' => [],
        ]
        ],
        'servers' => [
        [
            'id' => 'srv_lka_01',
            'name' => 'Sri Lanka',
            'region' => 'Colombo · Dialog Fiber',
            'flag' => 'LK',
            'endpoint' => 'lk-cmb-01.tamilan.net:443',
            'protocol' => 'VLESS',
            'latency' => 18,
            'load' => 21,
            'status' => 'online',
            'recommended' => true,
        ],
        [
            'id' => 'srv_ind_01',
            'name' => 'India',
            'region' => 'Chennai · Mumbai Edge',
            'flag' => 'IN',
            'endpoint' => 'in-core-01.tamilan.net:443',
            'protocol' => 'VLESS',
            'latency' => 13,
            'load' => 24,
            'status' => 'online',
            'recommended' => true,
        ],
        [
            'id' => 'srv_sgp_01',
            'name' => 'Singapore',
            'region' => 'SG1 Low-Latency',
            'flag' => 'SG',
            'endpoint' => 'sg-sin-02.tamilan.net:443',
            'protocol' => 'VLESS',
            'latency' => 28,
            'load' => 39,
            'status' => 'online',
            'recommended' => false,
        ],
        [
            'id' => 'srv_maa_02',
            'name' => 'Chennai Core',
            'region' => 'India · Direct Fiber',
            'flag' => 'IN',
            'endpoint' => 'in-maa-02.tamilan.net:51820',
            'protocol' => 'WireGuard',
            'latency' => 16,
            'load' => 31,
            'status' => 'online',
            'recommended' => false,
        ],
        [
            'id' => 'srv_dxb_01',
            'name' => 'Dubai Edge',
            'region' => 'UAE · Middle East',
            'flag' => 'AE',
            'endpoint' => 'ae-dxb-01.tamilan.net:443',
            'protocol' => 'VLESS',
            'latency' => 54,
            'load' => 42,
            'status' => 'online',
            'recommended' => false,
        ],
        [
            'id' => 'srv_tyo_01',
            'name' => 'Tokyo Relay',
            'region' => 'Japan · AP-East',
            'flag' => 'JP',
            'endpoint' => 'jp-tyo-01.tamilan.net:51820',
            'protocol' => 'WireGuard',
            'latency' => 89,
            'load' => 36,
            'status' => 'online',
            'recommended' => false,
        ],
        [
            'id' => 'srv_fra_01',
            'name' => 'Frankfurt',
            'region' => 'Germany · EU Central',
            'flag' => 'DE',
            'endpoint' => 'eu-fra-01.tamilan.net:1194',
            'protocol' => 'OpenVPN',
            'latency' => 112,
            'load' => 58,
            'status' => 'online',
            'recommended' => false,
        ]
        ],
        'options' => [
        [
            'id' => 'opt_aimbot',
            'key' => 'aimbot',
            'name' => 'Aimbot',
            'description' => 'Locks your aim onto the nearest enemy. Choose hitbox height from chest to head.',
            'category' => 'Aim',
            'risk_tag' => 'NONE',
            'featured' => 'aimbot',
            'default_enabled' => true,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ],
        [
            'id' => 'opt_body_headshot',
            'key' => 'body_headshot',
            'name' => 'Body Headshot',
            'description' => 'Adjusts headshot ratio balance with quick percentage controls from 25% to 100%.',
            'category' => 'Aim',
            'risk_tag' => 'SAFE',
            'featured' => 'headshot',
            'default_enabled' => false,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ],
        [
            'id' => 'opt_sniper_assist',
            'key' => 'sniper_assist',
            'name' => 'Sniper Assist',
            'description' => 'Enables sniper scope auto-aim and quick switch assistance.',
            'category' => 'Aim',
            'risk_tag' => 'SAFE',
            'featured' => '',
            'default_enabled' => false,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ],
        [
            'id' => 'opt_sniper_noscope',
            'key' => 'sniper_noscope',
            'name' => 'Sniper No Scope',
            'description' => 'Enables hipfire crosshair and default aim assist for snipers without scope.',
            'category' => 'Aim',
            'risk_tag' => 'SAFE',
            'featured' => '',
            'default_enabled' => false,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ],
        [
            'id' => 'opt_aimlag_fire',
            'key' => 'aimlag_fire',
            'name' => 'AimLag Fire',
            'description' => 'Combat firing lag-sync timing boost.',
            'category' => 'Aim',
            'risk_tag' => 'UNDER TESTING',
            'featured' => '',
            'default_enabled' => false,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ],
        [
            'id' => 'opt_aimkill_craft',
            'key' => 'aimkill_craftland',
            'name' => 'AimKill (CRAFTLAND ONLY)',
            'description' => 'Auto-kill visible enemies with in-hand gun & damage-confirm switching.',
            'category' => 'Aim',
            'risk_tag' => 'RISK',
            'featured' => '',
            'default_enabled' => false,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ],
        [
            'id' => 'opt_craft_close',
            'key' => 'craftland_close_call',
            'name' => 'Craftland Close Call',
            'description' => 'Auto-kill enemies within 3-5m range (Craftland only).',
            'category' => 'Aim',
            'risk_tag' => 'RISK',
            'featured' => '',
            'default_enabled' => false,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ],
        [
            'id' => 'opt_mark_location',
            'key' => 'mark_location',
            'name' => 'Mark Location',
            'description' => 'Highlights enemy position pings directly on the compass and mini-map.',
            'category' => 'Visuals',
            'risk_tag' => 'NONE',
            'featured' => '',
            'default_enabled' => false,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ],
        [
            'id' => 'opt_esp_box',
            'key' => 'esp_box_line',
            'name' => 'ESP Box & Line',
            'description' => 'Draws high-contrast crimson target frames and directional guide lines.',
            'category' => 'Visuals',
            'risk_tag' => 'SAFE',
            'featured' => '',
            'default_enabled' => false,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ],
        [
            'id' => 'opt_esp_skeleton',
            'key' => 'esp_skeleton',
            'name' => 'ESP Skeleton',
            'description' => 'Displays lightweight posture wireframes across active line-of-sight.',
            'category' => 'Visuals',
            'risk_tag' => 'SAFE',
            'featured' => '',
            'default_enabled' => false,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ],
        [
            'id' => 'opt_esp_dist_hp',
            'key' => 'esp_distance_hp',
            'name' => 'ESP Distance & HP',
            'description' => 'Shows compact meter distance and health indicators for nearby players.',
            'category' => 'Visuals',
            'risk_tag' => 'SAFE',
            'featured' => '',
            'default_enabled' => false,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ],
        [
            'id' => 'opt_enemy_freeze',
            'key' => 'enemy_freeze',
            'name' => 'Enemy Freeze',
            'description' => 'Short-interval packet hold mode for custom room sync testing.',
            'category' => 'Freeze',
            'risk_tag' => 'RISK',
            'featured' => '',
            'default_enabled' => false,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ],
        [
            'id' => 'opt_speed_boost',
            'key' => 'speed_boost',
            'name' => 'Speed Boost',
            'description' => 'Tuned sprint response curve for quick rotation across tight lanes.',
            'category' => 'Combat & Move',
            'risk_tag' => 'UNDER TESTING',
            'featured' => '',
            'default_enabled' => false,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ],
        [
            'id' => 'opt_fast_reload',
            'key' => 'fast_reload',
            'name' => 'Fast Reload',
            'description' => 'Optimized weapon reload timing profile for faster recovery.',
            'category' => 'Combat & Move',
            'risk_tag' => 'SAFE',
            'featured' => '',
            'default_enabled' => false,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ],
        [
            'id' => 'opt_no_recoil',
            'key' => 'no_recoil_control',
            'name' => 'No Recoil Control',
            'description' => 'Smoothens vertical camera drift during sustained burst firing.',
            'category' => 'Combat & Move',
            'risk_tag' => 'SAFE',
            'featured' => '',
            'default_enabled' => false,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ],
        [
            'id' => 'opt_quick_switch',
            'key' => 'quick_weapon_switch',
            'name' => 'Quick Weapon Switch',
            'description' => 'Lowers input delay when swapping between primary and secondary slots.',
            'category' => 'Combat & Move',
            'risk_tag' => 'SAFE',
            'featured' => '',
            'default_enabled' => false,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ],
        [
            'id' => 'opt_auto_medkit',
            'key' => 'auto_medkit_timing',
            'name' => 'Auto Medkit Timing',
            'description' => 'Prompts optimal healing windows right after taking cover damage.',
            'category' => 'Combat & Move',
            'risk_tag' => 'SAFE',
            'featured' => '',
            'default_enabled' => false,
            'admin_locked' => false,
            'script_code' => '',
            'script_file_name' => '',
            'pointer_codes' => [],
        ]
        ],
        'resources' => [

        ],
    ];
}

function loadStore(): array {
    if (!file_exists(STORE_FILE)) {
        $data = defaultStore();
        saveStore($data);
        return $data;
    }
    $raw = @file_get_contents(STORE_FILE);
    if ($raw === false) return defaultStore();
    $json = preg_replace('/^<\?php.*?\?>\R?/', '', $raw) ?? '';
    $decoded = json_decode($json, true);
    if (!is_array($decoded) || !isset($decoded['keys'], $decoded['settings'])) {
        return defaultStore();
    }
    if (!isset($decoded['options']) || !is_array($decoded['options'])) {
        $decoded['options'] = defaultStore()['options'];
    }
    if (!isset($decoded['servers']) || !is_array($decoded['servers'])) {
        $decoded['servers'] = defaultStore()['servers'];
    }
    if (!isset($decoded['resources']) || !is_array($decoded['resources'])) {
        $decoded['resources'] = [];
    }
    return $decoded;
}

function saveStore(array $data): void {
    $payload = STORE_GUARD . json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    $fp = @fopen(STORE_FILE, 'c+');
    if ($fp === false) return;
    if (flock($fp, LOCK_EX)) {
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, $payload);
        fflush($fp);
        flock($fp, LOCK_UN);
    }
    fclose($fp);
}

function isOptionOn(array $opt, array $userKey): bool {
    if (!empty($opt['admin_locked'])) {
        return !empty($opt['default_enabled']);
    }
    $oid = (string)$opt['id'];
    if (isset($userKey['option_overrides'][$oid])) {
        return (bool)$userKey['option_overrides'][$oid];
    }
    return !empty($opt['default_enabled']);
}

function buildCleanNodeUri(array $server, array $userKey, array $settings): string {
    $rawEp = trim((string)($server['endpoint'] ?? ''));
    if (preg_match('/^(vless|vmess|trojan|ss|ssr|hysteria|hysteria2|hy2|tuic|wg|ovpn):\/\//i', $rawEp)) {
        return $rawEp;
    }
    $uuid = substr(md5((string)$userKey['key']), 0, 8) . '-4000-4000-a000-000000000001';
    $tag = rawurlencode(($settings['happ_name'] ?: 'TAMILAN-PRO') . ' - ' . $server['name']);
    $proto = strtolower((string)($server['protocol'] ?? 'vless'));
    if ($proto === 'vless') {
        $host = explode(':', $rawEp)[0] ?: 'lk-cmb-01.tamilan.net';
        return "vless://{$uuid}@{$rawEp}?encryption=none&security=tls&type=ws&sni={$host}&host={$host}&path=%2F&fp=chrome#{$tag}";
    }
    if ($proto === 'wireguard') {
        return "wg://{$uuid}@{$rawEp}?address=10.66.66.2/32&dns=1.1.1.1&mtu=1420#{$tag}";
    }
    if ($proto === 'openvpn') {
        return "ovpn://{$uuid}@{$rawEp}?proto=udp&mtu=1420#{$tag}";
    }
    return "socks5://{$userKey['key']}@{$rawEp}#{$tag}";
}

function buildUri(array $server, array $userKey, array $options, array $settings): string {
    $rawEp = trim((string)($server['endpoint'] ?? ''));
    if (preg_match('/^(vless|vmess|trojan|ss|ssr|hysteria|hysteria2|hy2|tuic|wg|ovpn):\/\//i', $rawEp)) {
        return $rawEp;
    }
    $enabled = [];
    foreach ($options as $o) {
        if (isOptionOn($o, $userKey)) $enabled[] = $o['key'];
    }
    $uuid = substr(md5((string)$userKey['key']), 0, 8) . '-4000-4000-a000-000000000001';
    $tag = rawurlencode(($settings['happ_name'] ?: 'TAMILAN-PRO') . ' - ' . $server['name']);
    $proto = strtolower((string)($server['protocol'] ?? 'vless'));
    if ($proto === 'vless') {
        $host = explode(':', $rawEp)[0] ?: 'lk-cmb-01.tamilan.net';
        return "vless://{$uuid}@{$rawEp}?encryption=none&security=tls&type=ws&sni={$host}&host={$host}&path=%2F&fp=chrome#{$tag}";
    }
    $params = http_build_query([
        'encryption' => 'none',
        'security' => 'tls',
        'aim' => (int)($userKey['aimbot_pct'] ?? 90),
        'hs' => (int)($userKey['headshot_rate'] ?? 100),
        'os' => strtolower((string)($userKey['device_os'] ?? 'Android')),
        'opts' => implode(',', $enabled),
    ]);
    $scheme = $proto === 'wireguard' ? 'wg' : ($proto === 'openvpn' ? 'ovpn' : $proto);
    return "{$scheme}://{$uuid}@{$rawEp}?{$params}#{$tag}";
}

function maskKey(string $k): string {
    if (strlen($k) <= 8) return $k;
    $pos = strpos($k, '-');
    $head = $pos !== false ? substr($k, 0, $pos + 1) : substr($k, 0, 5);
    return $head . '•••••••' . substr($k, -4);
}

function fixedServerIp(array $server): string {
    $map = [
        'srv_lka_01' => '103.247.16.22:443',
        'srv_ind_01' => '103.168.44.12:443',
        'srv_sgp_01' => '128.199.182.45:443',
        'srv_maa_02' => '103.168.45.28:51820',
        'srv_dxb_01' => '185.213.82.14:443',
        'srv_tyo_01' => '45.76.210.89:51820',
        'srv_fra_01' => '167.235.140.66:1194',
    ];
    $id = (string)($server['id'] ?? '');
    if (isset($map[$id])) return $map[$id];
    $parts = explode(':', (string)($server['endpoint'] ?? ''));
    $port = $parts[1] ?? '443';
    $h = abs(crc32($id . '|' . ($server['endpoint'] ?? '')));
    return '103.' . (100 + (($h >> 8) & 127)) . '.' . (10 + (($h >> 16) & 220)) . '.' . (10 + (($h >> 24) & 220)) . ':' . $port;
}

function fixedApiUrl(array $server, array $userKey, array $settings): string {
    $parts = explode(':', (string)($server['endpoint'] ?? 'api.tamilan.net'));
    $host = $parts[0] ?: 'api.tamilan.net';
    $slug = substr(md5((string)($userKey['key'] ?? '')), 0, 8);
    $brand = strtolower(preg_replace('/[^a-zA-Z0-9-]+/', '-', (string)($settings['happ_name'] ?: $settings['brand_primary'])));
    return "https://{$host}/api/v1/{$brand}/{$slug}";
}

function setPersistentUserCookie(string $keyId, string $secret, bool $isHttps): void {
    $sig = hash_hmac('sha256', $keyId, $secret);
    setcookie('tamilan_auth_key', $keyId . ':' . $sig, [
        'expires' => time() + 34560000,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function clearPersistentUserCookie(bool $isHttps): void {
    setcookie('tamilan_auth_key', '', [
        'expires' => time() - 3600,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function setPersistentAdminCookie(string $adminUser, string $passHash, string $secret, bool $isHttps): void {
    $sig = hash_hmac('sha256', $adminUser . '|' . $passHash, $secret);
    setcookie('tamilan_admin_auth', base64_encode($adminUser) . ':' . $sig, [
        'expires' => time() + 34560000,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function clearPersistentAdminCookie(bool $isHttps): void {
    setcookie('tamilan_admin_auth', '', [
        'expires' => time() - 3600,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

$store = loadStore();
if (empty($store['settings']['session_secret'])) {
    $store['settings']['session_secret'] = bin2hex(random_bytes(32));
    saveStore($store);
}
$settings = $store['settings'];
$sessionSecret = (string)$settings['session_secret'];

// Auto-restore persistent Admin login from long-lived signed cookie with sliding renewal
if (empty($_SESSION['is_admin']) && !empty($_COOKIE['tamilan_admin_auth'])) {
    $rawAdmCookie = (string)$_COOKIE['tamilan_admin_auth'];
    $aParts = explode(':', $rawAdmCookie, 2);
    if (count($aParts) === 2) {
        $cAdminUser = (string)base64_decode($aParts[0], true);
        $expectedAdmSig = hash_hmac('sha256', $settings['admin_user'] . '|' . $settings['admin_pass_hash'], $sessionSecret);
        if (hash_equals($settings['admin_user'], $cAdminUser) && hash_equals($expectedAdmSig, $aParts[1])) {
            $_SESSION['is_admin'] = true;
            setPersistentAdminCookie($settings['admin_user'], $settings['admin_pass_hash'], $sessionSecret, $isHttps);
        }
    }
}

// Auto-restore persistent login from long-lived signed cookie so users never re-enter key
if (empty($_SESSION['user_key_id']) && !empty($_COOKIE['tamilan_auth_key'])) {
    $rawCookie = (string)$_COOKIE['tamilan_auth_key'];
    $cParts = explode(':', $rawCookie, 2);
    if (count($cParts) === 2) {
        [$cKeyId, $cSig] = $cParts;
        $expectedSig = hash_hmac('sha256', $cKeyId, $sessionSecret);
        if (hash_equals($expectedSig, $cSig)) {
            foreach ($store['keys'] as $k) {
                $notExpired = ($k['expires_at'] === null || (int)$k['expires_at'] > time());
                if ($k['id'] === $cKeyId && ($k['state'] ?? '') === 'active' && $notExpired) {
                    $_SESSION['user_key_id'] = $cKeyId;
                    setPersistentUserCookie($cKeyId, $sessionSecret, $isHttps);
                    break;
                }
            }
        }
    }
}

// Lightweight public auto-sync endpoint: ?api=state (no secrets, no keys, no admin credentials)
if (isset($_GET['api']) && $_GET['api'] === 'state') {
    header('Content-Type: application/json; charset=UTF-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    echo json_encode([
        'updated_at' => (int)($settings['updated_at'] ?? 0),
        'update_version' => (string)($settings['update_version'] ?? '2.0'),
        'update_title' => (string)($settings['update_title'] ?? ''),
        'update_note' => (string)($settings['update_note'] ?? ''),
        'options_count' => count($store['options']),
        'servers_count' => count($store['servers']),
        'resources_count' => count($store['resources']),
    ]);
    exit;
}

// Safe resource download endpoint: ?dl_res=<id>
if (isset($_GET['dl_res']) && trim((string)$_GET['dl_res']) !== '') {
    $rid = trim((string)$_GET['dl_res']);
    foreach ($store['resources'] as $res) {
        if (($res['id'] ?? '') === $rid && !empty($res['enabled'])) {
            $slug = strtolower(trim((string)preg_replace('/[^a-zA-Z0-9]+/', '-', (string)($res['name'] ?? 'resource')), '-')) ?: 'resource';
            $rawExt = strtolower(preg_replace('/[^a-zA-Z0-9]/', '', (string)($res['file_ext'] ?? '')));
            $rtype = (string)($res['type'] ?? '');
            $fallback = ($rtype === 'unity_csharp' || $rtype === 'maui_csharp') ? 'cs' : ($rtype === 'java' ? 'java' : ($rtype === 'json' ? 'json' : ($rtype === 'config_uri' ? 'txt' : 'cfg')));
            $fname = substr($slug, 0, 32) . '.' . ($rawExt !== '' ? substr($rawExt, 0, 8) : $fallback);
            header('Content-Type: text/plain; charset=UTF-8');
            header('X-Content-Type-Options: nosniff');
            header('Content-Disposition: attachment; filename="' . $fname . '"');
            echo (string)($res['code'] ?? '');
            exit;
        }
    }
    http_response_code(404);
    exit('Resource not found.');
}

function safeHttpUrlPhp(string $raw): ?string {
    $t = trim($raw);
    if ($t === '') return null;
    if (preg_match('/^https?:\/\//i', $t) && filter_var($t, FILTER_VALIDATE_URL)) {
        return $t;
    }
    return null;
}

function safeImageUrlPhp(string $raw): ?string {
    $t = trim($raw);
    if ($t === '') return null;
    if (preg_match('/^data:image\/(png|jpe?g|webp|gif);base64,[a-zA-Z0-9+\/=\s]+$/', $t)) {
        return $t;
    }
    return safeHttpUrlPhp($t);
}

function isCSharpCodePhp(string $raw, string $fileName = ''): bool {
    if ($fileName !== '' && preg_match('/\.(cs|xaml)$/i', trim($fileName))) return true;
    $t = trim($raw);
    if ($t === '') return false;
    return (bool)(
        preg_match('/\busing\s+(System|UnityEngine|Microsoft\.Maui)\b/', $t)
        || preg_match('/\b(MonoBehaviour|ContentPage|MauiAppBuilder)\b/', $t)
        || preg_match('/^namespace\s+[A-Za-z0-9_.]+/im', $t)
    );
}

function isJavaCodePhp(string $raw, string $fileName = ''): bool {
    if ($fileName !== '' && preg_match('/\.java$/i', trim($fileName))) return true;
    if (isCSharpCodePhp($raw, $fileName)) return false;
    $t = trim($raw);
    if ($t === '') return false;
    return (bool)(
        preg_match('/\b(public|private|protected)?\s*(class|interface|enum)\s+[A-Z]\w*/', $t)
        || preg_match('/^package\s+[a-z0-9_.]+;/im', $t)
        || preg_match('/^import\s+java(x)?\.[a-z0-9_.*]+;/im', $t)
        || preg_match('/\bpublic\s+static\s+void\s+main\s*\(/', $t)
    );
}

function renderSwitchCodeHtml(array $opt, string $clientApp, array $settings): string {
    $raw = trim((string)($opt['script_code'] ?? ''));
    if ($raw === '') return '';
    $fileName = trim((string)($opt['script_file_name'] ?? ''));
    $lines = array_values(array_filter(array_map('trim', preg_split('/\R/', $raw) ?: [])));
    $vpnLine = '';
    foreach ($lines as $ln) {
        if (preg_match('/^(vless|vmess|trojan|ss|wg|ovpn|https?):\/\//i', $ln)) { $vpnLine = $ln; break; }
    }
    $isVpn = ($vpnLine !== '');
    $singleUrl = (!$isVpn && count($lines) === 1) ? safeHttpUrlPhp($lines[0]) : null;
    $jsonData = null;
    if (!$isVpn && !$singleUrl && (str_starts_with($raw, '{') || str_starts_with($raw, '['))) {
        $dec = json_decode($raw, true);
        if (json_last_error() === JSON_ERROR_NONE && is_array($dec)) $jsonData = $dec;
    }
    $isCSharp = (!$isVpn && !$singleUrl && $jsonData === null && isCSharpCodePhp($raw, $fileName));
    $isUnity = $isCSharp && (bool)preg_match('/\b(UnityEngine|MonoBehaviour)\b/', $raw);
    $isMaui = $isCSharp && (bool)preg_match('/\b(Microsoft\.Maui|ContentPage)\b/', $raw);
    $isJava = (!$isVpn && !$singleUrl && $jsonData === null && !$isCSharp && isJavaCodePhp($raw, $fileName));
    $out = '<div style="margin-top:10px;padding:10px;border-radius:14px;border:1px solid rgba(245,158,11,.35);background:rgba(245,158,11,.08)">';
    $label = $fileName !== '' ? $fileName : ($isUnity ? 'UNITY · C# SOURCE' : ($isMaui ? '.NET MAUI · C# SOURCE' : ($isCSharp ? 'ACTIVE C# SOURCE' : ($isJava ? 'ACTIVE JAVA SOURCE' : ($jsonData !== null ? 'ACTIVE JSON PRESET' : ($isVpn ? 'ACTIVE VPN CONFIG' : ($singleUrl ? 'ACTIVE LINK' : 'ACTIVE SWITCH CODE')))))));
    $badgeTag = $isUnity ? 'UNITY · C#' : ($isMaui ? '.NET MAUI · C#' : 'SYNCED');
    $out .= '<div class="row" style="margin-bottom:6px"><span style="font-size:10px;font-weight:800;letter-spacing:.08em;color:var(--amb)">' . h($label) . '</span><span class="tag SAFE">' . h($badgeTag) . '</span></div>';
    if ($jsonData !== null) {
        $out .= '<table><tbody>';
        foreach ($jsonData as $jk => $jv) {
            $val = is_array($jv) ? (json_encode($jv) ?: '') : (string)$jv;
            $out .= '<tr><th style="font-family:monospace">' . h((string)$jk) . '</th><td style="font-family:monospace;color:var(--amb)">' . h($val) . '</td></tr>';
        }
        $out .= '</tbody></table>';
    } else {
        $preColor = $isUnity ? 'color:#7dd3fc;' : ($isMaui ? 'color:#c4b5fd;' : ($isJava ? 'color:#6ee7b7;' : ''));
        $out .= '<pre style="margin:0;white-space:pre-wrap;word-break:break-all;font-family:monospace;font-size:10.5px;max-height:110px;overflow:auto;padding:8px;border-radius:10px;background:rgba(0,0,0,.32);' . $preColor . '">' . h($raw) . '</pre>';
    }
    $out .= '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">';
    if ($isVpn) {
        if ($clientApp === 'WireBox') $imp = 'wirebox://add/' . $vpnLine;
        elseif ($clientApp === 'v2rayNG') $imp = 'v2rayng://install-config?url=' . rawurlencode($vpnLine);
        elseif ($clientApp === 'NekoBox') $imp = 'sn://subscription?url=' . rawurlencode($vpnLine);
        else $imp = str_replace('{URI}', $vpnLine, $settings['happ_scheme'] ?: 'happ://add/{URI}');
        $out .= '<a href="' . h($imp) . '" class="btn" style="width:auto;padding:6px 10px;font-size:11px;text-decoration:none">Open in ' . h($clientApp) . '</a>';
    } elseif ($singleUrl) {
        $out .= '<a href="' . h($singleUrl) . '" target="_blank" rel="noopener noreferrer" class="btn" style="width:auto;padding:6px 10px;font-size:11px;text-decoration:none">Open Link</a>';
    }
    $out .= '<button type="button" class="btn-ghost" style="padding:6px 10px;font-size:11px" data-copy="' . h($raw) . '" onclick="tamilanCopy(this.dataset.copy,this)">Copy</button>';
    $out .= '</div></div>';
    return $out;
}

function renderResourcesHtml(array $resources, string $target, string $clientApp, array $settings, string $optionId = ''): string {
    if ($optionId !== '') {
        $matched = array_values(array_filter($resources, fn($r) => !empty($r['enabled']) && (string)($r['target_option_id'] ?? '') === $optionId));
    } else {
        $matched = array_values(array_filter($resources, fn($r) => !empty($r['enabled']) && empty($r['target_option_id']) && (($r['target'] ?? 'all') === 'all' || ($r['target'] ?? '') === $target)));
    }
    if (count($matched) === 0) return '';
    $out = $optionId !== '' ? '<div style="margin-top:10px">' : '<div style="margin-top:14px"><div class="sub" style="color:var(--amb);font-weight:800;margin-bottom:8px">RESOURCES (' . count($matched) . ')</div>';
    foreach ($matched as $res) {
        $rtype = (string)($res['type'] ?? 'code');
        $raw = trim((string)($res['code'] ?? ''));
        $badge = $rtype === 'unity_csharp' ? 'UNITY · C#' : ($rtype === 'maui_csharp' ? '.NET MAUI · C#' : ($rtype === 'java' ? 'JAVA SOURCE' : strtoupper(str_replace('_', ' ', $rtype))));
        $out .= '<div class="card" style="border-color:rgba(239,68,68,.4);margin-bottom:8px;padding:12px">';
        $out .= '<div class="row" style="margin-bottom:6px;flex-wrap:wrap;gap:6px"><strong>' . h((string)($res['name'] ?? 'Resource')) . '</strong><span class="tag SAFE">' . h($badge) . '</span></div>';
        if (!empty($res['description'])) $out .= '<p class="muted" style="margin:0 0 8px">' . h((string)$res['description']) . '</p>';
        if ($rtype === 'json') {
            $dec = json_decode($raw, true);
            if (json_last_error() === JSON_ERROR_NONE && is_array($dec)) {
                $out .= '<table><tbody>';
                foreach ($dec as $jk => $jv) {
                    $val = is_array($jv) ? (json_encode($jv) ?: '') : (string)$jv;
                    $out .= '<tr><th style="font-family:monospace">' . h((string)$jk) . '</th><td style="font-family:monospace;color:var(--amb)">' . h($val) . '</td></tr>';
                }
                $out .= '</tbody></table>';
            } else {
                $out .= '<div class="alert err">Invalid JSON syntax.</div>';
            }
        } elseif ($rtype === 'image') {
            $img = safeImageUrlPhp($raw);
            if ($img) $out .= '<img src="' . h($img) . '" alt="' . h((string)($res['name'] ?? 'Resource')) . '" style="max-width:100%;max-height:240px;border-radius:12px;display:block;margin-bottom:8px">';
            else $out .= '<div class="alert err">Use a valid https:// image URL or base64 image.</div>';
        } elseif ($rtype === 'link') {
            $lnk = safeHttpUrlPhp($raw);
            if ($lnk) $out .= '<a href="' . h($lnk) . '" target="_blank" rel="noopener noreferrer" class="btn" style="display:inline-block;width:auto;padding:8px 14px;font-size:12px;text-decoration:none">Open Resource</a>';
            else $out .= '<div class="alert err">Only http:// and https:// links are allowed.</div>';
        } else {
            $preColor = $rtype === 'unity_csharp' ? 'color:#7dd3fc;' : ($rtype === 'maui_csharp' ? 'color:#c4b5fd;' : ($rtype === 'java' ? 'color:#6ee7b7;' : ''));
            $out .= '<pre style="margin:0 0 8px;white-space:pre-wrap;word-break:break-all;font-family:monospace;font-size:11px;max-height:140px;overflow:auto;padding:10px;border-radius:12px;background:rgba(0,0,0,.32);' . $preColor . '">' . h($raw) . '</pre>';
        }
        $out .= '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">';
        if ($rtype === 'config_uri') {
            $lines = array_values(array_filter(array_map('trim', preg_split('/\R/', $raw) ?: [])));
            foreach ($lines as $ln) {
                if (preg_match('/^(vless|vmess|trojan|ss|wg|ovpn|https?):\/\//i', $ln)) {
                    if ($clientApp === 'WireBox') $imp = 'wirebox://add/' . $ln;
                    elseif ($clientApp === 'v2rayNG') $imp = 'v2rayng://install-config?url=' . rawurlencode($ln);
                    elseif ($clientApp === 'NekoBox') $imp = 'sn://subscription?url=' . rawurlencode($ln);
                    else $imp = str_replace('{URI}', $ln, $settings['happ_scheme'] ?: 'happ://add/{URI}');
                    $out .= '<a href="' . h($imp) . '" class="btn" style="width:auto;padding:7px 12px;font-size:12px;text-decoration:none">Open in ' . h($clientApp) . '</a>';
                    break;
                }
            }
        }
        if (in_array($rtype, ['config_uri', 'unity_csharp', 'maui_csharp', 'java', 'json', 'code'], true)) {
            $out .= '<button type="button" class="btn-ghost" style="padding:7px 12px;font-size:12px" data-copy="' . h($raw) . '" onclick="tamilanCopy(this.dataset.copy,this)">Copy</button>';
            $out .= '<a href="?dl_res=' . rawurlencode((string)($res['id'] ?? '')) . '" class="btn-ghost" style="padding:7px 12px;font-size:12px">Download</a>';
        }
        $out .= '</div></div>';
    }
    $out .= '</div>';
    return $out;
}

// Real Happ / Xray / Multi-VPN subscription endpoint: ?sub=ACCESS_KEY
// Returns base64 node list + Subscription-Userinfo expiry timer header
if (isset($_GET['sub']) && trim((string)$_GET['sub']) !== '') {
    $subKeyInput = strtoupper(trim((string)$_GET['sub']));
    $matchedKey = null;
    $matchedIdx = null;
    foreach ($store['keys'] as $i => $k) {
        if (strtoupper(trim((string)$k['key'])) === $subKeyInput) {
            $matchedKey = $k;
            $matchedIdx = $i;
            break;
        }
    }
    $title = ($settings['brand_primary'] ?? 'TAMILAN') . ' ' . ($settings['brand_accent'] ?? 'PRO');
    $baseUrl = detectBaseUrl($isHttps);
    if (!$matchedKey || ($matchedKey['state'] ?? '') !== 'active' || ($matchedKey['expires_at'] !== null && (int)$matchedKey['expires_at'] <= time())) {
        $offAnnounce = '⛔ Subscription is inactive — reconnect or contact support.';
        $offNode = 'vless://00000000-0000-0000-0000-000000000000@127.0.0.1:443?encryption=none&type=tcp#' . rawurlencode($title . ' OFF');
        header('Content-Type: text/plain; charset=UTF-8');
        header('Cache-Control: no-store, no-cache, must-revalidate');
        header('Profile-Title: base64:' . base64_encode($title));
        header('Profile-Update-Interval: 1');
        header('Profile-Web-Page-Url: ' . $baseUrl);
        header('Announce: base64:' . base64_encode($offAnnounce));
        header('Subscription-Userinfo: upload=0; download=0; total=0; expire=' . (time() - 60));
        header('Content-Disposition: inline; filename="tamilan-pro.txt"');
        echo base64_encode($offNode);
        exit;
    }
    if (empty($matchedKey['connected_at'])) {
        $store['keys'][$matchedIdx]['connected_at'] = time();
        $matchedKey['connected_at'] = $store['keys'][$matchedIdx]['connected_at'];
        saveStore($store);
    }
    $expireTs = $matchedKey['expires_at'] !== null ? (int)$matchedKey['expires_at'] : 0;
    $title = ($settings['brand_primary'] ?? 'TAMILAN') . ' ' . ($settings['brand_accent'] ?? 'PRO');
    if ($expireTs > 0) {
        $remS = max(0, $expireTs - time());
        $rDays = intdiv($remS, 86400);
        $rHrs = intdiv($remS % 86400, 3600);
        $rMins = intdiv($remS % 3600, 60);
        $remText = $rDays > 0 ? sprintf('%dd %02dh %02dm', $rDays, $rHrs, $rMins) : sprintf('%02d:%02d:%02d', $rHrs, $rMins, $remS % 60);
        $announce = '⏱ ' . $remText . ' left · Exp: ' . date('d.m.Y H:i', $expireTs) . ' · Autoupdate 1h';
    } else {
        $announce = '✅ ' . $title . ' Active · Lifetime · Autoupdate 1h · v' . ($settings['update_version'] ?? '2.0');
    }
    $realLines = [];
    foreach ([trim((string)($matchedKey['custom_happ_link'] ?? '')), trim((string)($settings['custom_happ_link'] ?? ''))] as $srcBlob) {
        if ($srcBlob === '') continue;
        foreach (preg_split('/\R/', $srcBlob) ?: [] as $sl) {
            $sl = trim($sl);
            if ($sl !== '' && preg_match('/^(vless|vmess|trojan|ss|ssr|hysteria|hysteria2|hy2|tuic|wg|ovpn):\/\//i', $sl)) {
                $realLines[] = $sl;
            }
        }
    }
    foreach ($store['servers'] as $srv) {
        if (($srv['status'] ?? 'online') === 'online' && preg_match('/^(vless|vmess|trojan|ss|ssr|hysteria|hysteria2|hy2|tuic|wg|ovpn):\/\//i', trim((string)($srv['endpoint'] ?? '')))) {
            $realLines[] = trim((string)$srv['endpoint']);
        }
    }
    foreach ($store['resources'] as $res) {
        if (!empty($res['enabled']) && ($res['type'] ?? '') === 'config_uri' && !empty($res['code'])) {
            $rLines = preg_split('/\R/', trim((string)$res['code'])) ?: [];
            foreach ($rLines as $rLine) {
                $rLine = trim($rLine);
                if ($rLine !== '' && preg_match('/^(vless|vmess|trojan|ss|ssr|hysteria|hysteria2|hy2|tuic|wg|ovpn):\/\//i', $rLine)) {
                    $realLines[] = $rLine;
                }
            }
        }
    }
    $lines = array_values(array_unique($realLines));
    $baseUrl = detectBaseUrl($isHttps);
    header('Cache-Control: no-store, no-cache, must-revalidate');
    header('Profile-Title: base64:' . base64_encode($title));
    header('Profile-Update-Interval: 1');
    header('Profile-Web-Page-Url: ' . $baseUrl);
    header('Support-Url: ' . $baseUrl);
    header('Announce: base64:' . base64_encode('✅ ' . $title . ' Active · ' . $announce));
    // total=0 makes Happ display "0B/∞" and expire=<unix> renders the live expiry timer
    header('Subscription-Userinfo: upload=0; download=0; total=0; expire=' . $expireTs);

    if (count($lines) > 0) {
        header('Content-Type: text/plain; charset=UTF-8');
        header('Content-Disposition: inline; filename="tamilan-pro.txt"');
        echo base64_encode(implode("
", $lines));
        exit;
    }

    // Built-in real Cloudflare WARP WireGuard provisioning (cached in store, zero 16MB GeoIP download)
    $warp = $store['settings']['warp_account'] ?? null;
    if (!is_array($warp) || empty($warp['private_key']) || empty($warp['peer_public_key'])) {
        if (function_exists('sodium_crypto_box_keypair')) {
            try {
                $kp = sodium_crypto_box_keypair();
                $privBin = sodium_crypto_box_secretkey($kp);
                $pubBin = sodium_crypto_box_publickey($kp);
                $privB64 = base64_encode($privBin);
                $pubB64 = base64_encode($pubBin);
                $payload = json_encode([
                    'key' => $pubB64,
                    'install_id' => '',
                    'fcm_token' => '',
                    'tos' => gmdate('Y-m-d\TH:i:s.000\Z'),
                    'model' => 'Android',
                    'type' => 'Android',
                    'locale' => 'en_US',
                ]);
                $ctx = stream_context_create([
                    'http' => [
                        'method' => 'POST',
                        'header' => "Content-Type: application/json
User-Agent: okhttp/3.12.1
CF-Client-Version: a-6.11-2223
",
                        'content' => $payload,
                        'timeout' => 6,
                    ],
                ]);
                $rawResp = @file_get_contents('https://api.cloudflareclient.com/v0a2158/reg', false, $ctx);
                if (is_string($rawResp)) {
                    $decoded = json_decode($rawResp, true);
                    $peerPub = (string)($decoded['config']['peers'][0]['public_key'] ?? '');
                    $v4 = (string)($decoded['config']['interface']['addresses']['v4'] ?? '');
                    $v6 = (string)($decoded['config']['interface']['addresses']['v6'] ?? '');
                    $cid = (string)($decoded['config']['client_id'] ?? '');
                    if ($peerPub !== '' && $v4 !== '' && $v6 !== '') {
                        $cidBytes = $cid !== '' ? array_values(unpack('C*', base64_decode($cid))) : [0, 0, 0];
                        $reserved = implode(',', array_slice($cidBytes, 0, 3));
                        $warp = [
                            'private_key' => $privB64,
                            'peer_public_key' => $peerPub,
                            'v4' => $v4,
                            'v6' => $v6,
                            'reserved' => $reserved,
                        ];
                        $store['settings']['warp_account'] = $warp;
                        saveStore($store);
                    }
                }
            } catch (Throwable $e) {
                $warp = null;
            }
        }
    }

    $warpEps = ['engage.cloudflareclient.com:2408', '162.159.192.1:500', '162.159.193.1:4500'];
    $outLines = [];
    if (is_array($warp) && !empty($warp['private_key']) && !empty($warp['peer_public_key'])) {
        $idx = 0;
        foreach ($store['servers'] as $srv) {
            if (($srv['status'] ?? 'online') !== 'online') continue;
            if ($idx >= 3) break;
            $ep = $warpEps[$idx % count($warpEps)];
            $lbl = rawurlencode($title . ' · ' . (string)($srv['name'] ?? 'Server'));
            $cleanRes = preg_replace('/[^0-9,]/', '', (string)($warp['reserved'] ?? '0,0,0')) ?: '0,0,0';
            $outLines[] = 'wireguard://' . rawurlencode((string)$warp['private_key'])
                . '@' . $ep
                . '?publickey=' . rawurlencode((string)$warp['peer_public_key'])
                . '&address=' . (string)$warp['v4'] . '/32'
                . '&reserved=' . $cleanRes
                . '&mtu=1280#' . $lbl;
            $idx++;
        }
    }
    if (count($outLines) === 0) {
        foreach ($store['servers'] as $srv) {
            if (($srv['status'] ?? 'online') === 'online') {
                $outLines[] = buildCleanNodeUri($srv, $matchedKey, $settings);
            }
        }
    }
    header('Content-Type: text/plain; charset=UTF-8');
    header('Content-Disposition: inline; filename="tamilan-pro.txt"');
    echo base64_encode(implode("
", $outLines));
    exit;
}

$flash = '';
$error = '';
$view = 'admin';
$tab = (string)($_GET['tab'] ?? 'functions');
if (!in_array($tab, ['functions', 'skin', 'install', 'guide', 'user'], true)) {
    $tab = 'functions';
}

$aimPresets = [
    'head' => ['label' => 'Head', 'pct' => 100],
    'neck' => ['label' => 'Neck', 'pct' => 90],
    'shoulder' => ['label' => 'Shoulder', 'pct' => 73],
    'upper_chest' => ['label' => 'Upper Chest', 'pct' => 50],
    'lower_chest' => ['label' => 'Lower Chest', 'pct' => 30],
    'pelvis' => ['label' => 'Pelvis', 'pct' => 0],
];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verifyCsrf();
    $action = (string)($_POST['action'] ?? '');

    if (false) {
        // route anchor

    } elseif ($action === 'admin_login') {
        $u = trim((string)($_POST['username'] ?? ''));
        $p = (string)($_POST['password'] ?? '');
        if (hash_equals($settings['admin_user'], $u) && password_verify($p, $settings['admin_pass_hash'])) {
            session_regenerate_id(true);
            $_SESSION['is_admin'] = true;
            setPersistentAdminCookie($settings['admin_user'], $settings['admin_pass_hash'], $sessionSecret, $isHttps);
            header('Location: ?view=admin');
            exit;
        }
        $error = 'Invalid admin credentials.';
        $view = 'admin';
    } elseif ($action === 'admin_logout') {
        unset($_SESSION['is_admin']);
        clearPersistentAdminCookie($isHttps);
        header('Location: ?view=admin');
        exit;
    } elseif (!empty($_SESSION['is_admin'])) {
        if ($action === 'create_key') {
            $prefix = strtoupper(preg_replace('/[^A-Z0-9]/i', '', (string)($_POST['prefix'] ?? 'TAMILAN')) ?: 'TAMILAN');
            $days = max(0, (int)($_POST['days'] ?? 30));
            $qty = max(1, min(200, (int)($_POST['qty'] ?? 1)));
            $rawLimit = trim((string)($_POST['max_devices'] ?? '10'));
            $maxDev = ($rawLimit === '' || (int)$rawLimit <= 0) ? null : (int)$rawLimit;
            $firstCode = '';
            for ($qi = 0; $qi < $qty; $qi++) {
                $code = $prefix . '-' . strtoupper(bin2hex(random_bytes(2))) . '-' . strtoupper(bin2hex(random_bytes(2)));
                if ($firstCode === '') $firstCode = $code;
                array_unshift($store['keys'], [
                    'id' => 'key_' . bin2hex(random_bytes(4)),
                    'key' => $code,
                    'plan' => trim((string)($_POST['plan'] ?? 'TAMILAN Ultimate')),
                    'platform' => trim((string)($_POST['platform'] ?? 'iOS & Android')),
                    'state' => 'active',
                    'created_at' => time(),
                    'expires_at' => $days > 0 ? time() + ($days * 86400) : null,
                    'max_devices' => $maxDev,
                    'bound_devices' => [],
                    'bound_device' => null,
                    'bound_label' => null,
                    'bound_at' => null,
                    'last_login' => null,
                    'connected_at' => null,
                    'aimbot_preset' => 'neck',
                    'aimbot_pct' => 90,
                    'headshot_rate' => 100,
                    'device_os' => 'Android',
                    'client_app' => 'Happ',
                    'custom_happ_link' => '',
                    'selected_server' => $store['servers'][0]['id'] ?? '',
                    'happ_installed' => false,
                    'note' => trim((string)($_POST['note'] ?? '')),
                    'option_overrides' => [],
                ]);
            }
            saveStore($store);
            $limitDesc = $maxDev === null ? 'Unlimited users' : ($maxDev . ' users');
            $flash = $qty === 1 ? "Created key: {$firstCode} ({$limitDesc})" : "Created {$qty} keys ({$limitDesc})";
            $view = 'admin';
        } elseif ($action === 'reset_device') {
            $kid = (string)($_POST['key_id'] ?? '');
            foreach ($store['keys'] as $i => $k) {
                if ($k['id'] === $kid) {
                    $store['keys'][$i]['bound_devices'] = [];
                    $store['keys'][$i]['bound_device'] = null;
                    $store['keys'][$i]['bound_at'] = null;
                    $flash = 'Device slots cleared.';
                    break;
                }
            }
            saveStore($store);
            $view = 'admin';
        } elseif ($action === 'toggle_opt_default') {
            $oid = (string)($_POST['option_id'] ?? '');
            foreach ($store['options'] as $i => $o) {
                if ($o['id'] === $oid) {
                    $store['options'][$i]['default_enabled'] = !$o['default_enabled'];
                    $flash = 'Updated default state for ' . $o['name'];
                    break;
                }
            }
            saveStore($store);
            $view = 'admin';
        } elseif ($action === 'delete_key') {
            $kid = (string)($_POST['key_id'] ?? '');
            $store['keys'] = array_values(array_filter($store['keys'], fn($k) => $k['id'] !== $kid));
            saveStore($store);
            $flash = 'Deleted access key.';
            $view = 'admin';
        } elseif ($action === 'add_option') {
            $oName = trim((string)($_POST['opt_name'] ?? ''));
            if ($oName !== '') {
                $slug = strtolower(trim((string)preg_replace('/[^a-zA-Z0-9]+/', '_', $oName), '_')) ?: 'custom_opt';
                $store['options'][] = [
                    'id' => 'opt_' . bin2hex(random_bytes(4)),
                    'key' => substr($slug, 0, 24),
                    'name' => $oName,
                    'description' => trim((string)($_POST['opt_desc'] ?? '')) ?: 'Custom module added by Admin.',
                    'category' => trim((string)($_POST['opt_category'] ?? 'Aim')),
                    'risk_tag' => trim((string)($_POST['opt_risk_tag'] ?? 'SAFE')),
                    'featured' => '',
                    'default_enabled' => isset($_POST['opt_default_on']),
                    'admin_locked' => isset($_POST['opt_locked']),
                    'script_code' => trim((string)($_POST['opt_script_code'] ?? '')),
                    'script_file_name' => trim((string)($_POST['opt_file_name'] ?? '')),
                ];
                $store['settings']['updated_at'] = time();
                saveStore($store);
                $settings = $store['settings'];
                $flash = "Added script/option: {$oName} (auto-synced to all users)";
            }
            $view = 'admin';
        } elseif ($action === 'update_option_code') {
            $oid = (string)($_POST['option_id'] ?? '');
            $code = trim((string)($_POST['opt_script_code'] ?? ''));
            $fileName = trim((string)($_POST['opt_file_name'] ?? ''));
            $ptrKey = trim((string)($_POST['opt_pointer_key'] ?? ''));
            $allowedPtrs = ['head', 'neck', 'shoulder', 'upper_chest', 'lower_chest', 'pelvis'];
            foreach ($store['options'] as $i => $o) {
                if ($o['id'] === $oid) {
                    if ($ptrKey !== '' && in_array($ptrKey, $allowedPtrs, true)) {
                        if (!isset($store['options'][$i]['pointer_codes']) || !is_array($store['options'][$i]['pointer_codes'])) {
                            $store['options'][$i]['pointer_codes'] = [];
                        }
                        if ($code !== '') {
                            $store['options'][$i]['pointer_codes'][$ptrKey] = ['file_name' => $fileName, 'code' => $code];
                        } else {
                            unset($store['options'][$i]['pointer_codes'][$ptrKey]);
                        }
                        $flash = 'Saved source code for ' . $ptrKey . ' pointer — auto-updated live!';
                    } else {
                        $store['options'][$i]['script_code'] = $code;
                        $store['options'][$i]['script_file_name'] = $fileName;
                        $flash = 'Saved file/code for ' . $o['name'] . ' — auto-updated live!';
                    }
                    $store['settings']['updated_at'] = time();
                    saveStore($store);
                    $settings = $store['settings'];
                    break;
                }
            }
            $view = 'admin';
        } elseif ($action === 'delete_option') {
            $oid = (string)($_POST['option_id'] ?? '');
            $store['options'] = array_values(array_filter($store['options'], fn($o) => $o['id'] !== $oid));
            $store['settings']['updated_at'] = time();
            saveStore($store);
            $settings = $store['settings'];
            $flash = 'Deleted console option.';
            $view = 'admin';
        } elseif ($action === 'add_resource') {
            $rName = trim((string)($_POST['res_name'] ?? ''));
            $rCode = trim((string)($_POST['res_code'] ?? ''));
            if ($rName !== '' && $rCode !== '') {
                $rType = in_array($_POST['res_type'] ?? 'config_uri', ['config_uri', 'unity_csharp', 'maui_csharp', 'java', 'json', 'code', 'link', 'image'], true) ? $_POST['res_type'] : 'config_uri';
                $rTarget = in_array($_POST['res_target'] ?? 'all', ['all', 'functions', 'skin', 'install', 'guide'], true) ? $_POST['res_target'] : 'all';
                $rOptId = trim((string)($_POST['res_option_id'] ?? ''));
                $defaultExt = ($rType === 'unity_csharp' || $rType === 'maui_csharp') ? 'cs' : ($rType === 'java' ? 'java' : '');
                array_unshift($store['resources'], [
                    'id' => 'res_' . bin2hex(random_bytes(4)),
                    'name' => $rName,
                    'description' => trim((string)($_POST['res_desc'] ?? '')),
                    'type' => $rType,
                    'target' => $rTarget,
                    'target_option_id' => $rOptId,
                    'code' => $rCode,
                    'file_ext' => trim((string)($_POST['res_ext'] ?? '')) ?: $defaultExt,
                    'enabled' => isset($_POST['res_enabled']),
                    'created_at' => time(),
                ]);
                $store['settings']['updated_at'] = time();
                saveStore($store);
                $settings = $store['settings'];
                $flash = "Saved resource: {$rName} (auto-synced live)";
            }
            $view = 'admin';
        } elseif ($action === 'toggle_resource') {
            $rid = (string)($_POST['resource_id'] ?? '');
            foreach ($store['resources'] as $i => $r) {
                if ($r['id'] === $rid) {
                    $store['resources'][$i]['enabled'] = empty($r['enabled']);
                    $store['settings']['updated_at'] = time();
                    saveStore($store);
                    $settings = $store['settings'];
                    $flash = 'Toggled resource ' . $r['name'];
                    break;
                }
            }
            $view = 'admin';
        } elseif ($action === 'delete_resource') {
            $rid = (string)($_POST['resource_id'] ?? '');
            $store['resources'] = array_values(array_filter($store['resources'], fn($r) => $r['id'] !== $rid));
            $store['settings']['updated_at'] = time();
            saveStore($store);
            $settings = $store['settings'];
            $flash = 'Deleted resource.';
            $view = 'admin';
        } elseif ($action === 'add_server') {
            $sName = trim((string)($_POST['srv_name'] ?? ''));
            $sEndpoint = trim((string)($_POST['srv_endpoint'] ?? ''));
            if ($sName !== '' && $sEndpoint !== '') {
                $sRegion = trim((string)($_POST['srv_region'] ?? 'Global'));
                $sFlag = preg_match('/sris*lanka|colombo|dialog/i', $sName . ' ' . $sRegion) ? 'LK'
                    : (preg_match('/india|chennai|mumbai/i', $sName . ' ' . $sRegion) ? 'IN'
                    : (preg_match('/singapore/i', $sName . ' ' . $sRegion) ? 'SG' : 'DE'));
                $store['servers'][] = [
                    'id' => 'srv_' . bin2hex(random_bytes(3)),
                    'name' => $sName,
                    'region' => $sRegion,
                    'flag' => $sFlag,
                    'endpoint' => $sEndpoint,
                    'protocol' => trim((string)($_POST['srv_protocol'] ?? 'VLESS')),
                    'latency' => max(1, (int)($_POST['srv_latency'] ?? 18)),
                    'load' => 20,
                    'status' => 'online',
                    'recommended' => false,
                ];
                $store['settings']['updated_at'] = time();
                saveStore($store);
                $settings = $store['settings'];
                $flash = "Added server node: {$sName} (auto-synced to all users)";
            }
            $view = 'admin';
        } elseif ($action === 'delete_server') {
            $sid = (string)($_POST['server_id'] ?? '');
            $store['servers'] = array_values(array_filter($store['servers'], fn($s) => $s['id'] !== $sid));
            $store['settings']['updated_at'] = time();
            saveStore($store);
            $settings = $store['settings'];
            $flash = 'Deleted server node.';
            $view = 'admin';
        } elseif ($action === 'publish_update') {
            $store['settings']['update_version'] = trim((string)($_POST['update_version'] ?? '2.1')) ?: '2.1';
            $store['settings']['update_title'] = trim((string)($_POST['update_title'] ?? 'Live Update')) ?: 'Live Update';
            $store['settings']['update_note'] = trim((string)($_POST['update_note'] ?? ''));
            $store['settings']['update_code'] = trim((string)($_POST['update_code'] ?? ''));
            $store['settings']['updated_at'] = time();
            saveStore($store);
            $settings = $store['settings'];
            $flash = 'Published live auto-update v' . $settings['update_version'] . '!';
            $view = 'admin';
        } elseif ($action === 'save_settings') {
            $store['settings']['brand_primary'] = trim((string)($_POST['brand_primary'] ?? $settings['brand_primary']));
            $store['settings']['brand_accent'] = trim((string)($_POST['brand_accent'] ?? $settings['brand_accent']));
            $store['settings']['custom_happ_link'] = trim((string)($_POST['custom_happ_link'] ?? ($settings['custom_happ_link'] ?? '')));
            $store['settings']['enforce_device_lock'] = isset($_POST['enforce_device_lock']);
            $newPass = trim((string)($_POST['new_admin_password'] ?? ''));
            if ($newPass !== '') {
                $store['settings']['admin_pass_hash'] = password_hash($newPass, PASSWORD_DEFAULT);
            }
            $store['settings']['updated_at'] = time();
            saveStore($store);
            $settings = $store['settings'];
            setPersistentAdminCookie($settings['admin_user'], $settings['admin_pass_hash'], $sessionSecret, $isHttps);
            $flash = 'Settings saved.';
            $view = 'admin';
        }
    }
}

$activeUser = null;
if (!empty($_SESSION['user_key_id'])) {
    foreach ($store['keys'] as $k) {
        if ($k['id'] === $_SESSION['user_key_id']) { $activeUser = $k; break; }
    }
}
if ($view === 'console' && !$activeUser) { $view = 'login'; }
$isAdmin = !empty($_SESSION['is_admin']);
$csrf = getCsrfToken();
$brandLogoSvg = '<svg viewBox="0 0 64 64" width="36" height="36" style="display:block;flex-shrink:0;border-radius:50%;box-shadow:0 0 14px rgba(239,68,68,.35)" fill="none" aria-hidden="true">'
    . '<defs>'
    . '<linearGradient id="trRing" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FBBF24"/><stop offset="48%" stop-color="#EF4444"/><stop offset="100%" stop-color="#B91C1C"/></linearGradient>'
    . '<radialGradient id="trCore" cx="32" cy="24" r="34" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#3B0D14"/><stop offset="65%" stop-color="#1B090D"/><stop offset="100%" stop-color="#0E0608"/></radialGradient>'
    . '<linearGradient id="trLet" x1="20" y1="18" x2="44" y2="48" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FEF08A"/><stop offset="45%" stop-color="#FBBF24"/><stop offset="100%" stop-color="#F97316"/></linearGradient>'
    . '</defs>'
    . '<circle cx="32" cy="32" r="30.5" fill="url(#trCore)" stroke="url(#trRing)" stroke-width="2.8"/>'
    . '<circle cx="32" cy="32" r="25" stroke="#EF4444" stroke-opacity="0.32" stroke-width="1.1"/>'
    . '<path d="M17.5 19.5H46.5L43.2 26.2H35.6V43.5L32 47L28.4 43.5V26.2H20.8L17.5 19.5Z" fill="url(#trLet)"/>'
    . '<path d="M21 21.5H43" stroke="#FFFBEB" stroke-opacity="0.6" stroke-width="1.3" stroke-linecap="round"/>'
    . '</svg>';
?>
<!doctype html>
<html lang="en" class="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#08070a">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<title><?= h($settings['brand_primary'] . ' ' . $settings['brand_accent']) ?> — Console</title>
<style>
:root{--bg:#08070a;--card:#120f14;--line:#2a2026;--text:#f5f5f7;--muted:#a1a1aa;--r1:#f97316;--r2:#ef4444;--r3:#dc2626;--amb:#fbbf24}
html.light{--bg:#f4f1f2;--card:#ffffff;--line:#e4dde0;--text:#18181b;--muted:#52525b}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{overscroll-behavior-y:contain;-webkit-text-size-adjust:100%;overflow-x:clip}
body{margin:0;background:var(--bg);color:var(--text);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;min-height:100dvh}
button,a,input,select,textarea{touch-action:manipulation}
.wrap{max-width:740px;margin:0 auto;padding:16px 14px 110px}
.top{position:sticky;top:0;z-index:20;background:rgba(11,9,13,.94);backdrop-filter:blur(12px);border-bottom:2px solid var(--r2)}
html.light .top{background:rgba(255,255,255,.94)}
.top-in{max-width:740px;margin:0 auto;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px}
.brand{font-weight:800;letter-spacing:.06em;font-size:15px}
.brand span{color:var(--amb)}
html.light .brand span{color:var(--r3)}
.sub{font-size:10px;letter-spacing:.16em;color:var(--muted);text-transform:uppercase}
.pill{border:1px solid rgba(239,68,68,.4);border-radius:999px;padding:7px 12px;font-size:11px;font-weight:700;color:var(--amb);text-decoration:none;white-space:nowrap}
.card{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:16px;margin-bottom:14px}
.card.on{border-color:rgba(239,68,68,.55);background:linear-gradient(180deg,rgba(220,38,38,.14),var(--card))}
.btn{background:linear-gradient(95deg,var(--r1),var(--r2),var(--r3));color:#fff;border:0;border-radius:14px;padding:12px 16px;font-weight:800;font-size:14px;cursor:pointer;width:100%}
.btn-ghost{background:transparent;color:var(--text);border:1px solid var(--line);border-radius:14px;padding:11px 14px;font-weight:700;font-size:13px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center}
input,select,textarea{width:100%;padding:12px 14px;border-radius:14px;border:1px solid var(--line);background:rgba(0,0,0,.22);color:var(--text);font-size:14px;font-family:inherit}
textarea{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;min-height:80px;resize:vertical}
html.light input,html.light select,html.light textarea{background:#f9fafb}
.grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
@media(max-width:350px){.grid2{grid-template-columns:1fr}}
.sw{height:30px;width:54px;border-radius:999px;border:1px solid var(--line);background:#27272a;position:relative;cursor:pointer;flex-shrink:0;transition:transform .12s ease,background .2s ease,border-color .2s ease,box-shadow .2s ease}
.sw:active:not(:disabled){transform:scale(.94)}
.sw.on{background:linear-gradient(90deg,var(--amb),var(--r2),var(--r3));border-color:rgba(255,255,255,.35);box-shadow:0 0 14px rgba(239,68,68,.45)}
.sw::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:.18s}
.sw.on::after{left:27px}
.bnav{position:fixed;left:0;right:0;bottom:0;z-index:30;padding:8px 10px max(10px,env(safe-area-inset-bottom));pointer-events:none}
.bnav-in{pointer-events:auto;max-width:560px;margin:0 auto;background:var(--card);border:1px solid var(--line);border-radius:24px;display:grid;grid-template-columns:repeat(5,1fr);align-items:end;padding:6px;box-shadow:0 16px 40px rgba(0,0,0,.55)}
.bnav a{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);text-decoration:none;padding:8px 4px;border-radius:14px}
.bnav a.act{background:rgba(239,68,68,.16);color:var(--amb)}
.fab{width:54px;height:54px;margin:-28px auto 2px;border-radius:50%;background:linear-gradient(155deg,var(--r1),var(--r2),var(--r3));color:#fff!important;justify-content:center!important;border:2px solid var(--amb);box-shadow:0 10px 24px rgba(220,38,38,.5)}
.tag{font-size:9px;font-weight:800;padding:2px 7px;border-radius:999px;letter-spacing:.06em;text-transform:uppercase;display:inline-block}
.SAFE{background:rgba(16,185,129,.16);color:#34d399}
.RISK{background:rgba(239,68,68,.18);color:#f87171}
.UNDER-TESTING{background:rgba(245,158,11,.18);color:#fbbf24}
.muted{color:var(--muted);font-size:12px}
.row{display:flex;align-items:center;justify-content:space-between;gap:10px}
.alert{padding:11px 14px;border-radius:14px;margin-bottom:14px;font-size:13px;font-weight:600}
.alert.err{background:rgba(239,68,68,.14);border:1px solid rgba(239,68,68,.4);color:#fca5a5}
.alert.ok{background:rgba(16,185,129,.14);border:1px solid rgba(16,185,129,.4);color:#6ee7b7}
.status-box{margin-top:14px;padding:14px;border-radius:16px;background:rgba(16,185,129,.1);border:1px solid rgba(16,185,129,.38);font-size:12px}
.status-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:4px 0}
.status-row span{color:var(--muted);font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:11px}
.status-row strong{color:#34d399;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fallback-box{margin-top:12px;padding:14px;border-radius:16px;background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.45)}
.fallback-box h3{margin:0 0 6px;font-size:14px;color:#fbbf24}
.fallback-box p{margin:0 0 12px;font-size:12px;line-height:1.5;color:var(--muted)}
.btn-amber{background:rgba(245,158,11,.12);color:#fbbf24;border:1px solid rgba(245,158,11,.55);border-radius:12px;padding:10px 12px;font-weight:800;font-size:12px;text-decoration:none;display:flex;align-items:center;justify-content:center}
.brand-wrap{display:flex;align-items:center;gap:10px;min-width:0}
table{width:100%;border-collapse:collapse;font-size:12px}
th,td{padding:10px 6px;border-bottom:1px solid var(--line);text-align:left}
</style>
</head>
<body>
<?php if (false): ?>

<?php elseif ($view === 'admin' && !$isAdmin): ?>
  <div class="wrap" style="max-width:440px;padding-top:64px">
    <div class="card" style="border-top:3px solid var(--r2);padding:26px">
      <div class="brand-wrap">
        <?= $brandLogoSvg ?>
        <div class="brand" style="font-size:20px"><?= h($settings['brand_primary']) ?> <span>ADMIN</span></div>
      </div>
      <h1 style="margin:16px 0 8px;font-size:24px">Admin Control Sign In</h1>
      <?php if ($error): ?><div class="alert err"><?= h($error) ?></div><?php endif; ?>
      <form method="post">
        <input type="hidden" name="csrf_token" value="<?= h($csrf) ?>">
        <input type="hidden" name="action" value="admin_login">
        <input type="text" name="username" placeholder="Enter admin username" autocomplete="username" style="margin-bottom:10px">
        <input type="password" name="password" placeholder="Enter admin password" autocomplete="current-password" style="margin-bottom:14px">
        <button class="btn" type="submit">Open Admin Control</button>
      </form>
      <p class="muted" style="margin-top:14px;text-align:center">Dedicated Admin Website · Separate from Customer Portal</p>
    </div>
  </div>

<?php elseif ($view === 'admin' && $isAdmin): ?>
  <header class="top">
    <div class="top-in">
      <div><div class="brand"><?= h($settings['brand_primary']) ?> <span>ADMIN</span></div><div class="sub">Control Panel</div></div>
      <form method="post"><input type="hidden" name="csrf_token" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="admin_logout"><button class="btn-ghost" type="submit" style="padding:7px 12px;font-size:12px">Sign out</button></form>
    </div>
  </header>
  <main class="wrap">
    <?php if ($flash): ?><div class="alert ok"><?= h($flash) ?></div><?php endif; ?>
    <?php if ($usingTempStore): ?><div class="alert err">Note: Directory is read-only — using temporary storage. Set folder permissions to 755/775 for permanent saving.</div><?php endif; ?>
    <div class="card" style="border-color:rgba(16,185,129,.45)">
      <h2 style="margin:0 0 8px">Live Auto-Update Publisher</h2>
      <p class="muted" style="margin:0 0 12px">Publish a new version or config code. Open customer consoles auto-update without closing or logging out.</p>
      <form method="post" class="grid2">
        <input type="hidden" name="csrf_token" value="<?= h($csrf) ?>">
        <input type="hidden" name="action" value="publish_update">
        <input type="text" name="update_version" value="<?= h((string)($settings['update_version'] ?? '2.1')) ?>" placeholder="Version (e.g. 2.1)">
        <input type="text" name="update_title" value="<?= h((string)($settings['update_title'] ?? '')) ?>" placeholder="Update title">
        <input type="text" name="update_note" value="<?= h((string)($settings['update_note'] ?? '')) ?>" placeholder="Update note shown to customers" style="grid-column:1/-1">
        <textarea name="update_code" placeholder="Paste updated vless:// URI or config code here (auto-added to ?sub=)" style="grid-column:1/-1"><?= h((string)($settings['update_code'] ?? '')) ?></textarea>
        <button class="btn" type="submit" style="grid-column:1/-1;background:linear-gradient(95deg,#10b981,#059669)">Publish Live Update</button>
      </form>
    </div>
    <div class="card">
      <h2 style="margin:0 0 8px">Add Script / Console Option</h2>
      <p class="muted" style="margin:0 0 12px">Auto-appears in User Functions, Guide &amp; ?sub= subscription immediately (stored safely as plain text).</p>
      <form method="post" class="grid2">
        <input type="hidden" name="csrf_token" value="<?= h($csrf) ?>">
        <input type="hidden" name="action" value="add_option">
        <input type="text" name="opt_name" placeholder="Option / Script Name" required>
        <select name="opt_category">
          <option value="Aim">Aim</option>
          <option value="Visuals">Visuals</option>
          <option value="Freeze">Freeze</option>
          <option value="Combat & Move">Combat &amp; Move</option>
        </select>
        <input type="text" name="opt_desc" placeholder="Short description for Guide tab" style="grid-column:1/-1">
        <textarea name="opt_script_code" placeholder="Paste vless:// URI, wg:// config, or custom script/code snippet..." style="grid-column:1/-1"></textarea>
        <label style="font-size:12px"><input type="checkbox" name="opt_default_on" style="width:auto;margin-right:6px">Default ON</label>
        <select name="opt_risk_tag">
          <option value="SAFE">SAFE</option>
          <option value="UNDER TESTING">UNDER TESTING</option>
          <option value="RISK">RISK</option>
          <option value="NONE">NONE</option>
        </select>
        <button class="btn" type="submit" style="grid-column:1/-1">Add Script / Option</button>
      </form>
    </div>
    <div class="card">
      <h2 style="margin:0 0 12px">Generate Access Key</h2>
      <form method="post" class="grid2">
        <input type="hidden" name="csrf_token" value="<?= h($csrf) ?>">
        <input type="hidden" name="action" value="create_key">
        <input type="text" name="prefix" value="<?= h($settings['brand_primary']) ?>" placeholder="Prefix">
        <input type="number" name="days" value="30" min="0" placeholder="Days (0 = Lifetime)">
        <select name="max_devices">
          <option value="1">1 User</option>
          <option value="10" selected>10 Users</option>
          <option value="20">20 Users</option>
          <option value="50">50 Users</option>
          <option value="0">Unlimited Users</option>
        </select>
        <input type="number" name="qty" value="1" min="1" max="200" placeholder="Quantity">
        <button class="btn" type="submit" style="grid-column:1/-1">Create Key(s)</button>
      </form>
    </div>
    <div class="card" style="overflow-x:auto">
      <h2 style="margin:0 0 10px">Access Keys (<?= count($store['keys']) ?>)</h2>
      <table>
        <thead><tr><th>Key</th><th>Status</th><th>Users</th><th>Action</th></tr></thead>
        <tbody>
          <?php foreach ($store['keys'] as $k):
            $bList = is_array($k['bound_devices'] ?? null) ? $k['bound_devices'] : (!empty($k['bound_device']) ? [$k['bound_device']] : []);
            $mDev = array_key_exists('max_devices', $k) ? $k['max_devices'] : 1;
            $uTxt = ($mDev === null || (int)$mDev <= 0) ? ('Unlimited (' . count($bList) . ')') : (count($bList) . ' / ' . (int)$mDev);
          ?>
            <tr>
              <td style="font-family:monospace;font-weight:700"><?= h($k['key']) ?></td>
              <td><?= h($k['state']) ?></td>
              <td style="font-family:monospace"><?= h($uTxt) ?></td>
              <td>
                <form method="post" style="display:inline"><input type="hidden" name="csrf_token" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="reset_device"><input type="hidden" name="key_id" value="<?= h($k['id']) ?>"><button class="btn-ghost" style="padding:4px 8px;font-size:11px">Reset</button></form>
                <form method="post" style="display:inline"><input type="hidden" name="csrf_token" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="delete_key"><input type="hidden" name="key_id" value="<?= h($k['id']) ?>"><button class="btn-ghost" style="padding:4px 8px;font-size:11px;color:#f87171">Del</button></form>
              </td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
    <div class="card">
      <h2 style="margin:0 0 10px">Server Nodes (<?= count($store['servers']) ?>)</h2>
      <form method="post" class="grid2" style="margin-bottom:12px">
        <input type="hidden" name="csrf_token" value="<?= h($csrf) ?>">
        <input type="hidden" name="action" value="add_server">
        <input type="text" name="srv_name" placeholder="Name (e.g. Sri Lanka)" required>
        <input type="text" name="srv_region" placeholder="Region (e.g. Colombo · Dialog)">
        <input type="text" name="srv_endpoint" placeholder="host:port (e.g. lk.example.com:443)" required style="grid-column:1/-1;font-family:monospace">
        <select name="srv_protocol"><option value="VLESS">VLESS</option><option value="WireGuard">WireGuard</option><option value="OpenVPN">OpenVPN</option></select>
        <input type="number" name="srv_latency" value="18" min="1" placeholder="Latency ms">
        <button class="btn" type="submit" style="grid-column:1/-1">Add Server</button>
      </form>
      <?php foreach ($store['servers'] as $srv): ?>
        <div class="row" style="padding:8px 0;border-top:1px solid var(--line)">
          <span><strong><?= h($srv['name']) ?></strong> <span class="muted">(<?= h($srv['endpoint']) ?>)</span></span>
          <form method="post"><input type="hidden" name="csrf_token" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="delete_server"><input type="hidden" name="server_id" value="<?= h($srv['id']) ?>"><button class="btn-ghost" style="padding:4px 8px;font-size:11px;color:#f87171" type="submit">Del</button></form>
        </div>
      <?php endforeach; ?>
    </div>
    <div class="card">
      <h2 style="margin:0 0 8px">Console Functions &amp; Switch Files (<?= count($store['options']) ?>)</h2>
      <p class="muted" style="margin:0 0 12px">Upload a .java, .json, .cfg, or text file (max 150 KB) or paste code inside any switch (Aimbot, Headshot, etc.). Filename shows beside the switch and auto-updates all customers.</p>
      <?php foreach ($store['options'] as $opt): $optFile = trim((string)($opt['script_file_name'] ?? '')); ?>
        <div style="padding:12px 0;border-bottom:1px solid var(--line)">
          <div class="row" style="align-items:flex-start">
            <div style="min-width:0;flex:1">
              <strong><?= h($opt['name']) ?></strong>
              <?php if ($optFile !== ''): ?><span class="tag UNDER-TESTING" style="font-family:monospace"><?= h($optFile) ?></span><?php endif; ?>
              <?php if (!empty($opt['script_code'])): ?><span class="tag SAFE">CODE</span><?php endif; ?>
              <?php foreach ($store['resources'] as $br): if ((string)($br['target_option_id'] ?? '') === $opt['id']): ?>
                <span class="tag SAFE" style="font-family:monospace"><?= h((string)$br['name']) ?></span>
              <?php endif; endforeach; ?>
              <span class="muted">(<?= h($opt['category']) ?>)</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
              <form method="post"><input type="hidden" name="csrf_token" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="toggle_opt_default"><input type="hidden" name="option_id" value="<?= h($opt['id']) ?>"><button class="sw <?= !empty($opt['default_enabled']) ? 'on' : '' ?>" type="submit"></button></form>
              <form method="post"><input type="hidden" name="csrf_token" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="delete_option"><input type="hidden" name="option_id" value="<?= h($opt['id']) ?>"><button class="btn-ghost" style="padding:4px 8px;font-size:11px;color:#f87171" type="submit">Del</button></form>
            </div>
          </div>
          <form method="post" style="margin-top:8px">
            <input type="hidden" name="csrf_token" value="<?= h($csrf) ?>">
            <input type="hidden" name="action" value="update_option_code">
            <input type="hidden" name="option_id" value="<?= h($opt['id']) ?>">
            <?php if (($opt['featured'] ?? '') === 'aimbot'): ?>
              <select name="opt_pointer_key" style="margin-bottom:6px">
                <option value="">Target Pointer: Main Switch</option>
                <?php foreach ($aimPresets as $pk => $pv): ?>
                  <option value="<?= h($pk) ?>">Pointer: <?= h($pv['label']) ?> (<?= (int)$pv['pct'] ?>%)</option>
                <?php endforeach; ?>
              </select>
            <?php endif; ?>
            <div class="grid2" style="margin-bottom:6px">
              <input type="text" name="opt_file_name" value="<?= h($optFile) ?>" placeholder="File name (e.g. Handler.cs or Preset.java)" style="font-family:monospace">
              <input type="file" accept=".cs,.xaml,.csproj,.java,.txt,.cfg,.json,.ini,.conf,.xml,.yaml,.yml,.lua,.sh,.py,.js,.css,.md,.ovpn" onchange="tamilanLoadSwitchFile(this)" style="font-size:11px">
            </div>
            <textarea name="opt_script_code" placeholder="Paste Unity C#, .NET MAUI C#, Java source, URI, JSON, or config code for <?= h($opt['name']) ?> switch..." style="min-height:68px;margin-bottom:6px"><?= h((string)($opt['script_code'] ?? '')) ?></textarea>
            <button class="btn-ghost" type="submit" style="width:100%;padding:7px 12px;font-size:12px;border-color:rgba(16,185,129,.5);color:#34d399">Save File &amp; Auto-Update</button>
          </form>
        </div>
      <?php endforeach; ?>
    </div>
    <div class="card">
      <h2 style="margin:0 0 8px">Resources Manager (<?= count($store['resources']) ?>)</h2>
      <p class="muted" style="margin:0 0 12px">Add Unity (C# .cs), .NET MAUI (C# .cs), Java (.java), VPN URIs, JSON presets, config files, HTTPS links, or images. Attach to any switch or show in a tab.</p>
      <form method="post" class="grid2" style="margin-bottom:14px">
        <input type="hidden" name="csrf_token" value="<?= h($csrf) ?>">
        <input type="hidden" name="action" value="add_resource">
        <input type="text" name="res_name" placeholder="Resource Name" required>
        <select name="res_type">
          <option value="unity_csharp">Unity (C# .cs)</option>
          <option value="maui_csharp">.NET MAUI (C# .cs)</option>
          <option value="config_uri">VPN Config URI</option>
          <option value="java">Java Source Code (.java)</option>
          <option value="json">JSON Preset Table</option>
          <option value="code">Source Code / Config File</option>
          <option value="link">HTTPS Link</option>
          <option value="image">Image URL / Base64</option>
        </select>
        <select name="res_target">
          <option value="all">All Tabs</option>
          <option value="functions">Functions</option>
          <option value="skin">Skin</option>
          <option value="install">Install</option>
          <option value="guide">Guide</option>
        </select>
        <select name="res_option_id">
          <option value="">Attach to Switch: None (tab only)</option>
          <?php foreach ($store['options'] as $opt): ?>
            <option value="<?= h($opt['id']) ?>"><?= h($opt['name']) ?> (<?= h($opt['category']) ?>)</option>
          <?php endforeach; ?>
        </select>
        <input type="text" name="res_ext" placeholder="File Ext (cs/java/cfg/json/txt)">
        <input type="file" accept=".cs,.xaml,.csproj,.java,.txt,.cfg,.json,.ini,.conf,.xml,.yaml,.yml,.lua,.sh,.py,.js,.css,.md,.ovpn" onchange="tamilanLoadResFile(this)" style="font-size:11px">
        <input type="text" name="res_desc" placeholder="Description (optional)" style="grid-column:1/-1">
        <textarea name="res_code" placeholder="Paste Unity C# (.cs), .NET MAUI C# (.cs), Java source code, VPN URI, JSON, HTTPS link, image URL, or config code..." required style="grid-column:1/-1"></textarea>
        <label style="grid-column:1/-1;font-size:12px"><input type="checkbox" name="res_enabled" checked style="width:auto;margin-right:6px">Active ON (show immediately)</label>
        <button class="btn" type="submit" style="grid-column:1/-1">Add Resource</button>
      </form>
      <script>
        function tamilanLoadSwitchFile(inp){
          var f=inp.files&&inp.files[0];if(!f||f.size>153600)return;
          var form=inp.closest('form');if(!form)return;
          var r=new FileReader();
          r.onload=function(){
            var fn=form.querySelector('input[name="opt_file_name"]');
            var ta=form.querySelector('textarea[name="opt_script_code"]');
            if(fn)fn.value=f.name;
            if(ta)ta.value=String(r.result||'');
          };
          r.readAsText(f);
        }
        function tamilanLoadResFile(inp){
          var f=inp.files&&inp.files[0];if(!f||f.size>153600)return;
          var form=inp.closest('form');if(!form)return;
          var r=new FileReader();
          r.onload=function(){
            var nm=form.querySelector('input[name="res_name"]');
            var ex=form.querySelector('input[name="res_ext"]');
            var tp=form.querySelector('select[name="res_type"]');
            var ta=form.querySelector('textarea[name="res_code"]');
            var txt=String(r.result||'');
            var parts=f.name.split('.'),ext=parts.length>1?parts.pop().toLowerCase():'';
            if(nm&&!nm.value)nm.value=parts.join('.')||f.name;
            if(ex)ex.value=ext;
            if(tp&&(ext==='cs'||ext==='xaml')){
              tp.value=/Microsoft\.Maui|ContentPage|\.xaml/i.test(txt)?'maui_csharp':'unity_csharp';
            }else if(tp&&ext==='java')tp.value='java';
            else if(tp&&ext==='json')tp.value='json';
            if(ta)ta.value=txt;
          };
          r.readAsText(f);
        }
      </script>
      <?php foreach ($store['resources'] as $res): ?>
        <div class="row" style="padding:8px 0;border-top:1px solid var(--line);align-items:flex-start">
          <div style="min-width:0;flex:1">
            <strong><?= h((string)$res['name']) ?></strong>
            <span class="tag UNDER-TESTING"><?= h((string)$res['type']) ?></span>
            <span class="muted">tab: <?= h((string)$res['target']) ?></span>
            <?php if (!empty($res['target_option_id'])):
              $swLabel = (string)$res['target_option_id'];
              foreach ($store['options'] as $oo) { if ($oo['id'] === $res['target_option_id']) { $swLabel = $oo['name']; break; } }
            ?>
              <span class="tag SAFE">switch: <?= h($swLabel) ?></span>
            <?php endif; ?>
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0">
            <form method="post"><input type="hidden" name="csrf_token" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="toggle_resource"><input type="hidden" name="resource_id" value="<?= h((string)$res['id']) ?>"><button class="sw <?= !empty($res['enabled']) ? 'on' : '' ?>" type="submit"></button></form>
            <form method="post"><input type="hidden" name="csrf_token" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="delete_resource"><input type="hidden" name="resource_id" value="<?= h((string)$res['id']) ?>"><button class="btn-ghost" style="padding:4px 8px;font-size:11px;color:#f87171" type="submit">Del</button></form>
          </div>
        </div>
      <?php endforeach; ?>
    </div>
    <div class="card">
      <h2 style="margin:0 0 10px">Portal Settings</h2>
      <form method="post" class="grid2">
        <input type="hidden" name="csrf_token" value="<?= h($csrf) ?>">
        <input type="hidden" name="action" value="save_settings">
        <input type="text" name="brand_primary" value="<?= h($settings['brand_primary']) ?>" placeholder="Brand">
        <input type="text" name="brand_accent" value="<?= h($settings['brand_accent']) ?>" placeholder="Accent">
        <input type="text" name="custom_happ_link" value="<?= h((string)($settings['custom_happ_link'] ?? '')) ?>" placeholder="Master Happ Link / Subscription URL (happ://add/... or https://...)" style="grid-column:1/-1;font-family:monospace">
        <input type="password" name="new_admin_password" placeholder="New Admin Password (optional)" style="grid-column:1/-1">
        <label style="grid-column:1/-1;font-size:13px"><input type="checkbox" name="enforce_device_lock" style="width:auto;margin-right:6px" <?= !empty($settings['enforce_device_lock']) ? 'checked' : '' ?>> Enforce first-sign-in device lock</label>
        <button class="btn" type="submit" style="grid-column:1/-1">Save Settings</button>
      </form>
    </div>
  </main>
<?php endif; ?>
<script>
function tamilanCopy(text,btn){
  var done=function(){if(btn){var prev=btn.textContent;btn.textContent='Copied';setTimeout(function(){btn.textContent=prev||'Copy';},1500);}};
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(done).catch(function(){tamilanCopyFallback(text,done);});
  }else{tamilanCopyFallback(text,done);}
}
function tamilanCopyFallback(text,cb){
  try{var ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.top='-9999px';document.body.appendChild(ta);ta.focus();ta.select();document.execCommand('copy');document.body.removeChild(ta);}catch(e){}
  if(cb)cb();
}
</script>
</body>
</html>
