<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../includes/security.php';

start_secure_session();
$pdo = get_db_connection();
$authUser = require_auth($pdo);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    require_permission($pdo, $authUser, 'users', 'view');

    $rolesStmt = $pdo->query('SELECT id, role_name, description, is_system_protected FROM roles ORDER BY id ASC');
    $roles = $rolesStmt->fetchAll();

    $permsStmt = $pdo->query(
        'SELECT r.role_name, rp.module_key, rp.can_view, rp.can_create, rp.can_edit, rp.can_delete, rp.can_export
         FROM role_permissions rp
         INNER JOIN roles r ON r.id = rp.role_id
         ORDER BY rp.role_id ASC, rp.module_key ASC'
    );
    $permissions = $permsStmt->fetchAll();

    $logConditions = [];
    $logParams = [];
    if (!empty($_GET['module']) && $_GET['module'] !== 'All') {
        $logConditions[] = 'module = :module';
        $logParams[':module'] = (string) $_GET['module'];
    }
    if (!empty($_GET['q'])) {
        $logConditions[] = '(actor_name LIKE :q1 OR action LIKE :q2 OR target_label LIKE :q3 OR ip_address LIKE :q4)';
        $like = '%' . trim((string) $_GET['q']) . '%';
        $logParams[':q1'] = $like;
        $logParams[':q2'] = $like;
        $logParams[':q3'] = $like;
        $logParams[':q4'] = $like;
    }

    $logWhere = count($logConditions) > 0 ? 'WHERE ' . implode(' AND ', $logConditions) : '';
    $limit = max(1, min(200, (int) ($_GET['limit'] ?? 50)));

    $logsStmt = $pdo->prepare(
        "SELECT id, created_at AS timestamp, actor_name AS actorName, actor_role AS actorRole,
                module, action, target_label AS target, ip_address AS ipAddress
         FROM activity_logs
         {$logWhere}
         ORDER BY created_at DESC, id DESC
         LIMIT {$limit}"
    );
    $logsStmt->execute($logParams);

    json_response([
        'roles' => $roles,
        'permissions' => $permissions,
        'activityLogs' => $logsStmt->fetchAll(),
    ]);
}

if ($method === 'PUT' || $method === 'PATCH') {
    $body = read_json_body();
    verify_csrf_token($body['csrfToken'] ?? null);
    require_permission($pdo, $authUser, 'users', 'edit');

    $roleName = trim((string) ($body['role'] ?? ''));
    $moduleKey = trim((string) ($body['module'] ?? ''));
    $actionKey = trim((string) ($body['action'] ?? ''));
    $allowed = !empty($body['allowed']) ? 1 : 0;

    if ($roleName === 'Super Admin') {
        json_response(['error' => 'Super Admin permissions are locked to prevent administrative lockout.'], 400);
    }
    if (!in_array($moduleKey, ALLOWED_MODULES, true) || !isset(ACTION_COLUMN_MAP[$actionKey])) {
        json_response(['error' => 'Invalid module or action permission key.'], 422);
    }

    $roleStmt = $pdo->prepare('SELECT id FROM roles WHERE role_name = :role_name LIMIT 1');
    $roleStmt->execute([':role_name' => $roleName]);
    $roleRow = $roleStmt->fetch();
    if (!$roleRow) {
        json_response(['error' => 'Role not found.'], 404);
    }

    $column = ACTION_COLUMN_MAP[$actionKey];
    $updateSql = sprintf(
        'UPDATE role_permissions SET `%s` = :allowed WHERE role_id = :role_id AND module_key = :module_key',
        $column
    );
    $updateStmt = $pdo->prepare($updateSql);
    $updateStmt->execute([
        ':allowed' => $allowed,
        ':role_id' => (int) $roleRow['id'],
        ':module_key' => $moduleKey,
    ]);

    log_activity(
        $pdo,
        (int) $authUser['id'],
        (string) $authUser['full_name'],
        (string) $authUser['role_name'],
        'Users & Security',
        ($allowed ? 'Granted ' : 'Revoked ') . $moduleKey . ':' . $actionKey . ' permission',
        $roleName
    );

    json_response(['message' => 'Role permission updated.']);
}

json_response(['error' => 'Method not allowed.'], 405);
