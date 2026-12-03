<?php
declare(strict_types=1);

require_once __DIR__ . '/../../user_security/config/database.php';
require_once __DIR__ . '/../../user_security/includes/security.php';

const ALLOWED_CONDITIONS = ['Excellent', 'Good', 'Fair', 'Poor'];
const ALLOWED_RESTORED_STATUSES = ['Available', 'Under Maintenance', 'Defective'];

start_secure_session();
$pdo = get_db_connection();
$authUser = require_auth($pdo);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    require_permission($pdo, $authUser, 'assignments', 'view');

    $conditions = [];
    $params = [];

    if (!empty($_GET['status']) && in_array($_GET['status'], ['Active', 'Returned'], true)) {
        $conditions[] = 'aa.status = :status';
        $params[':status'] = (string) $_GET['status'];
    }
    if (!empty($_GET['department']) && $_GET['department'] !== 'All') {
        $conditions[] = 'aa.department = :department';
        $params[':department'] = (string) $_GET['department'];
    }
    if (!empty($_GET['branch']) && $_GET['branch'] !== 'All') {
        $conditions[] = 'aa.branch = :branch';
        $params[':branch'] = (string) $_GET['branch'];
    }
    if (!empty($_GET['q'])) {
        $conditions[] = '(aa.assignment_code LIKE :q1 OR a.asset_tag LIKE :q2 OR a.asset_name LIKE :q3 OR e.full_name LIKE :q4)';
        $like = '%' . trim((string) $_GET['q']) . '%';
        $params[':q1'] = $like;
        $params[':q2'] = $like;
        $params[':q3'] = $like;
        $params[':q4'] = $like;
    }

    $whereSql = count($conditions) > 0 ? 'WHERE ' . implode(' AND ', $conditions) : '';

    $assignStmt = $pdo->prepare(
        "SELECT aa.id,
                aa.assignment_code AS assignmentCode,
                aa.asset_id AS assetId,
                a.asset_tag AS assetTag,
                a.asset_name AS assetName,
                a.category,
                a.serial_number AS serialNumber,
                aa.employee_id AS employeeRecordId,
                e.full_name AS employeeName,
                e.employee_code AS employeeId,
                aa.department,
                aa.branch,
                aa.date_issued AS dateIssued,
                COALESCE(u.full_name, 'System Administrator') AS issuedBy,
                aa.condition_at_issue AS conditionAtIssue,
                aa.issuance_notes AS issuanceNotes,
                aa.status,
                aa.returned_at AS returnedAt
         FROM asset_assignments aa
         INNER JOIN assets a ON a.id = aa.asset_id
         INNER JOIN employees e ON e.id = aa.employee_id
         LEFT JOIN users u ON u.id = aa.issued_by_user_id
         {$whereSql}
         ORDER BY aa.date_issued DESC, aa.id DESC"
    );
    $assignStmt->execute($params);

    $returnsStmt = $pdo->query(
        "SELECT ar.id,
                ar.return_code AS returnCode,
                ar.assignment_id AS assignmentId,
                aa.assignment_code AS assignmentCode,
                ar.asset_id AS assetId,
                a.asset_tag AS assetTag,
                a.asset_name AS assetName,
                a.category,
                a.serial_number AS serialNumber,
                e.full_name AS employeeName,
                e.employee_code AS employeeId,
                aa.department,
                aa.branch,
                aa.date_issued AS dateIssued,
                ar.return_date AS returnDate,
                aa.condition_at_issue AS conditionAtIssue,
                ar.return_condition AS returnCondition,
                ar.restored_status AS restoredStatus,
                COALESCE(u.full_name, 'IT Inspector') AS receivedBy,
                ar.inspection_notes AS inspectionNotes,
                ar.created_at AS dateCreated
         FROM asset_returns ar
         INNER JOIN asset_assignments aa ON aa.id = ar.assignment_id
         INNER JOIN assets a ON a.id = ar.asset_id
         INNER JOIN employees e ON e.id = aa.employee_id
         LEFT JOIN users u ON u.id = ar.received_by_user_id
         ORDER BY ar.return_date DESC, ar.id DESC"
    );

    $availStmt = $pdo->query(
        "SELECT id, asset_tag AS assetTag, asset_name AS assetName, category, serial_number AS serialNumber, branch, department, condition_grade AS `condition`
         FROM assets
         WHERE status = 'Available' AND assigned_employee_id IS NULL
         ORDER BY asset_tag ASC"
    );

    $empStmt = $pdo->query(
        "SELECT id, employee_code AS employeeCode, full_name AS fullName, department, position, branch
         FROM employees
         WHERE employment_status = 'Active'
         ORDER BY full_name ASC"
    );

    json_response([
        'assignments' => $assignStmt->fetchAll(),
        'returns' => $returnsStmt->fetchAll(),
        'availableAssets' => $availStmt->fetchAll(),
        'activeEmployees' => $empStmt->fetchAll(),
    ]);
}

if ($method !== 'POST') {
    json_response(['error' => 'Method not allowed.'], 405);
}

$body = read_json_body();
verify_csrf_token($body['csrfToken'] ?? null);
$action = (string) ($body['action'] ?? '');

if ($action === 'issue') {
    require_permission($pdo, $authUser, 'assignments', 'create');

    $assetId = (int) ($body['assetId'] ?? 0);
    $employeeId = (int) ($body['employeeRecordId'] ?? 0);
    $dateIssued = trim((string) ($body['dateIssued'] ?? date('Y-m-d')));
    $conditionAtIssue = trim((string) ($body['conditionAtIssue'] ?? 'Excellent'));
    $issuanceNotes = trim((string) ($body['issuanceNotes'] ?? ''));

    if ($assetId <= 0 || $employeeId <= 0 || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateIssued)) {
        json_response(['error' => 'Valid asset, active employee, and issuance date are required.'], 422);
    }
    if (!in_array($conditionAtIssue, ALLOWED_CONDITIONS, true)) {
        json_response(['error' => 'Invalid condition grade selected.'], 422);
    }

    try {
        $pdo->beginTransaction();

        $assetStmt = $pdo->prepare('SELECT id, asset_tag, asset_name, status, assigned_employee_id FROM assets WHERE id = :id FOR UPDATE');
        $assetStmt->execute([':id' => $assetId]);
        $asset = $assetStmt->fetch();

        if (!$asset || $asset['status'] !== 'Available' || $asset['assigned_employee_id'] !== null) {
            $pdo->rollBack();
            json_response(['error' => 'Selected equipment is not available for issuance.'], 409);
        }

        $empStmt = $pdo->prepare('SELECT id, employee_code, full_name, department, branch, employment_status FROM employees WHERE id = :id LIMIT 1');
        $empStmt->execute([':id' => $employeeId]);
        $employee = $empStmt->fetch();

        if (!$employee || $employee['employment_status'] !== 'Active') {
            $pdo->rollBack();
            json_response(['error' => 'Equipment can only be issued to an Active employee.'], 422);
        }

        if (!in_array($employee['department'], ALLOWED_DEPARTMENTS, true) || !in_array($employee['branch'], ALLOWED_BRANCHES, true)) {
            $pdo->rollBack();
            json_response(['error' => 'Employee department or branch is invalid.'], 422);
        }

        $assignmentCode = sprintf('ASN-%s-%04d', date('Y'), random_int(1000, 9999));

        $insertStmt = $pdo->prepare(
            "INSERT INTO asset_assignments
                (assignment_code, asset_id, employee_id, issued_by_user_id, department, branch, date_issued, condition_at_issue, issuance_notes, status)
             VALUES
                (:code, :asset_id, :employee_id, :issued_by, :department, :branch, :date_issued, :condition_at_issue, :notes, 'Active')"
        );
        $insertStmt->execute([
            ':code' => $assignmentCode,
            ':asset_id' => $assetId,
            ':employee_id' => $employeeId,
            ':issued_by' => (int) $authUser['id'],
            ':department' => $employee['department'],
            ':branch' => $employee['branch'],
            ':date_issued' => $dateIssued,
            ':condition_at_issue' => $conditionAtIssue,
            ':notes' => $issuanceNotes !== '' ? $issuanceNotes : 'Standard equipment handoff verified prior to sign-off.',
        ]);

        $newAssignmentId = (int) $pdo->lastInsertId();

        $updateAssetStmt = $pdo->prepare(
            "UPDATE assets
             SET status = 'Assigned',
                 assigned_employee_id = :employee_id,
                 department = :department,
                 branch = :branch,
                 condition_grade = :condition_grade
             WHERE id = :asset_id"
        );
        $updateAssetStmt->execute([
            ':employee_id' => $employeeId,
            ':department' => $employee['department'],
            ':branch' => $employee['branch'],
            ':condition_grade' => $conditionAtIssue,
            ':asset_id' => $assetId,
        ]);

        log_activity(
            $pdo,
            (int) $authUser['id'],
            (string) $authUser['full_name'],
            (string) $authUser['role_name'],
            'Asset Assignment',
            'Issued equipment (' . $assignmentCode . ')',
            $asset['asset_tag'] . ' -> ' . $employee['full_name'] . ' (' . $employee['branch'] . ')'
        );

        $pdo->commit();
        json_response(['id' => $newAssignmentId, 'assignmentCode' => $assignmentCode], 201);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        json_response(['error' => 'Failed to issue asset. Transaction rolled back.'], 500);
    }
}

if ($action === 'return') {
    require_permission($pdo, $authUser, 'assignments', 'edit');

    $assignmentId = (int) ($body['assignmentId'] ?? 0);
    $returnDate = trim((string) ($body['returnDate'] ?? date('Y-m-d')));
    $returnCondition = trim((string) ($body['returnCondition'] ?? 'Good'));
    $restoredStatus = trim((string) ($body['restoredStatus'] ?? 'Available'));
    $inspectionNotes = trim((string) ($body['inspectionNotes'] ?? ''));

    if ($assignmentId <= 0 || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $returnDate) || $inspectionNotes === '') {
        json_response(['error' => 'Assignment ID, valid return date, and inspection notes are required.'], 422);
    }
    if (!in_array($returnCondition, ALLOWED_CONDITIONS, true) || !in_array($restoredStatus, ALLOWED_RESTORED_STATUSES, true)) {
        json_response(['error' => 'Invalid return condition or restored asset status.'], 422);
    }

    try {
        $pdo->beginTransaction();

        $assignStmt = $pdo->prepare(
            "SELECT aa.id, aa.assignment_code, aa.asset_id, aa.date_issued, aa.status,
                    a.asset_tag, e.full_name AS employee_name
             FROM asset_assignments aa
             INNER JOIN assets a ON a.id = aa.asset_id
             INNER JOIN employees e ON e.id = aa.employee_id
             WHERE aa.id = :id
             FOR UPDATE"
        );
        $assignStmt->execute([':id' => $assignmentId]);
        $assignment = $assignStmt->fetch();

        if (!$assignment || $assignment['status'] !== 'Active') {
            $pdo->rollBack();
            json_response(['error' => 'Active assignment record not found or already returned.'], 409);
        }

        if ($returnDate < $assignment['date_issued']) {
            $pdo->rollBack();
            json_response(['error' => 'Return date cannot precede issuance date.'], 422);
        }

        $returnCode = sprintf('RET-%s-%04d', date('Y'), random_int(1000, 9999));

        $insertReturn = $pdo->prepare(
            'INSERT INTO asset_returns
                (return_code, assignment_id, asset_id, received_by_user_id, return_date, return_condition, restored_status, inspection_notes)
             VALUES
                (:code, :assignment_id, :asset_id, :received_by, :return_date, :return_condition, :restored_status, :notes)'
        );
        $insertReturn->execute([
            ':code' => $returnCode,
            ':assignment_id' => $assignmentId,
            ':asset_id' => (int) $assignment['asset_id'],
            ':received_by' => (int) $authUser['id'],
            ':return_date' => $returnDate,
            ':return_condition' => $returnCondition,
            ':restored_status' => $restoredStatus,
            ':notes' => $inspectionNotes,
        ]);

        $closeAssign = $pdo->prepare(
            "UPDATE asset_assignments SET status = 'Returned', returned_at = :return_date WHERE id = :id"
        );
        $closeAssign->execute([':return_date' => $returnDate, ':id' => $assignmentId]);

        $restoreAsset = $pdo->prepare(
            'UPDATE assets
             SET assigned_employee_id = NULL,
                 status = :status,
                 condition_grade = :condition_grade
             WHERE id = :asset_id'
        );
        $restoreAsset->execute([
            ':status' => $restoredStatus,
            ':condition_grade' => $returnCondition,
            ':asset_id' => (int) $assignment['asset_id'],
        ]);

        log_activity(
            $pdo,
            (int) $authUser['id'],
            (string) $authUser['full_name'],
            (string) $authUser['role_name'],
            'Asset Assignment',
            'Processed return (' . $returnCode . ' -> ' . $restoredStatus . ')',
            $assignment['asset_tag'] . ' from ' . $assignment['employee_name']
        );

        $pdo->commit();
        json_response(['returnCode' => $returnCode, 'restoredStatus' => $restoredStatus], 201);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        json_response(['error' => 'Failed to process equipment return. Transaction rolled back.'], 500);
    }
}

json_response(['error' => 'Unsupported assignment action.'], 400);
