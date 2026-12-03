-- ============================================================================
-- IT Inventory Management System — Phase 2: User Management & Security Schema
-- Engine: MySQL 8.0+ / MariaDB 10.6+ (InnoDB, utf8mb4)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `it_inventory_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `it_inventory_db`;

-- ----------------------------------------------------------------------------
-- 1. roles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `roles` (
  `id` TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `role_name` VARCHAR(50) NOT NULL,
  `description` VARCHAR(255) NOT NULL,
  `is_system_protected` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_roles_role_name` (`role_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. role_permissions (Granular module + action RBAC matrix)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `role_permissions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `role_id` TINYINT UNSIGNED NOT NULL,
  `module_key` ENUM(
    'dashboard',
    'assets',
    'employees',
    'assignments',
    'maintenance',
    'software',
    'supplies',
    'reports',
    'users'
  ) NOT NULL,
  `can_view` TINYINT(1) NOT NULL DEFAULT 0,
  `can_create` TINYINT(1) NOT NULL DEFAULT 0,
  `can_edit` TINYINT(1) NOT NULL DEFAULT 0,
  `can_delete` TINYINT(1) NOT NULL DEFAULT 0,
  `can_export` TINYINT(1) NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_role_module` (`role_id`, `module_key`),
  CONSTRAINT `fk_role_permissions_role`
    FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. users
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `role_id` TINYINT UNSIGNED NOT NULL,
  `username` VARCHAR(50) NOT NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(120) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `department` ENUM(
    'IT',
    'Accounting',
    'Purchasing',
    'Audit',
    'Pawnshop',
    'Gemline',
    'CCTV'
  ) NOT NULL DEFAULT 'IT',
  `branch` ENUM(
    'Admin',
    'Galvan Branch',
    'Branch I',
    'Mayombo Branch',
    'Branch II',
    'Main Branch',
    'Binmaley Branch'
  ) NOT NULL DEFAULT 'Admin',
  `status` ENUM('Active', 'Locked', 'Inactive') NOT NULL DEFAULT 'Active',
  `mfa_enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `failed_login_attempts` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `locked_until` DATETIME NULL DEFAULT NULL,
  `last_login_at` DATETIME NULL DEFAULT NULL,
  `password_updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_username` (`username`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role_id` (`role_id`),
  KEY `idx_users_branch_dept` (`branch`, `department`),
  KEY `idx_users_status` (`status`),
  CONSTRAINT `fk_users_role`
    FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. activity_logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `activity_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NULL DEFAULT NULL,
  `actor_name` VARCHAR(120) NOT NULL,
  `actor_role` VARCHAR(50) NOT NULL,
  `module` VARCHAR(60) NOT NULL,
  `action` VARCHAR(160) NOT NULL,
  `target_label` VARCHAR(190) NOT NULL,
  `ip_address` VARCHAR(45) NOT NULL,
  `user_agent` VARCHAR(255) NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_activity_logs_user_id` (`user_id`),
  KEY `idx_activity_logs_module` (`module`),
  KEY `idx_activity_logs_created_at` (`created_at`),
  CONSTRAINT `fk_activity_logs_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Seed Default Roles
-- ----------------------------------------------------------------------------
INSERT INTO `roles` (`id`, `role_name`, `description`, `is_system_protected`) VALUES
  (1, 'Super Admin', 'Unrestricted administrative, RBAC, and audit authority across all branches.', 1),
  (2, 'IT Administrator', 'Full asset, employee, maintenance, software, and supply administration.', 0),
  (3, 'IT Staff', 'Operational inventory handling, asset issuing, and repair ticket updates.', 0),
  (4, 'Viewer', 'Read-only access for audit compliance and branch visibility.', 0)
ON DUPLICATE KEY UPDATE
  `description` = VALUES(`description`),
  `is_system_protected` = VALUES(`is_system_protected`);

-- ----------------------------------------------------------------------------
-- Seed Default RBAC Matrix
-- ----------------------------------------------------------------------------
INSERT INTO `role_permissions`
  (`role_id`, `module_key`, `can_view`, `can_create`, `can_edit`, `can_delete`, `can_export`)
VALUES
  -- Super Admin (1)
  (1, 'dashboard',   1, 1, 1, 1, 1),
  (1, 'assets',      1, 1, 1, 1, 1),
  (1, 'employees',   1, 1, 1, 1, 1),
  (1, 'assignments', 1, 1, 1, 1, 1),
  (1, 'maintenance', 1, 1, 1, 1, 1),
  (1, 'software',    1, 1, 1, 1, 1),
  (1, 'supplies',    1, 1, 1, 1, 1),
  (1, 'reports',     1, 1, 1, 1, 1),
  (1, 'users',       1, 1, 1, 1, 1),

  -- IT Administrator (2)
  (2, 'dashboard',   1, 0, 0, 0, 1),
  (2, 'assets',      1, 1, 1, 1, 1),
  (2, 'employees',   1, 1, 1, 1, 1),
  (2, 'assignments', 1, 1, 1, 1, 1),
  (2, 'maintenance', 1, 1, 1, 1, 1),
  (2, 'software',    1, 1, 1, 1, 1),
  (2, 'supplies',    1, 1, 1, 1, 1),
  (2, 'reports',     1, 1, 0, 0, 1),
  (2, 'users',       1, 1, 1, 0, 1),

  -- IT Staff (3)
  (3, 'dashboard',   1, 0, 0, 0, 0),
  (3, 'assets',      1, 1, 1, 0, 1),
  (3, 'employees',   1, 0, 0, 0, 0),
  (3, 'assignments', 1, 1, 1, 0, 1),
  (3, 'maintenance', 1, 1, 1, 0, 1),
  (3, 'software',    1, 1, 1, 0, 0),
  (3, 'supplies',    1, 1, 1, 0, 1),
  (3, 'reports',     1, 0, 0, 0, 1),
  (3, 'users',       0, 0, 0, 0, 0),

  -- Viewer (4)
  (4, 'dashboard',   1, 0, 0, 0, 0),
  (4, 'assets',      1, 0, 0, 0, 1),
  (4, 'employees',   1, 0, 0, 0, 0),
  (4, 'assignments', 1, 0, 0, 0, 0),
  (4, 'maintenance', 1, 0, 0, 0, 0),
  (4, 'software',    1, 0, 0, 0, 0),
  (4, 'supplies',    1, 0, 0, 0, 0),
  (4, 'reports',     1, 0, 0, 0, 1),
  (4, 'users',       0, 0, 0, 0, 0)
ON DUPLICATE KEY UPDATE
  `can_view` = VALUES(`can_view`),
  `can_create` = VALUES(`can_create`),
  `can_edit` = VALUES(`can_edit`),
  `can_delete` = VALUES(`can_delete`),
  `can_export` = VALUES(`can_export`);
