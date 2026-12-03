-- ============================================================================
-- IT Inventory Management System — Phase 5: Asset Assignment & Returns Schema
-- Engine: MySQL 8.0+ / MariaDB 10.6+ (InnoDB, utf8mb4)
-- Depends on: php/user_security/schema.sql (users, roles, activity_logs)
-- ============================================================================

USE `it_inventory_db`;

-- ----------------------------------------------------------------------------
-- 1. employees (Custodian directory linked by asset_assignments)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `employees` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `employee_code` VARCHAR(30) NOT NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `department` ENUM(
    'IT',
    'Accounting',
    'Purchasing',
    'Audit',
    'Pawnshop',
    'Gemline',
    'CCTV'
  ) NOT NULL,
  `position` VARCHAR(120) NOT NULL,
  `branch` ENUM(
    'Admin',
    'Galvan Branch',
    'Branch I',
    'Mayombo Branch',
    'Branch II',
    'Main Branch',
    'Binmaley Branch'
  ) NOT NULL,
  `contact_number` VARCHAR(40) NULL DEFAULT NULL,
  `company_email` VARCHAR(120) NOT NULL,
  `employment_status` ENUM('Active', 'On Leave', 'Resigned', 'Terminated') NOT NULL DEFAULT 'Active',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_employees_code` (`employee_code`),
  UNIQUE KEY `uq_employees_email` (`company_email`),
  KEY `idx_employees_branch_dept` (`branch`, `department`),
  KEY `idx_employees_status` (`employment_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. assets (IT Hardware inventory table)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `assets` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `asset_tag` VARCHAR(40) NOT NULL,
  `asset_name` VARCHAR(160) NOT NULL,
  `category` VARCHAR(60) NOT NULL,
  `brand` VARCHAR(80) NOT NULL,
  `model` VARCHAR(100) NOT NULL,
  `serial_number` VARCHAR(80) NOT NULL,
  `department` ENUM(
    'IT',
    'Accounting',
    'Purchasing',
    'Audit',
    'Pawnshop',
    'Gemline',
    'CCTV'
  ) NOT NULL,
  `branch` ENUM(
    'Admin',
    'Galvan Branch',
    'Branch I',
    'Mayombo Branch',
    'Branch II',
    'Main Branch',
    'Binmaley Branch'
  ) NOT NULL,
  `assigned_employee_id` INT UNSIGNED NULL DEFAULT NULL,
  `status` ENUM('Available', 'Assigned', 'Under Maintenance', 'Defective', 'Retired') NOT NULL DEFAULT 'Available',
  `condition_grade` ENUM('Excellent', 'Good', 'Fair', 'Poor') NOT NULL DEFAULT 'Excellent',
  `purchase_date` DATE NULL DEFAULT NULL,
  `purchase_cost` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_assets_tag` (`asset_tag`),
  KEY `idx_assets_status` (`status`),
  KEY `idx_assets_branch_dept` (`branch`, `department`),
  KEY `idx_assets_employee` (`assigned_employee_id`),
  CONSTRAINT `fk_assets_assigned_employee`
    FOREIGN KEY (`assigned_employee_id`) REFERENCES `employees` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. asset_assignments (Formal equipment issuance ledger)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `asset_assignments` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `assignment_code` VARCHAR(30) NOT NULL,
  `asset_id` INT UNSIGNED NOT NULL,
  `employee_id` INT UNSIGNED NOT NULL,
  `issued_by_user_id` INT UNSIGNED NULL DEFAULT NULL,
  `department` ENUM(
    'IT',
    'Accounting',
    'Purchasing',
    'Audit',
    'Pawnshop',
    'Gemline',
    'CCTV'
  ) NOT NULL,
  `branch` ENUM(
    'Admin',
    'Galvan Branch',
    'Branch I',
    'Mayombo Branch',
    'Branch II',
    'Main Branch',
    'Binmaley Branch'
  ) NOT NULL,
  `date_issued` DATE NOT NULL,
  `condition_at_issue` ENUM('Excellent', 'Good', 'Fair', 'Poor') NOT NULL DEFAULT 'Excellent',
  `issuance_notes` TEXT NULL,
  `status` ENUM('Active', 'Returned') NOT NULL DEFAULT 'Active',
  `returned_at` DATE NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_assignment_code` (`assignment_code`),
  KEY `idx_assignments_asset` (`asset_id`),
  KEY `idx_assignments_employee` (`employee_id`),
  KEY `idx_assignments_status` (`status`),
  KEY `idx_assignments_branch_dept` (`branch`, `department`),
  CONSTRAINT `fk_assignments_asset`
    FOREIGN KEY (`asset_id`) REFERENCES `assets` (`id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `fk_assignments_employee`
    FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `fk_assignments_issued_by`
    FOREIGN KEY (`issued_by_user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. asset_returns (Equipment return inspection & stock restoration log)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `asset_returns` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `return_code` VARCHAR(30) NOT NULL,
  `assignment_id` INT UNSIGNED NOT NULL,
  `asset_id` INT UNSIGNED NOT NULL,
  `received_by_user_id` INT UNSIGNED NULL DEFAULT NULL,
  `return_date` DATE NOT NULL,
  `return_condition` ENUM('Excellent', 'Good', 'Fair', 'Poor') NOT NULL,
  `restored_status` ENUM('Available', 'Under Maintenance', 'Defective') NOT NULL DEFAULT 'Available',
  `inspection_notes` TEXT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_return_code` (`return_code`),
  UNIQUE KEY `uq_return_assignment` (`assignment_id`),
  KEY `idx_returns_asset` (`asset_id`),
  KEY `idx_returns_date` (`return_date`),
  CONSTRAINT `fk_returns_assignment`
    FOREIGN KEY (`assignment_id`) REFERENCES `asset_assignments` (`id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `fk_returns_asset`
    FOREIGN KEY (`asset_id`) REFERENCES `assets` (`id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `fk_returns_received_by`
    FOREIGN KEY (`received_by_user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
