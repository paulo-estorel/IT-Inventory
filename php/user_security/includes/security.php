<?php
declare(strict_types=1);

const SESSION_IDLE_TIMEOUT_SECONDS = 1800; // 30 minutes
const SESSION_REGENERATE_INTERVAL_SECONDS = 600; // 10 minutes
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

const ALLOWED_DEPARTMENTS = [
    'IT',
    'Accounting',
    'Purchasing',
    'Audit',
    'Pawnshop',
    'Gemline',
    'CCTV',
];

const ALLOWED_BRANCHES = [
    'Admin',
    'Galvan Branch',
    'Branch I',
    'Mayombo Branch',
    'Branch II',
    'Main Branch',
    'Binmaley Branch',
];

const ALLOWED_STATUSES = ['Active', 'Locked', 'Inactive'];

const ALLOWED_MODULES = [
    'dashboard',
    'assets',
    'employees',
    'assignments',
    'maintenance',
    'software',
    'supplies',
    'reports',
    'users',
];

const ACTION_COLUMN_MAP = [
    'view' => 'can_view',
    'create' => 'can_create',
    'edit' => 'can_edit',
    'delete' => 'can_delete',
    'export' => 'can_export',
];

/**
 * Bootstraps hardened PHP sessions with HttpOnly, SameSite=Strict, and idle expiration.
 */
function start_secure_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    $isHttps = (
        (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ||
        (($_SERVER['SERVER_PORT'] ?? '') === '443')
    );

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.use_trans_sid', '0');

    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'domain' => '',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Strict',
    ]);

    session_name('IT_INVENTORY_SESSID');
    session_start();

    $now = time();

    if (isset($_SESSION['last_activity']) && ($now - (int) $_SESSION['last_activity']) > SESSION_IDLE_TIMEOUT_SECONDS) {
        destroy_secure_session();
        session_start();
    }

    $_SESSION['last_activity'] = $now;

    if (!isset($_SESSION['created_at'])) {
        $_SESSION['created_at'] = $now;
    } elseif (($now - (int) $_SESSION['created_at']) > SESSION_REGENERATE_INTERVAL_SECONDS) {
        session_regenerate_id(true);
        $_SESSION['created_at'] = $now;
    }

    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
}

function destroy_secure_session(): void
{
    if (session_status() !== PHP_SESSION_ACTIVE) {
        return;
    }

    $_SESSION = [];

    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            [
                'expires' => time() - 42000,
                'path' => $params['path'],
                'domain' => $params['domain'],
                'secure' => $params['secure'],
                'httponly' => $params['httponly'],
                'samesite' => $params['samesite'] ?? 'Strict',
            ]
        );
    }

    session_destroy();
}

function get_csrf_token(): string
{
    start_secure_session();
    return (string) $_SESSION['csrf_token'];
}

function rotate_csrf_token(): string
{
    start_secure_session();
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    return (string) $_SESSION['csrf_token'];
}

function verify_csrf_token(?string $submittedToken = null): void
{
    start_secure_session();

    $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? null;
    $token = $submittedToken ?? $headerToken ?? '';
    $expected = (string) ($_SESSION['csrf_token'] ?? '');

    if ($expected === '' || !is_string($token) || !hash_equals($expected, $token)) {
        json_response(['error' => 'Invalid or missing CSRF verification token.'], 403);
    }
}

function json_response(array $payload, int $statusCode = 200): never
{
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: SAMEORIGIN');
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }

    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        json_response(['error' => 'Malformed JSON request body.'], 400);
    }

    return $decoded;
}

function get_client_ip(): string
{
    $remoteAddr = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    return substr((string) $remoteAddr, 0, 45);
}

/**
 * Fetches authenticated session user from MySQL and verifies Active status.
 */
function require_auth(PDO $pdo): array
{
    start_secure_session();

    $userId = $_SESSION['auth_user_id'] ?? null;
    if (!is_int($userId) && !ctype_digit((string) $userId)) {
        json_response(['error' => 'Authentication required.'], 401);
    }

    $stmt = $pdo->prepare(
        'SELECT u.id, u.role_id, r.role_name, u.username, u.full_name, u.email,
                u.department, u.branch, u.status, u.mfa_enabled, u.last_login_at
         FROM users u
         INNER JOIN roles r ON r.id = u.role_id
         WHERE u.id = :id
         LIMIT 1'
    );
    $stmt->execute([':id' => (int) $userId]);
    $user = $stmt->fetch();

    if (!$user || $user['status'] !== 'Active') {
        destroy_secure_session();
        json_response(['error' => 'Session expired or account is not active.'], 401);
    }

    return $user;
}

/**
 * Enforces module + action RBAC permission for the authenticated user's role.
 */
function require_permission(PDO $pdo, array $authUser, string $module, string $action): void
{
    if (!in_array($module, ALLOWED_MODULES, true)) {
        json_response(['error' => 'Unknown permission module.'], 400);
    }

    if (!isset(ACTION_COLUMN_MAP[$action])) {
        json_response(['error' => 'Unknown permission action.'], 400);
    }

    $column = ACTION_COLUMN_MAP[$action];

    $sql = sprintf(
        'SELECT `%s` AS is_allowed
         FROM role_permissions
         WHERE role_id = :role_id AND module_key = :module_key
         LIMIT 1',
        $column
    );

    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        ':role_id' => (int) $authUser['role_id'],
        ':module_key' => $module,
    ]);
    $row = $stmt->fetch();

    if (!$row || (int) $row['is_allowed'] !== 1) {
        log_activity(
            $pdo,
            (int) $authUser['id'],
            (string) $authUser['full_name'],
            (string) $authUser['role_name'],
            'Users & Security',
            'Blocked unauthorized action (' . $module . ':' . $action . ')',
            (string) $authUser['username']
        );
        json_response(['error' => 'Forbidden: insufficient role permissions.'], 403);
    }
}

/**
 * Records an immutable audit entry in activity_logs with actor, timestamp, and client IP.
 */
function log_activity(
    PDO $pdo,
    ?int $userId,
    string $actorName,
    string $actorRole,
    string $module,
    string $action,
    string $targetLabel
): void {
    $stmt = $pdo->prepare(
        'INSERT INTO activity_logs
            (user_id, actor_name, actor_role, module, action, target_label, ip_address, user_agent, created_at)
         VALUES
            (:user_id, :actor_name, :actor_role, :module, :action, :target_label, :ip_address, :user_agent, NOW())'
    );

    $userAgent = isset($_SERVER['HTTP_USER_AGENT'])
        ? substr((string) $_SERVER['HTTP_USER_AGENT'], 0, 255)
        : null;

    $stmt->execute([
        ':user_id' => $userId,
        ':actor_name' => substr($actorName, 0, 120),
        ':actor_role' => substr($actorRole, 0, 50),
        ':module' => substr($module, 0, 60),
        ':action' => substr($action, 0, 160),
        ':target_label' => substr($targetLabel, 0, 190),
        ':ip_address' => get_client_ip(),
        ':user_agent' => $userAgent,
    ]);
}

function validate_password_strength(string $password): ?string
{
    if (strlen($password) < 10) {
        return 'Password must be at least 10 characters.';
    }
    if (!preg_match('/[A-Z]/', $password) || !preg_match('/[a-z]/', $password) || !preg_match('/\d/', $password)) {
        return 'Password must include uppercase, lowercase, and numeric characters.';
    }
    return null;
}
