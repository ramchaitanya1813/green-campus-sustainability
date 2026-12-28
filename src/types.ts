import { Timestamp } from 'firebase/firestore';

export type UserRole = 'student' | 'admin' | 'worker';

export type WorkerField =
  | 'Plumber'
  | 'Electrician'
  | 'Gardener'
  | 'Waste Management'
  | 'Environmental Specialist'
  | 'General Maintenance';

export type WorkerRequestStatus = 'pending' | 'approved' | 'rejected';

export type WorkerTaskStatus =
  | 'Unassigned'
  | 'Assigned'
  | 'In Progress'
  | 'Work Completed'
  | 'Flagged as Fake';

export type AdminDesignation =
  | 'Principal'
  | 'Vice Principal'
  | 'Head of Department (HOD)'
  | 'Faculty'
  | 'Campus Administrator'
  | 'Maintenance Staff'
  | 'Sustainability Coordinator'
  | 'Other';

export type AdminRequestStatus = 'pending' | 'approved' | 'rejected';

export type ActivityType =
  | 'Environmental Report'
  | 'Green Activity'
  | 'Sustainability Challenge';

export type ActivityVerificationStatus = 'pending' | 'verified' | 'rejected';

export type IssueCategoryName =
  | 'Water Leakage'
  | 'Electricity Wastage'
  | 'Waste Management'
  | 'Poor Green Space Maintenance'
  | 'Environmental Pollution'
  | 'Other Environmental Issues';

export type IssuePriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export type IssueStatus = 'Pending' | 'In Progress' | 'Resolved';

export type TipCategoryName =
  | 'Save Water'
  | 'Save Electricity'
  | 'Waste Management'
  | 'Reduce Pollution'
  | 'Protect Green Spaces';

export interface StatusHistoryEntry {
  status: IssueStatus;
  remark: string;
  updatedBy: string;
  updatedAt: string; // ISO timestamp string
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  rollNumber?: string;
  department: string;
  year?: string;
  section?: string;
  phone: string;
  designation?: AdminDesignation | string;
  employeeId?: string;
  workerField?: WorkerField | string;
  fakeReportCount?: number;
  blocked?: boolean;
  blockedReason?: string;
  blockedAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface WorkerRecord {
  uid: string;
  name: string;
  email: string;
  field: WorkerField | string;
  phone: string;
  active: boolean;
  createdBy: string;
  createdAt: Timestamp;
}

export interface WorkerRequest {
  uid: string;
  name: string;
  email: string;
  field: WorkerField | string;
  phone: string;
  status: WorkerRequestStatus;
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: Timestamp;
  createdAt: Timestamp;
}

export interface AdminRecord {
  uid: string;
  email: string;
  designation?: AdminDesignation | string;
  department?: string;
  employeeId?: string;
  grantedBy: string;
  createdAt: Timestamp;
}

export interface AdminRequest {
  uid: string;
  name: string;
  email: string;
  designation: AdminDesignation | string;
  department: string;
  employeeId: string;
  status: AdminRequestStatus;
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: Timestamp;
  createdAt: Timestamp;
}

export interface StudentRankingEntry {
  uid: string;
  name: string;
  rollNumber?: string;
  department: string;
  year?: string;
  section?: string;
  verifiedPoints: number;
  verifiedActivities: number;
  verifiedReports: number;
  resolvedReports: number;
  fakeReportCount?: number;
  blocked?: boolean;
  ratingSum?: number;
  ratingCount?: number;
  updatedAt: Timestamp;
}

export interface GreenActivity {
  activityId: string;
  studentUid: string;
  studentName: string;
  rollNumber?: string;
  activityType: ActivityType;
  sourceReportId?: string;
  description: string;
  points: number;
  verificationStatus: ActivityVerificationStatus;
  department: string;
  year?: string;
  section?: string;
  createdAt: Timestamp;
  verifiedBy?: string;
  verifiedAt?: Timestamp;
}

export interface PointsTransaction {
  transactionId: string;
  studentUid: string;
  activityId: string;
  points: number;
  reason: string;
  department?: string;
  year?: string;
  section?: string;
  createdAt: Timestamp;
  verifiedBy: string;
}

export interface CampusReport {
  reportId: string;
  userId: string;
  reporterName: string;
  department?: string;
  year?: string;
  section?: string;
  verifiedForPoints?: boolean;
  title: string;
  category: IssueCategoryName;
  description: string;
  location: string;
  building: string;
  latitude?: number;
  longitude?: number;
  priority: IssuePriority;
  observedDate: string; // YYYY-MM-DD
  status: IssueStatus;
  adminRemarks: string;
  resolutionNotes: string;
  assignedWorkerUid?: string;
  assignedWorkerName?: string;
  assignedWorkerField?: WorkerField | string;
  workerStatus?: WorkerTaskStatus;
  workerNotes?: string;
  workerUpdatedAt?: Timestamp;
  hasStudentPhoto?: boolean;
  hasWorkerPhoto?: boolean;
  fakeReportFlagged?: boolean;
  fakeReportConfirmed?: boolean;
  reportRating?: number;
  statusHistory: StatusHistoryEntry[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ReportPhotoDoc {
  reportId: string;
  studentUid: string;
  workerUid?: string;
  studentPhoto?: string;
  workerPhoto?: string;
  updatedAt: Timestamp;
}

export interface ActiveIssueLock {
  dedupeKey: string;
  reportId: string;
  location: string;
  building: string;
  category: IssueCategoryName;
  status: IssueStatus;
  duplicateCount?: number;
  lastDuplicateAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SustainabilityTip {
  tipId: string;
  title: string;
  description: string;
  category: TipCategoryName;
  impactNote: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface IssueCategoryDoc {
  categoryId: string;
  name: string;
  description: string;
  targetResolutionHours: number;
  active: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CampusAnnouncement {
  announcementId: string;
  title: string;
  body: string;
  category: string;
  createdBy: string;
  createdAt: Timestamp;
}

export interface CampusSettings {
  campusName: string;
  contactEmail: string;
  academicYear: string;
  officeLocation: string;
  updatedBy: string;
  updatedAt: Timestamp;
}

export interface PublicCampusStats {
  totalReports: number;
  pendingReports: number;
  inProgressReports: number;
  resolvedReports: number;
  updatedAt: Timestamp;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}
