<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../includes/security.php';

start_secure_session();
$pdo = get_db_connection();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $csrf = get_csrf_token();

    if (empty($_SESSION['auth_user_id'])) {
        json_response([
            'authenticated' => false,
            'csrfToken' => $csrf,
            'user' => null,
        ]);
    }

    $user = require_auth($pdo);
    $permStmt = $pdo->prepare(
        'SELECT module_key, can_view, can_create, can_edit, can_delete, can_export
         FROM role_permissions
         WHERE role_id = :role_id'
    );
    $permStmt->execute([':role_id' => (int) $user['role_id']]);

    json_response([
        'authenticated' => true,
        'csrfToken' => $csrf,
        'user' => $user,
        'permissions' => $permStmt->fetchAll(),
    ]);
}

if ($method !== 'POST') {
    json_response(['error' => 'Method not allowed.'], 405);
}

$body = read_json_body();
$action = (string) ($body['action'] ?? '');

if ($action === 'login') {
    $identifier = trim((string) ($body['identifier'] ?? ''));
    $password = (string) ($body['password'] ?? '');

    if ($identifier === '' || $password === '') {
        json_response(['error' => 'Username/email and password are required.'], 422);
    }

    $stmt = $pdo->prepare(
        'SELECT u.*, r.role_name
         FROM users u
         INNER JOIN roles r ON r.id = u.role_id
         WHERE u.username = :username OR u.email = :email
         LIMIT 1'
    );
    $stmt->execute([
        ':username' => $identifier,
        ':email' => $identifier,
    ]);
    $user = $stmt->fetch();

    if (!$user) {
        log_activity($pdo, null, $identifier, 'Unknown', 'Users & Security', 'Failed login (unknown account)', $identifier);
        json_response(['error' => 'Invalid credentials.'], 401);
    }

    // Release expired temporary lockout automatically
    if ($user['status'] === 'Locked' && !empty($user['locked_until']) && strtotime((string) $user['locked_until']) <= time()) {
        $unlockStmt = $pdo->prepare(
            "UPDATE users SET status = 'Active', failed_login_attempts = 0, locked_until = NULL WHERE id = :id"
        );
        $unlockStmt->execute([':id' => (int) $user['id']]);
        $user['status'] = 'Active';
        $user['failed_login_attempts'] = 0;
    }

    if ($user['status'] !== 'Active') {
        log_activity(
            $pdo,
            (int) $user['id'],
            (string) $user['full_name'],
            (string) $user['role_name'],
            'Users & Security',
            'Blocked login attempt on ' . $user['status'] . ' account',
            '@' . $user['username']
        );
        json_response(['error' => 'Account is ' . strtolower((string) $user['status']) . '. Contact Super Admin.'], 403);
    }

    if (!password_verify($password, (string) $user['password_hash'])) {
        $attempts = (int) $user['failed_login_attempts'] + 1;
        $shouldLock = $attempts >= MAX_FAILED_LOGIN_ATTEMPTS;

        $failStmt = $pdo->prepare(
            'UPDATE users
             SET failed_login_attempts = :attempts,
                 status = :status,
                 locked_until = :locked_until
             WHERE id = :id'
        );
        $failStmt->execute([
            ':attempts' => $attempts,
            ':status' => $shouldLock ? 'Locked' : 'Active',
            ':locked_until' => $shouldLock ? date('Y-m-d H:i:s', time() + (LOCKOUT_MINUTES * 60)) : null,
            ':id' => (int) $user['id'],
        ]);

        log_activity(
            $pdo,
            (int) $user['id'],
            (string) $user['full_name'],
            (string) $user['role_name'],
            'Users & Security',
            $shouldLock ? 'Account auto-locked after failed logins' : 'Failed password verification',
            '@' . $user['username']
        );

        json_response(['error' => 'Invalid credentials.'], 401);
    }

    // Transparently rehash bcrypt cost if PHP defaults upgrade
    if (password_needs_rehash((string) $user['password_hash'], PASSWORD_BCRYPT, ['cost' => 12])) {
        $newHash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
        $rehashStmt = $pdo->prepare('UPDATE users SET password_hash = :hash WHERE id = :id');
        $rehashStmt->execute([':hash' => $newHash, ':id' => (int) $user['id']]);
    }

    session_regenerate_id(true);
    $_SESSION['auth_user_id'] = (int) $user['id'];
    $_SESSION['created_at'] = time();
    $_SESSION['last_activity'] = time();
    $csrf = rotate_csrf_token();

    $loginUpdate = $pdo->prepare(
        'UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW() WHERE id = :id'
    );
    $loginUpdate->execute([':id' => (int) $user['id']]);

    log_activity(
        $pdo,
        (int) $user['id'],
        (string) $user['full_name'],
        (string) $user['role_name'],
        'Users & Security',
        'Authenticated PHP session login',
        '@' . $user['username']
    );

    unset($user['password_hash']);
    json_response([
        'authenticated' => true,
        'csrfToken' => $csrf,
        'user' => $user,
    ]);
}

if ($action === 'rotate_csrf') {
    $authUser = require_auth($pdo);
    verify_csrf_token($body['csrfToken'] ?? null);
    require_permission($pdo, $authUser, 'users', 'edit');

    $nextToken = rotate_csrf_token();
    log_activity(
        $pdo,
        (int) $authUser['id'],
        (string) $authUser['full_name'],
        (string) $authUser['role_name'],
        'Users & Security',
        'Rotated PHP session CSRF verification token',
        'Session Token (' . substr($nextToken, 0, 10) . '...)'
    );

    json_response(['csrfToken' => $nextToken]);
}

if ($action === 'logout') {
    $authUser = require_auth($pdo);
    verify_csrf_token($body['csrfToken'] ?? null);

    log_activity(
        $pdo,
        (int) $authUser['id'],
        (string) $authUser['full_name'],
        (string) $authUser['role_name'],
        'Users & Security',
        'Signed out of authenticated session',
        '@' . $authUser['username']
    );

    destroy_secure_session();
    json_response(['authenticated' => false]);
}

json_response(['error' => 'Unsupported auth action.'], 400);
