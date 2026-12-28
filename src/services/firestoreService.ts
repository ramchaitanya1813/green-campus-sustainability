import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ACTIVITY_POINTS,
  buildIssueDedupeKey,
  DUPLICATE_ISSUE_ERROR_MESSAGE,
  isValidPhoneNumber,
  isValidStudentRollNumber,
  normalizeDepartmentKey,
  normalizeRollNumber,
  PHONE_ERROR_MESSAGE,
  SEED_ANNOUNCEMENTS,
  SEED_CATEGORIES,
  SEED_SUSTAINABILITY_TIPS,
  STUDENT_ROLL_ERROR_MESSAGE,
} from '../constants';
import { db, handleFirestoreError } from '../firebase';
import {
  ActivityType,
  AdminDesignation,
  AdminRecord,
  AdminRequest,
  CampusAnnouncement,
  CampusReport,
  CampusSettings,
  GreenActivity,
  IssueCategoryDoc,
  IssueCategoryName,
  IssuePriority,
  IssueStatus,
  OperationType,
  PointsTransaction,
  PublicCampusStats,
  ReportPhotoDoc,
  StatusHistoryEntry,
  StudentRankingEntry,
  SustainabilityTip,
  TipCategoryName,
  UserProfile,
  UserRole,
  WorkerField,
  WorkerRecord,
  WorkerRequest,
  WorkerTaskStatus,
} from '../types';

export function generateSafeId(prefix: string): string {
  const stamp = Date.now().toString(36).toUpperCase();
  let entropy: string;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    entropy = crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase();
  } else if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(6);
    crypto.getRandomValues(buf);
    entropy = Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  } else {
    entropy = Math.random().toString(36).slice(2, 10).toUpperCase();
  }
  return `${prefix}-${stamp}-${entropy}`;
}

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAdminRecord(uid: string): Promise<AdminRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists() ? (snap.data() as AdminRecord) : null;
  } catch {
    return null;
  }
}

export async function checkIsAdminRecord(uid: string): Promise<boolean> {
  const rec = await fetchAdminRecord(uid);
  return Boolean(rec);
}

export async function fetchOwnAdminRequest(uid: string): Promise<AdminRequest | null> {
  try {
    const snap = await getDoc(doc(db, 'adminRequests', uid));
    return snap.exists() ? (snap.data() as AdminRequest) : null;
  } catch {
    return null;
  }
}

export async function createStudentProfileWithRollLock(params: {
  uid: string;
  name: string;
  email: string;
  rollNumber: string;
  department: string;
  year: string;
  section: string;
  phone: string;
}): Promise<UserProfile> {
  const normalizedRoll = normalizeRollNumber(params.rollNumber);
  if (!isValidStudentRollNumber(normalizedRoll)) {
    throw new Error(STUDENT_ROLL_ERROR_MESSAGE);
  }
  const cleanPhone = params.phone.trim();
  if (!isValidPhoneNumber(cleanPhone, true)) {
    throw new Error(PHONE_ERROR_MESSAGE);
  }

  const rollRef = doc(db, 'rollNumbers', normalizedRoll);
  const userRef = doc(db, 'users', params.uid);
  const rankingRef = doc(db, 'studentRankings', params.uid);
  const dept = normalizeDepartmentKey(params.department);

  try {
    await runTransaction(db, async (tx) => {
      const existingRoll = await tx.get(rollRef);
      if (existingRoll.exists()) {
        throw new Error('ROLL_NUMBER_EXISTS');
      }

      tx.set(rollRef, {
        rollNumber: normalizedRoll,
        uid: params.uid,
        createdAt: serverTimestamp(),
      });

      tx.set(userRef, {
        uid: params.uid,
        name: sanitizeText(params.name, 100),
        email: params.email.trim(),
        role: 'student' as UserRole,
        rollNumber: normalizedRoll,
        department: dept,
        year: sanitizeText(params.year, 20),
        section: sanitizeText(params.section, 20),
        phone: cleanPhone,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(rankingRef, {
        uid: params.uid,
        name: sanitizeText(params.name, 100),
        rollNumber: normalizedRoll,
        department: dept,
        year: sanitizeText(params.year, 20),
        section: sanitizeText(params.section, 20),
        verifiedPoints: 0,
        verifiedActivities: 0,
        verifiedReports: 0,
        resolvedReports: 0,
        updatedAt: serverTimestamp(),
      });
    });

    const snap = await getDoc(userRef);
    return snap.data() as UserProfile;
  } catch (error) {
    if (error instanceof Error && error.message === 'ROLL_NUMBER_EXISTS') {
      throw new Error('This student roll number is already registered. Please verify your roll number or log in.');
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function claimStudentRollNumber(params: {
  uid: string;
  name: string;
  rollNumber: string;
  department: string;
  year: string;
  section: string;
  phone: string;
}): Promise<void> {
  const normalizedRoll = normalizeRollNumber(params.rollNumber);
  if (!isValidStudentRollNumber(normalizedRoll)) {
    throw new Error(STUDENT_ROLL_ERROR_MESSAGE);
  }
  const cleanPhone = params.phone.trim();
  if (!isValidPhoneNumber(cleanPhone, true)) {
    throw new Error(PHONE_ERROR_MESSAGE);
  }
  const rollRef = doc(db, 'rollNumbers', normalizedRoll);
  const userRef = doc(db, 'users', params.uid);
  const rankingRef = doc(db, 'studentRankings', params.uid);
  const dept = normalizeDepartmentKey(params.department);

  try {
    await runTransaction(db, async (tx) => {
      const existingRoll = await tx.get(rollRef);
      if (existingRoll.exists() && existingRoll.data().uid !== params.uid) {
        throw new Error('ROLL_NUMBER_EXISTS');
      }
      const rankingSnap = await tx.get(rankingRef);
      if (!existingRoll.exists()) {
        tx.set(rollRef, {
          rollNumber: normalizedRoll,
          uid: params.uid,
          createdAt: serverTimestamp(),
        });
      }
      tx.update(userRef, {
        name: sanitizeText(params.name, 100),
        rollNumber: normalizedRoll,
        department: dept,
        year: sanitizeText(params.year, 20),
        section: sanitizeText(params.section, 20),
        phone: cleanPhone,
        updatedAt: serverTimestamp(),
      });
      if (!rankingSnap.exists()) {
        tx.set(rankingRef, {
          uid: params.uid,
          name: sanitizeText(params.name, 100),
          rollNumber: normalizedRoll,
          department: dept,
          year: sanitizeText(params.year, 20),
          section: sanitizeText(params.section, 20),
          verifiedPoints: 0,
          verifiedActivities: 0,
          verifiedReports: 0,
          resolvedReports: 0,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'ROLL_NUMBER_EXISTS') {
      throw new Error('This student roll number is already registered to another account.');
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function submitAdminRequest(params: {
  uid: string;
  name: string;
  email: string;
  designation: AdminDesignation | string;
  department: string;
  employeeId: string;
}): Promise<AdminRequest> {
  const reqRef = doc(db, 'adminRequests', params.uid);
  const payload = {
    uid: params.uid,
    name: sanitizeText(params.name, 100),
    email: params.email.trim(),
    designation: sanitizeText(params.designation, 80),
    department: normalizeDepartmentKey(params.department),
    employeeId: sanitizeText(params.employeeId, 40),
    status: 'pending' as const,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(reqRef, payload);
    const snap = await getDoc(reqRef);
    return snap.data() as AdminRequest;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `adminRequests/${params.uid}`);
  }
}

export async function fetchAllAdminRequests(): Promise<AdminRequest[]> {
  const path = 'adminRequests';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as AdminRequest)
      .sort((a, b) => {
        const ta = a.createdAt && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function reviewAdminRequest(params: {
  request: AdminRequest;
  decision: 'approved' | 'rejected';
  reviewNote: string;
  reviewerUid: string;
}): Promise<void> {
  const reqRef = doc(db, 'adminRequests', params.request.uid);
  const userRef = doc(db, 'users', params.request.uid);
  const adminRef = doc(db, 'admins', params.request.uid);

  try {
    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);

      tx.update(reqRef, {
        status: params.decision,
        reviewNote: sanitizeText(params.reviewNote || '', 400),
        reviewedBy: params.reviewerUid,
        reviewedAt: serverTimestamp(),
      });

      if (params.decision === 'approved') {
        tx.set(adminRef, {
          uid: params.request.uid,
          email: params.request.email,
          designation: params.request.designation,
          department: params.request.department,
          employeeId: params.request.employeeId || '',
          grantedBy: params.reviewerUid,
          createdAt: serverTimestamp(),
        });

        if (userSnap.exists()) {
          tx.update(userRef, {
            role: 'admin',
            designation: params.request.designation,
            department: params.request.department,
            employeeId: params.request.employeeId || '',
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.set(userRef, {
            uid: params.request.uid,
            name: params.request.name,
            email: params.request.email,
            role: 'admin',
            department: params.request.department,
            phone: '',
            designation: params.request.designation,
            employeeId: params.request.employeeId || '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `adminRequests/${params.request.uid}`);
  }
}

export async function updateOwnProfile(
  uid: string,
  payload: {
    name: string;
    department: string;
    phone: string;
    year?: string;
    section?: string;
  },
): Promise<void> {
  const path = `users/${uid}`;
  const cleanPhone = payload.phone.trim();
  if (!isValidPhoneNumber(cleanPhone, true)) {
    throw new Error(PHONE_ERROR_MESSAGE);
  }
  const dept = normalizeDepartmentKey(payload.department);
  try {
    const batch = writeBatch(db);
    const updateData: Record<string, unknown> = {
      name: sanitizeText(payload.name, 100),
      department: dept,
      phone: cleanPhone,
      updatedAt: serverTimestamp(),
    };
    if (payload.year !== undefined) updateData.year = sanitizeText(payload.year, 20);
    if (payload.section !== undefined) updateData.section = sanitizeText(payload.section, 20);

    batch.update(doc(db, 'users', uid), updateData);

    const rankingRef = doc(db, 'studentRankings', uid);
    const rankingSnap = await getDoc(rankingRef);
    if (rankingSnap.exists()) {
      const rankUpdate: Record<string, unknown> = {
        name: sanitizeText(payload.name, 100),
        department: dept,
        updatedAt: serverTimestamp(),
      };
      if (payload.year !== undefined) rankUpdate.year = sanitizeText(payload.year, 20);
      if (payload.section !== undefined) rankUpdate.section = sanitizeText(payload.section, 20);
      batch.update(rankingRef, rankUpdate);
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function ensureStudentRankingDoc(profile: UserProfile): Promise<void> {
  if (profile.role !== 'student') return;
  const rankingRef = doc(db, 'studentRankings', profile.uid);
  try {
    const snap = await getDoc(rankingRef);
    if (!snap.exists()) {
      await setDoc(rankingRef, {
        uid: profile.uid,
        name: sanitizeText(profile.name, 100),
        rollNumber: profile.rollNumber || '',
        department: normalizeDepartmentKey(profile.department),
        year: profile.year || '',
        section: profile.section || '',
        verifiedPoints: 0,
        verifiedActivities: 0,
        verifiedReports: 0,
        resolvedReports: 0,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking sync
  }
}

export async function fetchAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(300));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as UserProfile)
      .sort((a, b) => {
        const ta = a.createdAt && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateUserRole(
  targetUser: UserProfile,
  newRole: UserRole,
  grantedByUid: string,
  extra?: { designation?: string; department?: string; employeeId?: string },
): Promise<void> {
  const path = `users/${targetUser.uid}`;
  try {
    const batch = writeBatch(db);
    const designation = extra?.designation || targetUser.designation || 'Campus Administrator';
    const department = normalizeDepartmentKey(extra?.department || targetUser.department || 'All Departments');
    const employeeId = extra?.employeeId ?? targetUser.employeeId ?? '';

    batch.update(doc(db, 'users', targetUser.uid), {
      role: newRole,
      ...(newRole === 'admin' ? { designation, department, employeeId } : {}),
      updatedAt: serverTimestamp(),
    });
    const adminRef = doc(db, 'admins', targetUser.uid);
    if (newRole === 'admin') {
      batch.set(adminRef, {
        uid: targetUser.uid,
        email: targetUser.email,
        designation,
        department,
        employeeId,
        grantedBy: grantedByUid,
        createdAt: serverTimestamp(),
      });
    } else {
      batch.delete(adminRef);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAllRankings(): Promise<StudentRankingEntry[]> {
  const path = 'studentRankings';
  try {
    const q = query(collection(db, path), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StudentRankingEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStudentRanking(uid: string): Promise<StudentRankingEntry | null> {
  const path = `studentRankings/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'studentRankings', uid));
    return snap.exists() ? (snap.data() as StudentRankingEntry) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitGreenActivity(params: {
  studentUid: string;
  studentName: string;
  rollNumber?: string;
  activityType: Exclude<ActivityType, 'Environmental Report'>;
  description: string;
  department: string;
  year?: string;
  section?: string;
}): Promise<string> {
  const activityId = generateSafeId('ACT');
  const points = ACTIVITY_POINTS[params.activityType];
  const path = `greenActivities/${activityId}`;
  try {
    await setDoc(doc(db, 'greenActivities', activityId), {
      activityId,
      studentUid: params.studentUid,
      studentName: sanitizeText(params.studentName, 100),
      rollNumber: params.rollNumber || '',
      activityType: params.activityType,
      sourceReportId: '',
      description: sanitizeText(params.description, 600),
      points,
      verificationStatus: 'pending',
      department: normalizeDepartmentKey(params.department),
      year: params.year || '',
      section: params.section || '',
      createdAt: serverTimestamp(),
    });
    return activityId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchStudentActivities(uid: string): Promise<GreenActivity[]> {
  const path = 'greenActivities';
  try {
    const q = query(collection(db, path), where('studentUid', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as GreenActivity)
      .sort((a, b) => {
        const ta = a.createdAt && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStudentTransactions(uid: string): Promise<PointsTransaction[]> {
  const path = 'pointsTransactions';
  try {
    const q = query(collection(db, path), where('studentUid', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as PointsTransaction)
      .sort((a, b) => {
        const ta = a.createdAt && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllActivitiesForAdmin(departmentScope?: string): Promise<GreenActivity[]> {
  const path = 'greenActivities';
  try {
    const q = departmentScope
      ? query(collection(db, path), where('department', '==', normalizeDepartmentKey(departmentScope)), limit(250))
      : query(collection(db, path), limit(250));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as GreenActivity)
      .sort((a, b) => {
        const ta = a.createdAt && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function verifyOrRejectGreenActivity(params: {
  activity: GreenActivity;
  decision: 'verified' | 'rejected';
  reviewerUid: string;
}): Promise<void> {
  const activityRef = doc(db, 'greenActivities', params.activity.activityId);
  const rankingRef = doc(db, 'studentRankings', params.activity.studentUid);
  const txId = generateSafeId('PTX');
  const txRef = doc(db, 'pointsTransactions', txId);

  try {
    await runTransaction(db, async (tx) => {
      const actSnap = await tx.get(activityRef);
      if (!actSnap.exists()) throw new Error('Activity not found.');
      const current = actSnap.data() as GreenActivity;
      if (current.verificationStatus !== 'pending') {
        throw new Error('This activity has already been reviewed.');
      }
      const rankSnap = await tx.get(rankingRef);

      tx.update(activityRef, {
        verificationStatus: params.decision,
        verifiedBy: params.reviewerUid,
        verifiedAt: serverTimestamp(),
      });

      if (params.decision === 'verified') {
        tx.set(txRef, {
          transactionId: txId,
          studentUid: current.studentUid,
          activityId: current.activityId,
          points: current.points,
          reason: sanitizeText(`${current.activityType}: ${current.description}`, 200),
          department: current.department,
          year: current.year || '',
          section: current.section || '',
          createdAt: serverTimestamp(),
          verifiedBy: params.reviewerUid,
        });

        if (rankSnap.exists()) {
          const r = rankSnap.data() as StudentRankingEntry;
          tx.update(rankingRef, {
            verifiedPoints: (r.verifiedPoints || 0) + current.points,
            verifiedActivities:
              (r.verifiedActivities || 0) + (current.activityType === 'Environmental Report' ? 0 : 1),
            verifiedReports:
              (r.verifiedReports || 0) + (current.activityType === 'Environmental Report' ? 1 : 0),
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.set(rankingRef, {
            uid: current.studentUid,
            name: current.studentName,
            rollNumber: current.rollNumber || '',
            department: current.department,
            year: current.year || '',
            section: current.section || '',
            verifiedPoints: current.points,
            verifiedActivities: current.activityType === 'Environmental Report' ? 0 : 1,
            verifiedReports: current.activityType === 'Environmental Report' ? 1 : 0,
            resolvedReports: 0,
            updatedAt: serverTimestamp(),
          });
        }
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `greenActivities/${params.activity.activityId}`);
  }
}

export async function awardPointsForVerifiedReport(params: {
  report: CampusReport;
  reviewerUid: string;
}): Promise<void> {
  if (params.report.verifiedForPoints) {
    throw new Error('Points have already been awarded for this report.');
  }
  const activityId = `RPTACT-${params.report.reportId}`;
  const activityRef = doc(db, 'greenActivities', activityId);
  const reportRef = doc(db, 'reports', params.report.reportId);
  const rankingRef = doc(db, 'studentRankings', params.report.userId);
  const txId = generateSafeId('PTX');
  const txRef = doc(db, 'pointsTransactions', txId);
  const points = ACTIVITY_POINTS['Environmental Report'];
  const dept = normalizeDepartmentKey(params.report.department || 'Other');

  try {
    await runTransaction(db, async (tx) => {
      const existingAct = await tx.get(activityRef);
      if (existingAct.exists()) {
        throw new Error('This report has already been verified for Green Points.');
      }
      const rankSnap = await tx.get(rankingRef);

      tx.set(activityRef, {
        activityId,
        studentUid: params.report.userId,
        studentName: params.report.reporterName,
        rollNumber: rankSnap.exists() ? (rankSnap.data() as StudentRankingEntry).rollNumber || '' : '',
        activityType: 'Environmental Report',
        sourceReportId: params.report.reportId,
        description: sanitizeText(`Verified report: ${params.report.title}`, 600),
        points,
        verificationStatus: 'verified',
        department: dept,
        year: params.report.year || '',
        section: params.report.section || '',
        createdAt: serverTimestamp(),
        verifiedBy: params.reviewerUid,
        verifiedAt: serverTimestamp(),
      });

      tx.set(txRef, {
        transactionId: txId,
        studentUid: params.report.userId,
        activityId,
        points,
        reason: sanitizeText(`Verified report ${params.report.reportId}: ${params.report.title}`, 200),
        department: dept,
        year: params.report.year || '',
        section: params.report.section || '',
        createdAt: serverTimestamp(),
        verifiedBy: params.reviewerUid,
      });

      tx.update(reportRef, {
        verifiedForPoints: true,
        updatedAt: serverTimestamp(),
      });

      if (rankSnap.exists()) {
        const r = rankSnap.data() as StudentRankingEntry;
        tx.update(rankingRef, {
          verifiedPoints: (r.verifiedPoints || 0) + points,
          verifiedReports: (r.verifiedReports || 0) + 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(rankingRef, {
          uid: params.report.userId,
          name: params.report.reporterName,
          rollNumber: '',
          department: dept,
          year: params.report.year || '',
          section: params.report.section || '',
          verifiedPoints: points,
          verifiedActivities: 0,
          verifiedReports: 1,
          resolvedReports: params.report.status === 'Resolved' ? 1 : 0,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reports/${params.report.reportId}`);
  }
}

export async function createReport(params: {
  userId: string;
  reporterName: string;
  department?: string;
  year?: string;
  section?: string;
  title: string;
  category: IssueCategoryName;
  description: string;
  location: string;
  building: string;
  latitude?: number;
  longitude?: number;
  priority: IssuePriority;
  observedDate: string;
}): Promise<string> {
  const reportId = generateSafeId('RPT');
  const reportRef = doc(db, 'reports', reportId);
  const statsRef = doc(db, 'publicStats', 'campus');
  const nowIso = new Date().toISOString();

  const safeReporterName = sanitizeText(params.reporterName?.trim() || 'Student', 100);
  const initialHistory: StatusHistoryEntry[] = [
    {
      status: 'Pending',
      remark: 'Issue reported by campus member.',
      updatedBy: safeReporterName,
      updatedAt: nowIso,
    },
  ];

  const hasCoords =
    typeof params.latitude === 'number' &&
    Number.isFinite(params.latitude) &&
    params.latitude >= -90 &&
    params.latitude <= 90 &&
    typeof params.longitude === 'number' &&
    Number.isFinite(params.longitude) &&
    params.longitude >= -180 &&
    params.longitude <= 180;

  const cleanLocation = sanitizeText(params.location, 100);
  const cleanBuilding = sanitizeText(params.building, 100);
  const dedupeKey = buildIssueDedupeKey(cleanLocation, cleanBuilding, params.category);
  const lockRef = doc(db, 'activeIssueLocks', dedupeKey);

  const reportPayload = {
    reportId,
    userId: params.userId,
    reporterName: safeReporterName,
    department: normalizeDepartmentKey(params.department || 'Other'),
    year: params.year || '',
    section: params.section || '',
    verifiedForPoints: false,
    title: sanitizeText(params.title, 120),
    category: params.category,
    description: sanitizeText(params.description, 1500),
    location: cleanLocation,
    building: cleanBuilding,
    ...(hasCoords ? { latitude: params.latitude, longitude: params.longitude } : {}),
    priority: params.priority,
    observedDate: params.observedDate.slice(0, 10),
    status: 'Pending' as IssueStatus,
    adminRemarks: '',
    resolutionNotes: '',
    statusHistory: initialHistory,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    // Atomic first-writer-wins check per (campus place, building block, issue category).
    // When another student submits the same active issue, increment duplicateCount atomically
    // so admins can measure urgency while still keeping only the first report genuine.
    const txResult = await runTransaction(db, async (tx) => {
      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists()) {
        const existingLock = lockSnap.data() as {
          status?: IssueStatus;
          duplicateCount?: number;
        };
        if (existingLock.status !== 'Resolved') {
          const nextCount =
            typeof existingLock.duplicateCount === 'number' &&
            Number.isFinite(existingLock.duplicateCount)
              ? existingLock.duplicateCount + 1
              : 1;
          tx.update(lockRef, {
            duplicateCount: nextCount,
            lastDuplicateAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return { duplicate: true };
        }
      }

      tx.set(reportRef, reportPayload);
      tx.set(lockRef, {
        dedupeKey,
        reportId,
        location: cleanLocation,
        building: cleanBuilding,
        category: params.category,
        status: 'Pending' as IssueStatus,
        duplicateCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { duplicate: false };
    });

    if (txResult.duplicate) {
      throw new Error('DUPLICATE_ISSUE');
    }
  } catch (error) {
    if (error instanceof Error && error.message === 'DUPLICATE_ISSUE') {
      throw new Error(DUPLICATE_ISSUE_ERROR_MESSAGE);
    }
    handleFirestoreError(error, OperationType.CREATE, `reports/${reportId}`);
  }

  // Best-effort atomic counter bump for public landing metrics; never blocks or rolls back the report.
  void updateDoc(statsRef, {
    totalReports: increment(1),
    pendingReports: increment(1),
    updatedAt: serverTimestamp(),
  }).catch(() => {
    // Non-blocking: admins can also recalculate public stats anytime in Settings.
  });

  return reportId;
}

export async function adminUpdateReport(params: {
  report: CampusReport;
  status: IssueStatus;
  category: IssueCategoryName;
  priority: IssuePriority;
  adminRemarks: string;
  resolutionNotes: string;
  adminName: string;
}): Promise<void> {
  const reportRef = doc(db, 'reports', params.report.reportId);
  const statsRef = doc(db, 'publicStats', 'campus');
  const rankingRef = doc(db, 'studentRankings', params.report.userId);
  const existingHistory = Array.isArray(params.report.statusHistory)
    ? params.report.statusHistory.slice(-19)
    : [];

  const remarkText = sanitizeText(
    params.adminRemarks || `Status updated to ${params.status}.`,
    500,
  );

  const nextHistory: StatusHistoryEntry[] = [
    ...existingHistory,
    {
      status: params.status,
      remark: remarkText,
      updatedBy: sanitizeText(params.adminName || 'Administrator', 100),
      updatedAt: new Date().toISOString(),
    },
  ];

  const oldStatus = params.report.status;
  const newStatus = params.status;
  const oldDedupeKey = buildIssueDedupeKey(
    params.report.location,
    params.report.building,
    params.report.category,
  );
  const oldLockRef = doc(db, 'activeIssueLocks', oldDedupeKey);
  const categoryChanged = params.category !== params.report.category;

  try {
    await runTransaction(db, async (tx) => {
      const statsSnap = await tx.get(statsRef);
      const rankSnap = await tx.get(rankingRef);
      const lockSnap = await tx.get(oldLockRef);

      tx.update(reportRef, {
        status: newStatus,
        category: params.category,
        priority: params.priority,
        adminRemarks: sanitizeText(params.adminRemarks, 1000),
        resolutionNotes: sanitizeText(params.resolutionNotes, 1000),
        statusHistory: nextHistory,
        updatedAt: serverTimestamp(),
      });

      if (lockSnap.exists() && lockSnap.data().reportId === params.report.reportId) {
        if (categoryChanged) {
          tx.delete(oldLockRef);
        } else if (oldStatus !== newStatus) {
          tx.update(oldLockRef, {
            status: newStatus,
            updatedAt: serverTimestamp(),
          });
        }
      }

      if (oldStatus !== newStatus && rankSnap.exists()) {
        const curRank = rankSnap.data() as StudentRankingEntry;
        if (newStatus === 'Resolved' && oldStatus !== 'Resolved') {
          tx.update(rankingRef, {
            resolvedReports: (curRank.resolvedReports || 0) + 1,
            updatedAt: serverTimestamp(),
          });
        } else if (oldStatus === 'Resolved' && newStatus !== 'Resolved') {
          tx.update(rankingRef, {
            resolvedReports: Math.max(0, (curRank.resolvedReports || 0) - 1),
            updatedAt: serverTimestamp(),
          });
        }
      }

      if (statsSnap.exists() && oldStatus !== newStatus) {
        const cur = statsSnap.data() as PublicCampusStats;
        const delta = {
          pendingReports: cur.pendingReports,
          inProgressReports: cur.inProgressReports,
          resolvedReports: cur.resolvedReports,
        };
        if (oldStatus === 'Pending') delta.pendingReports = Math.max(0, delta.pendingReports - 1);
        if (oldStatus === 'In Progress') delta.inProgressReports = Math.max(0, delta.inProgressReports - 1);
        if (oldStatus === 'Resolved') delta.resolvedReports = Math.max(0, delta.resolvedReports - 1);
        if (newStatus === 'Pending') delta.pendingReports += 1;
        if (newStatus === 'In Progress') delta.inProgressReports += 1;
        if (newStatus === 'Resolved') delta.resolvedReports += 1;

        tx.update(statsRef, {
          ...delta,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${params.report.reportId}`);
  }
}

export async function adminDeleteReport(report: CampusReport): Promise<void> {
  const reportRef = doc(db, 'reports', report.reportId);
  const statsRef = doc(db, 'publicStats', 'campus');
  const lockRef = doc(
    db,
    'activeIssueLocks',
    buildIssueDedupeKey(report.location, report.building, report.category),
  );
  try {
    await runTransaction(db, async (tx) => {
      const statsSnap = await tx.get(statsRef);
      const lockSnap = await tx.get(lockRef);
      tx.delete(reportRef);
      if (lockSnap.exists() && lockSnap.data().reportId === report.reportId) {
        tx.delete(lockRef);
      }
      if (statsSnap.exists()) {
        const cur = statsSnap.data() as PublicCampusStats;
        tx.update(statsRef, {
          totalReports: Math.max(0, cur.totalReports - 1),
          pendingReports:
            report.status === 'Pending'
              ? Math.max(0, cur.pendingReports - 1)
              : cur.pendingReports,
          inProgressReports:
            report.status === 'In Progress'
              ? Math.max(0, cur.inProgressReports - 1)
              : cur.inProgressReports,
          resolvedReports:
            report.status === 'Resolved'
              ? Math.max(0, cur.resolvedReports - 1)
              : cur.resolvedReports,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reports/${report.reportId}`);
  }
}

export async function syncPublicStatsFromReports(reports: CampusReport[]): Promise<PublicCampusStats> {
  const statsRef = doc(db, 'publicStats', 'campus');
  const counts = {
    totalReports: reports.length,
    pendingReports: reports.filter((r) => r.status === 'Pending').length,
    inProgressReports: reports.filter((r) => r.status === 'In Progress').length,
    resolvedReports: reports.filter((r) => r.status === 'Resolved').length,
  };
  try {
    await setDoc(statsRef, {
      ...counts,
      updatedAt: serverTimestamp(),
    });
    return { ...counts, updatedAt: Timestamp.now() };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'publicStats/campus');
  }
}

export async function fetchPublicStats(): Promise<PublicCampusStats | null> {
  try {
    const snap = await getDoc(doc(db, 'publicStats', 'campus'));
    return snap.exists() ? (snap.data() as PublicCampusStats) : null;
  } catch {
    return null;
  }
}

export async function fetchSustainabilityTips(): Promise<SustainabilityTip[]> {
  const path = 'sustainabilityTips';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SustainabilityTip);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSustainabilityTip(payload: {
  tipId?: string;
  title: string;
  description: string;
  category: TipCategoryName;
  impactNote: string;
}): Promise<void> {
  const id = payload.tipId || generateSafeId('tip');
  const path = `sustainabilityTips/${id}`;
  try {
    if (payload.tipId) {
      await updateDoc(doc(db, 'sustainabilityTips', id), {
        title: sanitizeText(payload.title, 120),
        description: sanitizeText(payload.description, 600),
        category: payload.category,
        impactNote: sanitizeText(payload.impactNote, 160),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'sustainabilityTips', id), {
        tipId: id,
        title: sanitizeText(payload.title, 120),
        description: sanitizeText(payload.description, 600),
        category: payload.category,
        impactNote: sanitizeText(payload.impactNote, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSustainabilityTip(tipId: string): Promise<void> {
  const path = `sustainabilityTips/${tipId}`;
  try {
    await deleteDoc(doc(db, 'sustainabilityTips', tipId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchIssueCategories(): Promise<IssueCategoryDoc[]> {
  const path = 'categories';
  try {
    const q = query(collection(db, path), orderBy('name', 'asc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as IssueCategoryDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveIssueCategory(payload: {
  categoryId?: string;
  name: string;
  description: string;
  targetResolutionHours: number;
  active: boolean;
}): Promise<void> {
  const id = payload.categoryId || generateSafeId('cat');
  const path = `categories/${id}`;
  try {
    const hours = Math.max(1, Math.min(720, Number(payload.targetResolutionHours) || 24));
    if (payload.categoryId) {
      await updateDoc(doc(db, 'categories', id), {
        name: sanitizeText(payload.name, 80),
        description: sanitizeText(payload.description, 400),
        targetResolutionHours: hours,
        active: Boolean(payload.active),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'categories', id), {
        categoryId: id,
        name: sanitizeText(payload.name, 80),
        description: sanitizeText(payload.description, 400),
        targetResolutionHours: hours,
        active: Boolean(payload.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteIssueCategory(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAnnouncements(): Promise<CampusAnnouncement[]> {
  const path = 'announcements';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CampusAnnouncement);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAnnouncement(payload: {
  title: string;
  body: string;
  category: string;
  createdBy: string;
}): Promise<void> {
  const id = generateSafeId('ann');
  const path = `announcements/${id}`;
  try {
    await setDoc(doc(db, 'announcements', id), {
      announcementId: id,
      title: sanitizeText(payload.title, 120),
      body: sanitizeText(payload.body, 600),
      category: sanitizeText(payload.category, 60),
      createdBy: payload.createdBy,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAnnouncement(announcementId: string): Promise<void> {
  const path = `announcements/${announcementId}`;
  try {
    await deleteDoc(doc(db, 'announcements', announcementId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCampusSettings(): Promise<CampusSettings | null> {
  const path = 'settings/campus';
  try {
    const snap = await getDoc(doc(db, 'settings', 'campus'));
    return snap.exists() ? (snap.data() as CampusSettings) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCampusSettings(payload: {
  campusName: string;
  contactEmail: string;
  academicYear: string;
  officeLocation: string;
  updatedBy: string;
}): Promise<void> {
  const path = 'settings/campus';
  try {
    await setDoc(doc(db, 'settings', 'campus'), {
      campusName: sanitizeText(payload.campusName, 120),
      contactEmail: sanitizeText(payload.contactEmail, 160),
      academicYear: sanitizeText(payload.academicYear, 20),
      officeLocation: sanitizeText(payload.officeLocation, 140),
      updatedBy: payload.updatedBy,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedInitialCatalogForAdmin(adminUid: string): Promise<{
  tipsAdded: number;
  categoriesAdded: number;
  announcementsAdded: number;
}> {
  try {
    const [existingTips, existingCats, existingAnns, existingStats] = await Promise.all([
      getDocs(query(collection(db, 'sustainabilityTips'), limit(1))),
      getDocs(query(collection(db, 'categories'), limit(1))),
      getDocs(query(collection(db, 'announcements'), limit(1))),
      getDoc(doc(db, 'publicStats', 'campus')),
    ]);

    const batch = writeBatch(db);
    let tipsAdded = 0;
    let categoriesAdded = 0;
    let announcementsAdded = 0;

    if (existingTips.empty) {
      for (const tip of SEED_SUSTAINABILITY_TIPS) {
        batch.set(doc(db, 'sustainabilityTips', tip.tipId), {
          ...tip,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        tipsAdded += 1;
      }
    }

    if (existingCats.empty) {
      for (const cat of SEED_CATEGORIES) {
        batch.set(doc(db, 'categories', cat.categoryId), {
          ...cat,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        categoriesAdded += 1;
      }
    }

    if (existingAnns.empty) {
      for (const ann of SEED_ANNOUNCEMENTS) {
        batch.set(doc(db, 'announcements', ann.announcementId), {
          ...ann,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
        });
        announcementsAdded += 1;
      }
    }

    if (!existingStats.exists()) {
      const allReportsSnap = await getDocs(query(collection(db, 'reports'), limit(500)));
      const reports = allReportsSnap.docs.map((d) => d.data() as CampusReport);
      batch.set(doc(db, 'publicStats', 'campus'), {
        totalReports: reports.length,
        pendingReports: reports.filter((r) => r.status === 'Pending').length,
        inProgressReports: reports.filter((r) => r.status === 'In Progress').length,
        resolvedReports: reports.filter((r) => r.status === 'Resolved').length,
        updatedAt: serverTimestamp(),
      });
    }

    if (tipsAdded > 0 || categoriesAdded > 0 || announcementsAdded > 0 || !existingStats.exists()) {
      await batch.commit();
    }

    return { tipsAdded, categoriesAdded, announcementsAdded };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'catalogSeed');
  }
}

export async function fetchReportsByStudent(uid: string): Promise<CampusReport[]> {
  const path = 'reports';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CampusReport)
      .sort((a, b) => {
        const ta = a.createdAt && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------- Field Workers & Access Requests ----------

export async function fetchWorkerRecord(uid: string): Promise<WorkerRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'workers', uid));
    return snap.exists() ? (snap.data() as WorkerRecord) : null;
  } catch {
    return null;
  }
}

export async function fetchOwnWorkerRequest(uid: string): Promise<WorkerRequest | null> {
  try {
    const snap = await getDoc(doc(db, 'workerRequests', uid));
    return snap.exists() ? (snap.data() as WorkerRequest) : null;
  } catch {
    return null;
  }
}

export async function submitWorkerRequest(params: {
  uid: string;
  name: string;
  email: string;
  field: WorkerField | string;
  phone: string;
}): Promise<WorkerRequest> {
  const cleanPhone = params.phone.trim();
  if (!isValidPhoneNumber(cleanPhone, true)) {
    throw new Error(PHONE_ERROR_MESSAGE);
  }
  const reqRef = doc(db, 'workerRequests', params.uid);
  const payload = {
    uid: params.uid,
    name: sanitizeText(params.name, 100),
    email: params.email.trim(),
    field: sanitizeText(params.field, 80),
    phone: cleanPhone,
    status: 'pending' as const,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(reqRef, payload);
    const snap = await getDoc(reqRef);
    return snap.data() as WorkerRequest;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workerRequests/${params.uid}`);
  }
}

export async function createWorkerAccountDirect(params: {
  uid: string;
  name: string;
  email: string;
  field: WorkerField | string;
  phone: string;
}): Promise<{ profile: UserProfile; workerRecord: WorkerRecord }> {
  const userRef = doc(db, 'users', params.uid);
  const workerRef = doc(db, 'workers', params.uid);
  const cleanName = sanitizeText(params.name, 100) || 'Field Worker';
  const cleanEmail = params.email.trim();
  const cleanField = sanitizeText(params.field, 80) || 'General Maintenance';
  const cleanPhone = params.phone.trim();
  if (!isValidPhoneNumber(cleanPhone, true)) {
    throw new Error(PHONE_ERROR_MESSAGE);
  }

  try {
    const batch = writeBatch(db);
    batch.set(userRef, {
      uid: params.uid,
      name: cleanName,
      email: cleanEmail,
      role: 'worker' as UserRole,
      department: 'Maintenance',
      phone: cleanPhone,
      workerField: cleanField,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(workerRef, {
      uid: params.uid,
      name: cleanName,
      email: cleanEmail,
      field: cleanField,
      phone: cleanPhone,
      active: true,
      createdBy: params.uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    const [userSnap, workerSnap] = await Promise.all([getDoc(userRef), getDoc(workerRef)]);
    return {
      profile: userSnap.data() as UserProfile,
      workerRecord: workerSnap.data() as WorkerRecord,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workers/${params.uid}`);
  }
}

export async function fetchAllWorkers(): Promise<WorkerRecord[]> {
  const path = 'workers';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as WorkerRecord)
      .sort((a, b) => a.field.localeCompare(b.field) || a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllWorkerRequests(): Promise<WorkerRequest[]> {
  const path = 'workerRequests';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as WorkerRequest)
      .sort((a, b) => {
        const ta = a.createdAt && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function reviewWorkerRequest(params: {
  request: WorkerRequest;
  decision: 'approved' | 'rejected';
  reviewNote: string;
  reviewerUid: string;
}): Promise<void> {
  const reqRef = doc(db, 'workerRequests', params.request.uid);
  const userRef = doc(db, 'users', params.request.uid);
  const workerRef = doc(db, 'workers', params.request.uid);

  try {
    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);

      tx.update(reqRef, {
        status: params.decision,
        reviewNote: sanitizeText(params.reviewNote || '', 400),
        reviewedBy: params.reviewerUid,
        reviewedAt: serverTimestamp(),
      });

      if (params.decision === 'approved') {
        const rawReqPhone = (params.request.phone || '').trim();
        const safePhone = isValidPhoneNumber(rawReqPhone, true) ? rawReqPhone : '';
        tx.set(workerRef, {
          uid: params.request.uid,
          name: sanitizeText(params.request.name, 100),
          email: params.request.email,
          field: sanitizeText(params.request.field, 80),
          phone: safePhone,
          active: true,
          createdBy: params.reviewerUid,
          createdAt: serverTimestamp(),
        });

        if (userSnap.exists()) {
          tx.update(userRef, {
            role: 'worker',
            workerField: sanitizeText(params.request.field, 80),
            name: sanitizeText(params.request.name, 100),
            phone: safePhone,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.set(userRef, {
            uid: params.request.uid,
            name: sanitizeText(params.request.name, 100),
            email: params.request.email,
            role: 'worker',
            department: 'Maintenance',
            phone: safePhone,
            workerField: sanitizeText(params.request.field, 80),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workerRequests/${params.request.uid}`);
  }
}

export async function toggleWorkerActive(worker: WorkerRecord, active: boolean): Promise<void> {
  const path = `workers/${worker.uid}`;
  try {
    await updateDoc(doc(db, 'workers', worker.uid), { active });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- Report Photo Attachments ----------

export async function fetchReportPhotos(reportId: string): Promise<ReportPhotoDoc | null> {
  try {
    const snap = await getDoc(doc(db, 'reportPhotos', reportId));
    return snap.exists() ? (snap.data() as ReportPhotoDoc) : null;
  } catch {
    return null;
  }
}

export async function saveStudentReportPhoto(params: {
  reportId: string;
  studentUid: string;
  dataUrl: string;
}): Promise<void> {
  const photoRef = doc(db, 'reportPhotos', params.reportId);
  const reportRef = doc(db, 'reports', params.reportId);
  try {
    const existingSnap = await getDoc(photoRef);
    if (existingSnap.exists()) {
      await updateDoc(photoRef, {
        studentPhoto: params.dataUrl,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(photoRef, {
        reportId: params.reportId,
        studentUid: params.studentUid,
        studentPhoto: params.dataUrl,
        updatedAt: serverTimestamp(),
      });
    }
    await updateDoc(reportRef, {
      hasStudentPhoto: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reportPhotos/${params.reportId}`);
  }
}

export async function saveWorkerReportPhoto(params: {
  reportId: string;
  studentUid: string;
  workerUid: string;
  dataUrl: string;
}): Promise<void> {
  const photoRef = doc(db, 'reportPhotos', params.reportId);
  const reportRef = doc(db, 'reports', params.reportId);
  try {
    const existingSnap = await getDoc(photoRef);
    if (existingSnap.exists()) {
      await updateDoc(photoRef, {
        workerPhoto: params.dataUrl,
        workerUid: params.workerUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(photoRef, {
        reportId: params.reportId,
        studentUid: params.studentUid,
        workerUid: params.workerUid,
        workerPhoto: params.dataUrl,
        updatedAt: serverTimestamp(),
      });
    }
    await updateDoc(reportRef, {
      hasWorkerPhoto: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reportPhotos/${params.reportId}`);
  }
}

// ---------- Work Assignment & Worker Task Updates ----------

export async function adminAssignWorkerToReport(params: {
  report: CampusReport;
  worker: WorkerRecord;
  adminName: string;
}): Promise<void> {
  const reportRef = doc(db, 'reports', params.report.reportId);
  const existingHistory = Array.isArray(params.report.statusHistory)
    ? params.report.statusHistory.slice(-19)
    : [];

  const nextHistory: StatusHistoryEntry[] = [
    ...existingHistory,
    {
      status: params.report.status,
      remark: sanitizeText(
        `Assigned to ${params.worker.name} (${params.worker.field}) for field inspection.`,
        500,
      ),
      updatedBy: sanitizeText(params.adminName || 'Administrator', 100),
      updatedAt: new Date().toISOString(),
    },
  ];

  try {
    await updateDoc(reportRef, {
      assignedWorkerUid: params.worker.uid,
      assignedWorkerName: sanitizeText(params.worker.name, 100),
      assignedWorkerField: sanitizeText(params.worker.field, 80),
      workerStatus: 'Assigned' as WorkerTaskStatus,
      statusHistory: nextHistory,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${params.report.reportId}`);
  }
}

export async function workerUpdateTaskStatus(params: {
  report: CampusReport;
  workerName: string;
  workerField: string;
  workerStatus: Exclude<WorkerTaskStatus, 'Unassigned' | 'Assigned'>;
  workerNotes: string;
}): Promise<void> {
  const reportRef = doc(db, 'reports', params.report.reportId);
  const existingHistory = Array.isArray(params.report.statusHistory)
    ? params.report.statusHistory.slice(-19)
    : [];

  const cleanNotes = sanitizeText(params.workerNotes || '', 1000);
  const label =
    params.workerStatus === 'Flagged as Fake'
      ? `Flagged as Fake Report for admin review`
      : `Field status updated to ${params.workerStatus}`;

  const nextHistory: StatusHistoryEntry[] = [
    ...existingHistory,
    {
      status: params.report.status,
      remark: sanitizeText(
        `[${params.workerField}] ${label}${cleanNotes ? ` — ${cleanNotes}` : ''}`,
        500,
      ),
      updatedBy: sanitizeText(`${params.workerName} (${params.workerField})`, 100),
      updatedAt: new Date().toISOString(),
    },
  ];

  const payload: Record<string, unknown> = {
    workerStatus: params.workerStatus,
    workerNotes: cleanNotes,
    workerUpdatedAt: serverTimestamp(),
    statusHistory: nextHistory,
    updatedAt: serverTimestamp(),
  };
  if (params.workerStatus === 'Flagged as Fake') {
    payload.fakeReportFlagged = true;
  }

  try {
    await updateDoc(reportRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${params.report.reportId}`);
  }
}

// ---------- Fake Report Strikes & Blocking ----------

export async function adminConfirmFakeReport(params: {
  report: CampusReport;
  adminName: string;
  reason?: string;
}): Promise<{ newStrikeCount: number }> {
  const reportRef = doc(db, 'reports', params.report.reportId);
  const userRef = doc(db, 'users', params.report.userId);
  const rankingRef = doc(db, 'studentRankings', params.report.userId);

  try {
    let newStrikeCount = 0;
    await runTransaction(db, async (tx) => {
      const reportSnap = await tx.get(reportRef);
      if (!reportSnap.exists()) throw new Error('Report not found.');
      const currentReport = reportSnap.data() as CampusReport;
      if (currentReport.fakeReportConfirmed) {
        throw new Error('This report is already marked as a confirmed fake report.');
      }

      const userSnap = await tx.get(userRef);
      const rankSnap = await tx.get(rankingRef);
      const lockRef = doc(
        db,
        'activeIssueLocks',
        buildIssueDedupeKey(
          currentReport.location,
          currentReport.building,
          currentReport.category,
        ),
      );
      const lockSnap = await tx.get(lockRef);

      const currentUserStrikes = userSnap.exists()
        ? ((userSnap.data() as UserProfile).fakeReportCount || 0)
        : 0;
      newStrikeCount = currentUserStrikes + 1;

      const existingHistory = Array.isArray(currentReport.statusHistory)
        ? currentReport.statusHistory.slice(-19)
        : [];
      const remark = sanitizeText(
        params.reason?.trim()
          ? `Confirmed as fake report (Strike #${newStrikeCount}). ${params.reason.trim()}`
          : `Confirmed as fake report by administrator (Strike #${newStrikeCount}).`,
        500,
      );

      tx.update(reportRef, {
        fakeReportFlagged: true,
        fakeReportConfirmed: true,
        adminRemarks: remark,
        statusHistory: [
          ...existingHistory,
          {
            status: currentReport.status,
            remark,
            updatedBy: sanitizeText(params.adminName || 'Administrator', 100),
            updatedAt: new Date().toISOString(),
          },
        ],
        updatedAt: serverTimestamp(),
      });

      if (lockSnap.exists() && lockSnap.data().reportId === currentReport.reportId) {
        tx.delete(lockRef);
      }

      if (userSnap.exists()) {
        tx.update(userRef, {
          fakeReportCount: newStrikeCount,
          updatedAt: serverTimestamp(),
        });
      }

      if (rankSnap.exists()) {
        tx.update(rankingRef, {
          fakeReportCount: newStrikeCount,
          updatedAt: serverTimestamp(),
        });
      }
    });
    return { newStrikeCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reports/${params.report.reportId}`);
  }
}

export async function adminSetStudentBlocked(params: {
  studentUid: string;
  blocked: boolean;
  reason?: string;
}): Promise<void> {
  const userRef = doc(db, 'users', params.studentUid);
  const rankingRef = doc(db, 'studentRankings', params.studentUid);
  try {
    await runTransaction(db, async (tx) => {
      const rankSnap = await tx.get(rankingRef);
      const userUpdate: Record<string, unknown> = {
        blocked: params.blocked,
        blockedReason: params.blocked
          ? sanitizeText(params.reason?.trim() || 'Blocked due to repeated fake reports (3 or more strikes).', 400)
          : '',
        updatedAt: serverTimestamp(),
      };
      if (params.blocked) {
        userUpdate.blockedAt = serverTimestamp();
      }
      tx.update(userRef, userUpdate);

      if (rankSnap.exists()) {
        tx.update(rankingRef, {
          blocked: params.blocked,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${params.studentUid}`);
  }
}

// ---------- Star Ratings for Good Reports & Students/Branches ----------

export async function adminRateReport(params: {
  report: CampusReport;
  rating: number;
}): Promise<void> {
  const clamped = Math.max(1, Math.min(5, Math.round(params.rating)));
  const reportRef = doc(db, 'reports', params.report.reportId);
  const rankingRef = doc(db, 'studentRankings', params.report.userId);

  try {
    await runTransaction(db, async (tx) => {
      const reportSnap = await tx.get(reportRef);
      if (!reportSnap.exists()) throw new Error('Report not found.');
      const curReport = reportSnap.data() as CampusReport;
      const oldRating = typeof curReport.reportRating === 'number' ? curReport.reportRating : null;
      const rankSnap = await tx.get(rankingRef);

      tx.update(reportRef, {
        reportRating: clamped,
        updatedAt: serverTimestamp(),
      });

      if (rankSnap.exists()) {
        const curRank = rankSnap.data() as StudentRankingEntry;
        const prevSum = curRank.ratingSum || 0;
        const prevCount = curRank.ratingCount || 0;
        if (oldRating === null) {
          tx.update(rankingRef, {
            ratingSum: prevSum + clamped,
            ratingCount: prevCount + 1,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(rankingRef, {
            ratingSum: Math.max(0, prevSum - oldRating + clamped),
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        tx.set(rankingRef, {
          uid: curReport.userId,
          name: curReport.reporterName,
          rollNumber: '',
          department: normalizeDepartmentKey(curReport.department || 'Other'),
          year: curReport.year || '',
          section: curReport.section || '',
          verifiedPoints: 0,
          verifiedActivities: 0,
          verifiedReports: 0,
          resolvedReports: curReport.status === 'Resolved' ? 1 : 0,
          ratingSum: clamped,
          ratingCount: 1,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reports/${params.report.reportId}`);
  }
}

