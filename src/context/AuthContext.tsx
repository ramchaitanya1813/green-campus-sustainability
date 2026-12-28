import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { BOOTSTRAPPED_ADMIN_EMAIL, isValidPhoneNumber } from '../constants';
import { auth, db, googleProvider, handleFirestoreError, testConnection } from '../firebase';
import {
  createStudentProfileWithRollLock,
  createWorkerAccountDirect,
  ensureStudentRankingDoc,
  fetchAdminRecord,
  fetchOwnAdminRequest,
  fetchOwnWorkerRequest,
  fetchWorkerRecord,
  submitAdminRequest,
  submitWorkerRequest,
} from '../services/firestoreService';
import {
  AdminDesignation,
  AdminRecord,
  AdminRequest,
  OperationType,
  UserProfile,
  WorkerField,
  WorkerRecord,
  WorkerRequest,
} from '../types';

export interface AdminPermissions {
  isApprovingAdmin: boolean;
  canViewAllReports: boolean;
  canManageAnyReport: boolean;
  isDepartmentScoped: boolean;
  departmentScope: string | null;
  canVerifyActivities: boolean;
}

export interface AuthResult {
  profile: UserProfile | null;
  adminRequest: AdminRequest | null;
  workerRequest: WorkerRequest | null;
  isAdmin: boolean;
  isWorker: boolean;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  adminRecord: AdminRecord | null;
  adminRequest: AdminRequest | null;
  workerRecord: WorkerRecord | null;
  workerRequest: WorkerRequest | null;
  permissions: AdminPermissions;
  isAdmin: boolean;
  isWorker: boolean;
  isBlocked: boolean;
  authReady: boolean;
  loadingProfile: boolean;
  emailVerified: boolean;
  signInWithGoogle: (
    autoCreateRole?: 'student' | 'worker' | 'none',
    workerField?: WorkerField | string,
  ) => Promise<AuthResult>;
  loginWithEmail: (email: string, password: string) => Promise<AuthResult>;
  registerStudent: (params: {
    name: string;
    email: string;
    password: string;
    rollNumber: string;
    department: string;
    year: string;
    section: string;
    phone: string;
  }) => Promise<UserProfile>;
  registerAdminRequest: (params: {
    name: string;
    email: string;
    password: string;
    designation: AdminDesignation | string;
    department: string;
    employeeId: string;
  }) => Promise<AdminRequest>;
  registerWorker: (params: {
    name: string;
    email: string;
    password: string;
    field: WorkerField | string;
    phone: string;
  }) => Promise<{ profile: UserProfile; workerRecord: WorkerRecord }>;
  registerWorkerRequest: (params: {
    name: string;
    email: string;
    password: string;
    field: WorkerField | string;
    phone: string;
  }) => Promise<WorkerRequest>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationAndProfile: () => Promise<boolean>;
  logout: () => Promise<void>;
  setProfileState: (next: UserProfile) => void;
}

const DEFAULT_PERMS: AdminPermissions = {
  isApprovingAdmin: false,
  canViewAllReports: false,
  canManageAnyReport: false,
  isDepartmentScoped: false,
  departmentScope: null,
  canVerifyActivities: false,
};

function computePermissions(
  isBootstrapped: boolean,
  record: AdminRecord | null,
): AdminPermissions {
  if (isBootstrapped) {
    return {
      isApprovingAdmin: true,
      canViewAllReports: true,
      canManageAnyReport: true,
      isDepartmentScoped: false,
      departmentScope: null,
      canVerifyActivities: true,
    };
  }
  if (!record) return DEFAULT_PERMS;
  const des = record.designation || 'Other';
  const dept = record.department || 'All Departments';
  const isAllDept = dept === 'All Departments';
  return {
    isApprovingAdmin: des === 'Principal' || des === 'Campus Administrator',
    canViewAllReports:
      isAllDept ||
      [
        'Principal',
        'Vice Principal',
        'Campus Administrator',
        'Maintenance Staff',
        'Sustainability Coordinator',
        'Other',
      ].includes(des),
    canManageAnyReport: [
      'Principal',
      'Vice Principal',
      'Campus Administrator',
      'Maintenance Staff',
    ].includes(des),
    isDepartmentScoped:
      !isAllDept && (des === 'Head of Department (HOD)' || des === 'Faculty'),
    departmentScope:
      !isAllDept && (des === 'Head of Department (HOD)' || des === 'Faculty')
        ? dept
        : null,
    canVerifyActivities: [
      'Principal',
      'Vice Principal',
      'Campus Administrator',
      'Sustainability Coordinator',
      'Head of Department (HOD)',
      'Faculty',
    ].includes(des),
  };
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [adminRecord, setAdminRecord] = useState<AdminRecord | null>(null);
  const [adminRequest, setAdminRequest] = useState<AdminRequest | null>(null);
  const [workerRecord, setWorkerRecord] = useState<WorkerRecord | null>(null);
  const [workerRequest, setWorkerRequest] = useState<WorkerRequest | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isWorker, setIsWorker] = useState(false);
  const [permissions, setPermissions] = useState<AdminPermissions>(DEFAULT_PERMS);
  const [authReady, setAuthReady] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const skipAutoCreateRef = useRef(false);

  const loadAccountState = useCallback(
    async (
      firebaseUser: User,
      autoCreateRole: 'student' | 'worker' | 'none' = 'student',
      defaultWorkerField: WorkerField | string = 'General Maintenance',
    ): Promise<AuthResult> => {
      const uid = firebaseUser.uid;
      const isBootstrapped =
        firebaseUser.emailVerified &&
        firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

      const [record, wRecord] = await Promise.all([
        fetchAdminRecord(uid),
        fetchWorkerRecord(uid),
      ]);
      const effectiveIsAdmin = isBootstrapped || Boolean(record);
      const effectiveIsWorker = !effectiveIsAdmin && Boolean(wRecord && wRecord.active);
      setAdminRecord(record);
      setWorkerRecord(wRecord);
      setIsAdmin(effectiveIsAdmin);
      setIsWorker(effectiveIsWorker);
      setPermissions(computePermissions(isBootstrapped, record));

      const userRef = doc(db, 'users', uid);
      let snap;
      try {
        snap = await getDoc(userRef);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      }

      if (snap.exists()) {
        const data = snap.data() as UserProfile;
        setProfile(data);
        setAdminRequest(null);
        setWorkerRequest(null);
        if (data.role === 'student' && !effectiveIsAdmin && !effectiveIsWorker) {
          void ensureStudentRankingDoc(data);
        }
        return {
          profile: data,
          adminRequest: null,
          workerRequest: null,
          isAdmin: effectiveIsAdmin,
          isWorker: effectiveIsWorker,
        };
      }

      // Check if this user has a pending/rejected admin or worker request instead of a student profile
      const [pendingAdminReq, pendingWorkerReq] = await Promise.all([
        fetchOwnAdminRequest(uid),
        fetchOwnWorkerRequest(uid),
      ]);
      if (pendingAdminReq && !effectiveIsAdmin) {
        setProfile(null);
        setAdminRequest(pendingAdminReq);
        setWorkerRequest(null);
        return {
          profile: null,
          adminRequest: pendingAdminReq,
          workerRequest: null,
          isAdmin: false,
          isWorker: false,
        };
      }
      if (pendingWorkerReq && !effectiveIsWorker && !effectiveIsAdmin) {
        if (pendingWorkerReq.status === 'pending' && !wRecord) {
          const rawPendingPhone = (pendingWorkerReq.phone || '').trim();
          const created = await createWorkerAccountDirect({
            uid,
            name: pendingWorkerReq.name,
            email: pendingWorkerReq.email || firebaseUser.email || '',
            field: pendingWorkerReq.field || defaultWorkerField,
            phone: isValidPhoneNumber(rawPendingPhone, true) ? rawPendingPhone : '',
          });
          setProfile(created.profile);
          setWorkerRecord(created.workerRecord);
          setAdminRequest(null);
          setWorkerRequest(null);
          setIsWorker(true);
          return {
            profile: created.profile,
            adminRequest: null,
            workerRequest: null,
            isAdmin: false,
            isWorker: true,
          };
        }
        setProfile(null);
        setAdminRequest(null);
        setWorkerRequest(pendingWorkerReq);
        return {
          profile: null,
          adminRequest: null,
          workerRequest: pendingWorkerReq,
          isAdmin: false,
          isWorker: false,
        };
      }

      if (autoCreateRole === 'none') {
        setProfile(null);
        setAdminRequest(null);
        setWorkerRequest(null);
        return {
          profile: null,
          adminRequest: null,
          workerRequest: null,
          isAdmin: effectiveIsAdmin,
          isWorker: effectiveIsWorker,
        };
      }

      if (autoCreateRole === 'worker' && !effectiveIsAdmin && !wRecord) {
        const created = await createWorkerAccountDirect({
          uid,
          name: (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Field Worker').slice(0, 100),
          email: firebaseUser.email || '',
          field: defaultWorkerField,
          phone: '',
        });
        setProfile(created.profile);
        setWorkerRecord(created.workerRecord);
        setAdminRequest(null);
        setWorkerRequest(null);
        setIsWorker(true);
        return {
          profile: created.profile,
          adminRequest: null,
          workerRequest: null,
          isAdmin: false,
          isWorker: true,
        };
      }

      const defaultProfile = {
        uid,
        name: (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Campus Member').slice(0, 100),
        email: firebaseUser.email || '',
        role: isBootstrapped ? 'admin' : 'student',
        rollNumber: '',
        department: isBootstrapped ? 'All Departments' : 'CSE',
        year: isBootstrapped ? '' : '1st Year',
        section: isBootstrapped ? '' : 'A',
        phone: '',
        ...(isBootstrapped ? { designation: 'Principal', employeeId: '' } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(userRef, defaultProfile);
        const createdSnap = await getDoc(userRef);
        const created = createdSnap.data() as UserProfile;
        setProfile(created);
        setAdminRequest(null);
        setWorkerRequest(null);
        if (created.role === 'student' && !effectiveIsAdmin && !effectiveIsWorker) {
          void ensureStudentRankingDoc(created);
        }
        return {
          profile: created,
          adminRequest: null,
          workerRequest: null,
          isAdmin: effectiveIsAdmin,
          isWorker: effectiveIsWorker,
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
      }
    },
    [],
  );

  useEffect(() => {
    void testConnection();
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setProfile(null);
        setAdminRecord(null);
        setAdminRequest(null);
        setWorkerRecord(null);
        setWorkerRequest(null);
        setIsAdmin(false);
        setIsWorker(false);
        setPermissions(DEFAULT_PERMS);
        setLoadingProfile(false);
        setAuthReady(true);
        return;
      }
      if (skipAutoCreateRef.current) {
        return;
      }
      setLoadingProfile(true);
      try {
        await loadAccountState(firebaseUser, 'student');
      } catch {
        // Leave state clean if rule error occurs
      } finally {
        setLoadingProfile(false);
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [loadAccountState]);

  const signInWithGoogle = useCallback(
    async (
      autoCreateRole: 'student' | 'worker' | 'none' = 'student',
      workerField: WorkerField | string = 'General Maintenance',
    ): Promise<AuthResult> => {
      if (autoCreateRole !== 'student') skipAutoCreateRef.current = true;
      try {
        const result = await signInWithPopup(auth, googleProvider);
        return await loadAccountState(result.user, autoCreateRole, workerField);
      } finally {
        skipAutoCreateRef.current = false;
      }
    },
    [loadAccountState],
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      skipAutoCreateRef.current = true;
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        return await loadAccountState(cred.user, 'none');
      } finally {
        skipAutoCreateRef.current = false;
      }
    },
    [loadAccountState],
  );

  const registerStudent = useCallback(
    async (params: {
      name: string;
      email: string;
      password: string;
      rollNumber: string;
      department: string;
      year: string;
      section: string;
      phone: string;
    }) => {
      skipAutoCreateRef.current = true;
      let cred;
      try {
        cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
        await updateProfile(cred.user, { displayName: params.name.trim() });
        const created = await createStudentProfileWithRollLock({
          uid: cred.user.uid,
          name: params.name,
          email: params.email,
          rollNumber: params.rollNumber,
          department: params.department,
          year: params.year,
          section: params.section,
          phone: params.phone,
        });
        setProfile(created);
        setAdminRequest(null);
        setIsAdmin(false);
        setPermissions(DEFAULT_PERMS);
        return created;
      } catch (err) {
        // Clean up newly created Auth user if roll number lock failed
        if (cred?.user) {
          try {
            await deleteUser(cred.user);
          } catch {
            // ignore cleanup failure
          }
        }
        throw err;
      } finally {
        skipAutoCreateRef.current = false;
      }
    },
    [],
  );

  const registerAdminRequest = useCallback(
    async (params: {
      name: string;
      email: string;
      password: string;
      designation: AdminDesignation | string;
      department: string;
      employeeId: string;
    }) => {
      skipAutoCreateRef.current = true;
      let cred;
      try {
        cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
        await updateProfile(cred.user, { displayName: params.name.trim() });
        const req = await submitAdminRequest({
          uid: cred.user.uid,
          name: params.name,
          email: params.email,
          designation: params.designation,
          department: params.department,
          employeeId: params.employeeId,
        });
        setProfile(null);
        setAdminRequest(req);
        setIsAdmin(false);
        setPermissions(DEFAULT_PERMS);
        return req;
      } catch (err) {
        if (cred?.user) {
          try {
            await deleteUser(cred.user);
          } catch {
            // ignore cleanup failure
          }
        }
        throw err;
      } finally {
        skipAutoCreateRef.current = false;
      }
    },
    [],
  );

  const registerWorker = useCallback(
    async (params: {
      name: string;
      email: string;
      password: string;
      field: WorkerField | string;
      phone: string;
    }) => {
      skipAutoCreateRef.current = true;
      let cred;
      try {
        cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
        await updateProfile(cred.user, { displayName: params.name.trim() });
        const created = await createWorkerAccountDirect({
          uid: cred.user.uid,
          name: params.name,
          email: params.email,
          field: params.field,
          phone: params.phone,
        });
        setProfile(created.profile);
        setWorkerRecord(created.workerRecord);
        setAdminRequest(null);
        setWorkerRequest(null);
        setIsAdmin(false);
        setIsWorker(true);
        setPermissions(DEFAULT_PERMS);
        return created;
      } catch (err) {
        if (cred?.user) {
          try {
            await deleteUser(cred.user);
          } catch {
            // ignore cleanup failure
          }
        }
        throw err;
      } finally {
        skipAutoCreateRef.current = false;
      }
    },
    [],
  );

  const registerWorkerRequest = useCallback(
    async (params: {
      name: string;
      email: string;
      password: string;
      field: WorkerField | string;
      phone: string;
    }) => {
      skipAutoCreateRef.current = true;
      let cred;
      try {
        cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
        await updateProfile(cred.user, { displayName: params.name.trim() });
        const req = await submitWorkerRequest({
          uid: cred.user.uid,
          name: params.name,
          email: params.email,
          field: params.field,
          phone: params.phone,
        });
        setProfile(null);
        setAdminRequest(null);
        setWorkerRequest(req);
        setIsAdmin(false);
        setIsWorker(false);
        setPermissions(DEFAULT_PERMS);
        return req;
      } catch (err) {
        if (cred?.user) {
          try {
            await deleteUser(cred.user);
          } catch {
            // ignore cleanup failure
          }
        }
        throw err;
      } finally {
        skipAutoCreateRef.current = false;
      }
    },
    [],
  );

  const sendResetEmail = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshVerificationAndProfile = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    await auth.currentUser.getIdToken(true);
    setUser(auth.currentUser);
    await loadAccountState(auth.currentUser, 'none');
    return Boolean(auth.currentUser.emailVerified);
  }, [loadAccountState]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setAdminRecord(null);
    setAdminRequest(null);
    setWorkerRecord(null);
    setWorkerRequest(null);
    setIsAdmin(false);
    setIsWorker(false);
    setPermissions(DEFAULT_PERMS);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        adminRecord,
        adminRequest,
        workerRecord,
        workerRequest,
        permissions,
        isAdmin,
        isWorker,
        isBlocked: Boolean(profile?.blocked),
        authReady,
        loadingProfile,
        emailVerified: Boolean(user?.emailVerified),
        signInWithGoogle,
        loginWithEmail,
        registerStudent,
        registerAdminRequest,
        registerWorker,
        registerWorkerRequest,
        sendResetEmail,
        resendVerificationEmail,
        refreshVerificationAndProfile,
        logout,
        setProfileState: setProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
