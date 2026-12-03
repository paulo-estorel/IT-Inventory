export type NavModuleId =
  | 'dashboard'
  | 'assets'
  | 'employees'
  | 'assignments'
  | 'maintenance'
  | 'software'
  | 'supplies'
  | 'reports'
  | 'users'
  | 'notifications';

export type AssetStatus =
  | 'Available'
  | 'Assigned'
  | 'Under Maintenance'
  | 'Defective'
  | 'Retired';

export type AssetCondition = 'Excellent' | 'Good' | 'Fair' | 'Poor';

export type AssetCategory =
  | 'System Unit'
  | 'Laptops'
  | 'Printers'
  | 'Scanners'
  | 'Monitors'
  | 'Keyboards'
  | 'Mouse'
  | 'Routers'
  | 'Switches'
  | 'Servers'
  | 'CCTV Equipment'
  | 'UPS'
  | 'AVR'
  | 'Other IT Equipment';

export interface AssetRecord {
  id: number;
  assetTag: string;
  assetName: string;
  category: AssetCategory;
  brand: string;
  model: string;
  serialNumber: string;
  hostname: string;
  processor: string;
  motherboard?: string;
  ram: string;
  storageCapacity: string;
  gpu?: string;
  operatingSystem: string;
  officeVersion: string;
  ipAddress: string;
  macAddress: string;
  purchaseDate: string;
  purchaseCost: number;
  supplier: string;
  warrantyExpiration: string;
  department: string;
  branch: string;
  assignedEmployee: string | null;
  status: AssetStatus;
  condition: AssetCondition;
  remarks: string;
  dateCreated: string;
  lastUpdated: string;
}

export type AssignmentStatus = 'Active' | 'Returned';

export type RestoredAssetStatus =
  | 'Available'
  | 'Under Maintenance'
  | 'Defective';

export interface AssignmentRecord {
  id: number;
  assignmentCode: string;
  assetId?: number;
  assetTag: string;
  assetName: string;
  category: string;
  serialNumber?: string;
  employeeRecordId?: number;
  employeeName: string;
  employeeId: string;
  department: string;
  branch: string;
  dateIssued: string;
  issuedBy: string;
  conditionAtIssue: AssetCondition;
  issuanceNotes?: string;
  status?: AssignmentStatus;
  returnedAt?: string | null;
}

export interface AssetReturnRecord {
  id: number;
  returnCode: string;
  assignmentId: number;
  assignmentCode: string;
  assetId: number;
  assetTag: string;
  assetName: string;
  category: string;
  serialNumber: string;
  employeeName: string;
  employeeId: string;
  department: string;
  branch: string;
  dateIssued: string;
  returnDate: string;
  conditionAtIssue: AssetCondition;
  returnCondition: AssetCondition;
  restoredStatus: RestoredAssetStatus;
  receivedBy: string;
  inspectionNotes: string;
  dateCreated: string;
}

export interface ActivityLogRecord {
  id: number;
  timestamp: string;
  actorName: string;
  actorRole: 'Super Admin' | 'IT Administrator' | 'IT Staff' | 'Viewer';
  module: string;
  action: string;
  target: string;
  ipAddress: string;
}

export interface SystemNotification {
  id: number;
  category:
    | 'Warranty Expiration'
    | 'Low Stock'
    | 'Under Maintenance'
    | 'Defective Equipment'
    | 'Expired Software License';
  severity: 'Critical' | 'Warning' | 'Info';
  title: string;
  detail: string;
  timestamp: string;
  read: boolean;
}

export interface UserProfile {
  fullName: string;
  email: string;
  role: 'Super Admin' | 'IT Administrator' | 'IT Staff' | 'Viewer';
  branch: string;
  department: string;
  avatarUrl: string;
}

export interface ModuleBlueprint {
  id: NavModuleId;
  title: string;
  phase: string;
  summary: string;
  tables: string[];
  capabilities: string[];
}

export type EmploymentStatus = 'Active' | 'On Leave' | 'Resigned' | 'Terminated';

export interface EmployeeRecord {
  id: number;
  employeeCode: string;
  fullName: string;
  department: string;
  position: string;
  branch: string;
  contactNumber: string;
  companyEmail: string;
  employmentStatus: EmploymentStatus;
  dateCreated: string;
  lastUpdated: string;
}

export type RepairStatus =
  | 'Pending'
  | 'In Progress'
  | 'Completed'
  | 'For Replacement'
  | 'Not Repairable';

export interface MaintenanceRecord {
  id: number;
  ticketCode: string;
  assetId: number;
  assetTag: string;
  assetName: string;
  assetCategory: AssetCategory;
  branch: string;
  maintenanceDate: string;
  reportedIssue: string;
  troubleshootingPerformed: string;
  repairStatus: RepairStatus;
  technicianAssigned: string;
  repairCost: number;
  dateCreated: string;
  lastUpdated: string;
}

export type LicenseType =
  | 'Subscription'
  | 'Perpetual'
  | 'Volume / MAK'
  | 'OEM'
  | 'Open Source';

export type SoftwareLicenseStatus =
  | 'Active'
  | 'Expiring Soon'
  | 'Expired'
  | 'Unassigned'
  | 'Revoked';

export interface SoftwareLicenseRecord {
  id: number;
  softwareName: string;
  softwareVersion: string;
  licenseType: LicenseType;
  licenseKey: string;
  numberOfLicenses: number;
  installationDate: string;
  expirationDate: string | null;
  assignedComputer: string | null;
  assignedEmployee: string | null;
  status: SoftwareLicenseStatus;
  dateCreated: string;
  lastUpdated: string;
}

export type SupplyCategory =
  | 'Printer Ink'
  | 'Toner'
  | 'LAN Cables'
  | 'HDMI Cables'
  | 'Keyboard'
  | 'Mouse'
  | 'Flash Drives'
  | 'Other IT Supplies';

export interface SupplyItemRecord {
  id: number;
  itemCode: string;
  itemName: string;
  category: SupplyCategory;
  branch: string;
  unit: string;
  currentStock: number;
  minStockLevel: number;
  lastRestockedDate: string;
  dateCreated: string;
  lastUpdated: string;
}

export type UserRole =
  | 'Super Admin'
  | 'IT Administrator'
  | 'IT Staff'
  | 'Viewer';

export type UserAccountStatus = 'Active' | 'Locked' | 'Inactive';

export type PermissionModule =
  | 'dashboard'
  | 'assets'
  | 'employees'
  | 'assignments'
  | 'maintenance'
  | 'software'
  | 'supplies'
  | 'reports'
  | 'users';

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete' | 'export';

export type RolePermissionMatrix = Record<
  UserRole,
  Record<PermissionModule, Record<PermissionAction, boolean>>
>;

export interface SystemUserRecord {
  id: number;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  department: string;
  branch: string;
  status: UserAccountStatus;
  mfaEnabled: boolean;
  lastLoginAt: string | null;
  passwordUpdatedAt: string;
  dateCreated: string;
  lastUpdated: string;
}

export interface StockTransactionRecord {
  id: number;
  supplyId: number;
  itemCode: string;
  itemName: string;
  transactionType: 'IN' | 'OUT';
  quantity: number;
  unit: string;
  department: string;
  branch: string;
  performedBy: string;
  remarks: string;
  transactionDate: string;
}
