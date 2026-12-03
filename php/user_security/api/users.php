<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../includes/security.php';

start_secure_session();
$pdo = get_db_connection();
$authUser = require_auth($pdo);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

/**
 * Resolves a role name to its role_id via prepared statement.
 */
function resolve_role_id(PDO $pdo, string $roleName): int
{
    $stmt = $pdo->prepare('SELECT id FROM roles WHERE role_name = :role_name LIMIT 1');
    $stmt->execute([':role_name' => $roleName]);
    $row = $stmt->fetch();
    if (!$row) {
        json_response(['error' => 'Invalid RBAC role selected.'], 422);
    }
    return (int) $row['id'];
}

if ($method === 'GET') {
    require_permission($pdo, $authUser, 'users', 'view');

    $conditions = [];
    $params = [];

    if (!empty($_GET['role']) && $_GET['role'] !== 'All') {
        $conditions[] = 'r.role_name = :role_name';
        $params[':role_name'] = (string) $_GET['role'];
    }
    if (!empty($_GET['department']) && $_GET['department'] !== 'All') {
        $conditions[] = 'u.department = :department';
        $params[':department'] = (string) $_GET['department'];
    }
    if (!empty($_GET['branch']) && $_GET['branch'] !== 'All') {
        $conditions[] = 'u.branch = :branch';
        $params[':branch'] = (string) $_GET['branch'];
    }
    if (!empty($_GET['status']) && $_GET['status'] !== 'All') {
        $conditions[] = 'u.status = :status';
        $params[':status'] = (string) $_GET['status'];
    }
    if (!empty($_GET['q'])) {
        $conditions[] = '(u.username LIKE :q1 OR u.full_name LIKE :q2 OR u.email LIKE :q3)';
        $like = '%' . trim((string) $_GET['q']) . '%';
        $params[':q1'] = $like;
        $params[':q2'] = $like;
        $params[':q3'] = $like;
    }

    $whereSql = count($conditions) > 0 ? 'WHERE ' . implode(' AND ', $conditions) : '';

    $stmt = $pdo->prepare(
        "SELECT u.id, u.username, u.full_name AS fullName, u.email, r.role_name AS role,
                u.department, u.branch, u.status, u.mfa_enabled AS mfaEnabled,
                u.last_login_at AS lastLoginAt, u.password_updated_at AS passwordUpdatedAt,
                u.created_at AS dateCreated, u.updated_at AS lastUpdated
         FROM users u
         INNER JOIN roles r ON r.id = u.role_id
         {$whereSql}
         ORDER BY u.username ASC"
    );
    $stmt->execute($params);

    json_response(['users' => $stmt->fetchAll()]);
}

$body = read_json_body();
verify_csrf_token($body['csrfToken'] ?? null);

if ($method === 'POST') {
    require_permission($pdo, $authUser, 'users', 'create');

    $username = strtolower(trim((string) ($body['username'] ?? '')));
    $fullName = trim((string) ($body['fullName'] ?? ''));
    $email = strtolower(trim((string) ($body['email'] ?? '')));
    $roleName = trim((string) ($body['role'] ?? ''));
    $department = trim((string) ($body['department'] ?? ''));
    $branch = trim((string) ($body['branch'] ?? ''));
    $status = trim((string) ($body['status'] ?? 'Active'));
    $mfaEnabled = !empty($body['mfaEnabled']) ? 1 : 0;
    $password = (string) ($body['password'] ?? '');

    if (!preg_match('/^[a-z0-9._-]{3,50}$/', $username)) {
        json_response(['error' => 'Username must be 3-50 characters (letters, numbers, dot, underscore, hyphen).'], 422);
    }
    if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        json_response(['error' => 'Valid full name and company email are required.'], 422);
    }
    if (!in_array($department, ALLOWED_DEPARTMENTS, true)) {
        json_response(['error' => 'Invalid department selected.'], 422);
    }
    if (!in_array($branch, ALLOWED_BRANCHES, true)) {
        json_response(['error' => 'Invalid branch selected.'], 422);
    }
    if (!in_array($status, ALLOWED_STATUSES, true)) {
        json_response(['error' => 'Invalid account status.'], 422);
    }

    $pwError = validate_password_strength($password);
    if ($pwError !== null) {
        json_response(['error' => $pwError], 422);
    }

    $roleId = resolve_role_id($pdo, $roleName);
    $passwordHash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);

    $dupStmt = $pdo->prepare('SELECT id FROM users WHERE username = :username OR email = :email LIMIT 1');
    $dupStmt->execute([':username' => $username, ':email' => $email]);
    if ($dupStmt->fetch()) {
        json_response(['error' => 'Username or email address already exists.'], 409);
    }

    $insertStmt = $pdo->prepare(
        'INSERT INTO users
            (role_id, username, full_name, email, password_hash, department, branch, status, mfa_enabled)
         VALUES
            (:role_id, :username, :full_name, :email, :password_hash, :department, :branch, :status, :mfa_enabled)'
    );
    $insertStmt->execute([
        ':role_id' => $roleId,
        ':username' => $username,
        ':full_name' => $fullName,
        ':email' => $email,
        ':password_hash' => $passwordHash,
        ':department' => $department,
        ':branch' => $branch,
        ':status' => $status,
        ':mfa_enabled' => $mfaEnabled,
    ]);

    $newId = (int) $pdo->lastInsertId();

    log_activity(
        $pdo,
        (int) $authUser['id'],
        (string) $authUser['full_name'],
        (string) $authUser['role_name'],
        'Users & Security',
        'Created user account (' . $roleName . ') with bcrypt hash',
        '@' . $username . ' (' . $branch . ')'
    );

    json_response(['id' => $newId, 'message' => 'User account created.'], 201);
}

if ($method === 'PUT' || $method === 'PATCH') {
    require_permission($pdo, $authUser, 'users', 'edit');

    $userId = (int) ($body['id'] ?? 0);
    if ($userId <= 0) {
        json_response(['error' => 'Valid user ID is required.'], 422);
    }

    $existingStmt = $pdo->prepare('SELECT * FROM users WHERE id = :id LIMIT 1');
    $existingStmt->execute([':id' => $userId]);
    $existing = $existingStmt->fetch();
    if (!$existing) {
        json_response(['error' => 'User account not found.'], 404);
    }

    $username = strtolower(trim((string) ($body['username'] ?? $existing['username'])));
    $fullName = trim((string) ($body['fullName'] ?? $existing['full_name']));
    $email = strtolower(trim((string) ($body['email'] ?? $existing['email'])));
    $roleId = isset($body['role'])
        ? resolve_role_id($pdo, trim((string) $body['role']))
        : (int) $existing['role_id'];
    $department = trim((string) ($body['department'] ?? $existing['department']));
    $branch = trim((string) ($body['branch'] ?? $existing['branch']));
    $status = trim((string) ($body['status'] ?? $existing['status']));
    $mfaEnabled = isset($body['mfaEnabled']) ? (!empty($body['mfaEnabled']) ? 1 : 0) : (int) $existing['mfa_enabled'];
    $newPassword = (string) ($body['password'] ?? '');

    if ($userId === (int) $authUser['id'] && $status !== 'Active') {
        json_response(['error' => 'Cannot lock or deactivate your own active session account.'], 400);
    }
    if (!in_array($department, ALLOWED_DEPARTMENTS, true) || !in_array($branch, ALLOWED_BRANCHES, true) || !in_array($status, ALLOWED_STATUSES, true)) {
        json_response(['error' => 'Invalid department, branch, or status value.'], 422);
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        json_response(['error' => 'Valid company email is required.'], 422);
    }

    $passwordHash = (string) $existing['password_hash'];
    $passwordUpdatedSql = '';
    $passwordChanged = false;

    if ($newPassword !== '') {
        $pwError = validate_password_strength($newPassword);
        if ($pwError !== null) {
            json_response(['error' => $pwError], 422);
        }
        $passwordHash = password_hash($newPassword, PASSWORD_BCRYPT, ['cost' => 12]);
        $passwordUpdatedSql = ', password_updated_at = NOW()';
        $passwordChanged = true;
    }

    $updateStmt = $pdo->prepare(
        "UPDATE users
         SET role_id = :role_id,
             username = :username,
             full_name = :full_name,
             email = :email,
             password_hash = :password_hash,
             department = :department,
             branch = :branch,
             status = :status,
             mfa_enabled = :mfa_enabled,
             failed_login_attempts = IF(:reset_status = 'Active', 0, failed_login_attempts),
             locked_until = IF(:reset_status2 = 'Active', NULL, locked_until)
             {$passwordUpdatedSql}
         WHERE id = :id"
    );
    $updateStmt->execute([
        ':role_id' => $roleId,
        ':username' => $username,
        ':full_name' => $fullName,
        ':email' => $email,
        ':password_hash' => $passwordHash,
        ':department' => $department,
        ':branch' => $branch,
        ':status' => $status,
        ':mfa_enabled' => $mfaEnabled,
        ':reset_status' => $status,
        ':reset_status2' => $status,
        ':id' => $userId,
    ]);

    log_activity(
        $pdo,
        (int) $authUser['id'],
        (string) $authUser['full_name'],
        (string) $authUser['role_name'],
        'Users & Security',
        $passwordChanged ? 'Updated user & rotated bcrypt password' : 'Updated user account (' . $status . ')',
        '@' . $username . ' (' . $branch . ')'
    );

    json_response(['message' => 'User account updated.']);
}

if ($method === 'DELETE') {
    require_permission($pdo, $authUser, 'users', 'delete');

    $userId = (int) ($body['id'] ?? ($_GET['id'] ?? 0));
    if ($userId <= 0) {
        json_response(['error' => 'Valid user ID is required.'], 422);
    }
    if ($userId === (int) $authUser['id']) {
        json_response(['error' => 'Cannot delete the currently authenticated account.'], 400);
    }

    $targetStmt = $pdo->prepare('SELECT username, full_name, role_id FROM users WHERE id = :id LIMIT 1');
    $targetStmt->execute([':id' => $userId]);
    $target = $targetStmt->fetch();
    if (!$target) {
        json_response(['error' => 'User account not found.'], 404);
    }

    $delStmt = $pdo->prepare('DELETE FROM users WHERE id = :id');
    $delStmt->execute([':id' => $userId]);

    log_activity(
        $pdo,
        (int) $authUser['id'],
        (string) $authUser['full_name'],
        (string) $authUser['role_name'],
        'Users & Security',
        'Deleted user account',
        '@' . $target['username'] . ' (' . $target['full_name'] . ')'
    );

    json_response(['message' => 'User account deleted.']);
}

json_response(['error' => 'Method not allowed.'], 405);
