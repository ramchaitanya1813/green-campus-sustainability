import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  Wrench,
} from 'lucide-react';
import {
  ACADEMIC_YEARS,
  ADMIN_DEPARTMENTS,
  ADMIN_DESIGNATIONS,
  ASSETS,
  isValidPhoneNumber,
  isValidStudentRollNumber,
  normalizePhoneNumber,
  PHONE_ERROR_MESSAGE,
  SECTIONS,
  STUDENT_DEPARTMENTS,
  STUDENT_ROLL_ERROR_MESSAGE,
  WORKER_FIELDS,
} from '../constants';
import { useAuth } from '../context/AuthContext';
import { parseFriendlyError } from '../firebase';
import type { AdminDesignation, WorkerField } from '../types';
import { BrandMark, ResilientImage } from '../components/ui/Primitives';

type AuthMode =
  | 'login'
  | 'worker'
  | 'admin'
  | 'register-student'
  | 'register-worker'
  | 'register-admin'
  | 'reset';

function resolveInitialMode(searchParams: URLSearchParams): AuthMode {
  const m = searchParams.get('mode');
  const r = searchParams.get('role');
  if (m === 'admin') return 'admin';
  if (m === 'worker') return 'worker';
  if (m === 'reset') return 'reset';
  if (m === 'register' && r === 'admin') return 'register-admin';
  if (m === 'register' && r === 'worker') return 'register-worker';
  if (m === 'register') return 'register-student';
  return 'login';
}

export const AuthPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mode, setMode] = useState<AuthMode>(() => resolveInitialMode(searchParams));

  const {
    user,
    isAdmin,
    isWorker,
    adminRequest,
    workerRequest,
    authReady,
    signInWithGoogle,
    loginWithEmail,
    registerStudent,
    registerAdminRequest,
    registerWorker,
    sendResetEmail,
    logout,
  } = useAuth();
  const navigate = useNavigate();

  // Prevent auto-redirect effect from racing with active login/role-check handlers
  const handlingAuthRef = useRef(false);

  // Shared fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Student fields
  const [rollNumber, setRollNumber] = useState('');
  const [studentDept, setStudentDept] = useState<string>(STUDENT_DEPARTMENTS[0].value);
  const [academicYear, setAcademicYear] = useState<string>(ACADEMIC_YEARS[0]);
  const [section, setSection] = useState<string>(SECTIONS[0]);
  const [phone, setPhone] = useState('');

  // Worker request fields
  const [workerField, setWorkerField] = useState<WorkerField>(WORKER_FIELDS[0]);

  // Admin request fields
  const [designation, setDesignation] = useState<AdminDesignation>('Faculty');
  const [adminDept, setAdminDept] = useState<string>(ADMIN_DEPARTMENTS[0]);
  const [employeeId, setEmployeeId] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    setMode(resolveInitialMode(searchParams));
  }, [searchParams]);

  useEffect(() => {
    if (!authReady || !user || handlingAuthRef.current || submitting) return;
    if (adminRequest && !isAdmin) {
      navigate('/admin-pending', { replace: true });
      return;
    }
    if (workerRequest && !isWorker && !isAdmin) {
      navigate('/worker-pending', { replace: true });
      return;
    }
    if (mode === 'login' && !isAdmin && !isWorker) {
      navigate('/student', { replace: true });
    } else if (mode === 'worker' && isWorker) {
      navigate('/worker', { replace: true });
    } else if (mode === 'admin' && isAdmin) {
      navigate('/admin', { replace: true });
    }
  }, [authReady, user, isAdmin, isWorker, adminRequest, workerRequest, mode, submitting, navigate]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setSuccess(null);
    if (next === 'register-student') {
      setSearchParams({ mode: 'register', role: 'student' });
    } else if (next === 'register-worker') {
      setSearchParams({ mode: 'register', role: 'worker' });
    } else if (next === 'register-admin') {
      setSearchParams({ mode: 'register', role: 'admin' });
    } else {
      setSearchParams({ mode: next });
    }
  };

  const activePortalTab: 'login' | 'worker' | 'admin' =
    mode === 'admin' || mode === 'register-admin'
      ? 'admin'
      : mode === 'worker' || mode === 'register-worker'
        ? 'worker'
        : 'login';

  const handleGoogleAuth = async () => {
    handlingAuthRef.current = true;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const roleForGoogle: 'student' | 'worker' | 'none' =
        mode === 'login'
          ? 'student'
          : mode === 'worker' || mode === 'register-worker'
            ? 'worker'
            : 'none';
      const result = await signInWithGoogle(roleForGoogle, workerField);

      if (mode === 'admin') {
        if (result.isAdmin) {
          navigate('/admin', { replace: true });
        } else if (result.adminRequest) {
          navigate('/admin-pending', { replace: true });
        } else {
          await logout();
          setError('This account is not an approved administrator.');
        }
        return;
      }

      if (mode === 'worker' || mode === 'register-worker') {
        if (result.isWorker) {
          navigate('/worker', { replace: true });
        } else if (result.isAdmin) {
          await logout();
          switchMode('admin');
          setError('This is an administrator account. Please sign in using Admin Login.');
        } else if (result.profile?.role === 'student') {
          await logout();
          switchMode('login');
          setError('This account is already registered as a student. Please use Student Login.');
        } else if (result.workerRequest?.status === 'rejected') {
          navigate('/worker-pending', { replace: true });
        } else {
          await logout();
          setError('This worker account is currently deactivated. Please contact an administrator.');
        }
        return;
      }

      // Student Login portal
      if (result.isAdmin) {
        await logout();
        switchMode('admin');
        setError('This is an administrator account. Please sign in using Admin Login.');
        return;
      }
      if (result.isWorker) {
        await logout();
        switchMode('worker');
        setError('This is a field worker account. Please sign in using Worker Login.');
        return;
      }
      if (result.adminRequest) {
        navigate('/admin-pending', { replace: true });
        return;
      }
      if (result.workerRequest) {
        navigate('/worker-pending', { replace: true });
        return;
      }
      navigate('/student', { replace: true });
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setSubmitting(false);
      handlingAuthRef.current = false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!email.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setSubmitting(true);
      try {
        await sendResetEmail(email);
        setSuccess('Password reset link sent. Please check your email inbox.');
      } catch (err) {
        setError(parseFriendlyError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (mode === 'register-student') {
      if (name.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (!isValidStudentRollNumber(rollNumber)) {
        setError(STUDENT_ROLL_ERROR_MESSAGE);
        return;
      }
      if (!isValidPhoneNumber(phone, true)) {
        setError(PHONE_ERROR_MESSAGE);
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      handlingAuthRef.current = true;
      setSubmitting(true);
      try {
        await registerStudent({
          name,
          email,
          password,
          rollNumber,
          department: studentDept,
          year: academicYear,
          section,
          phone,
        });
        setSuccess('Student registration successful!');
        navigate('/student', { replace: true });
      } catch (err) {
        setError(parseFriendlyError(err));
      } finally {
        setSubmitting(false);
        handlingAuthRef.current = false;
      }
      return;
    }

    if (mode === 'register-worker') {
      if (name.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (!isValidPhoneNumber(phone, true)) {
        setError(PHONE_ERROR_MESSAGE);
        return;
      }
      handlingAuthRef.current = true;
      setSubmitting(true);
      try {
        await registerWorker({
          name,
          email,
          password,
          field: workerField,
          phone,
        });
        setSuccess('Worker account created! Redirecting...');
        navigate('/worker', { replace: true });
      } catch (err) {
        setError(parseFriendlyError(err));
      } finally {
        setSubmitting(false);
        handlingAuthRef.current = false;
      }
      return;
    }

    if (mode === 'register-admin') {
      if (name.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      handlingAuthRef.current = true;
      setSubmitting(true);
      try {
        await registerAdminRequest({
          name,
          email,
          password,
          designation,
          department: adminDept,
          employeeId,
        });
        setSuccess('Administrator registration request submitted for approval.');
        navigate('/admin-pending', { replace: true });
      } catch (err) {
        setError(parseFriendlyError(err));
      } finally {
        setSubmitting(false);
        handlingAuthRef.current = false;
      }
      return;
    }

    // Login (Student | Worker | Admin)
    handlingAuthRef.current = true;
    setSubmitting(true);
    try {
      const result = await loginWithEmail(email, password);

      if (mode === 'admin') {
        if (result.isAdmin) {
          navigate('/admin', { replace: true });
        } else if (result.adminRequest) {
          navigate('/admin-pending', { replace: true });
        } else {
          await logout();
          setError('This account does not have approved administrator access.');
        }
        return;
      }

      if (mode === 'worker') {
        if (result.isWorker) {
          navigate('/worker', { replace: true });
        } else if (result.isAdmin) {
          await logout();
          switchMode('admin');
          setError('This is an administrator account. Please sign in using Admin Login.');
        } else if (result.profile?.role === 'student') {
          await logout();
          switchMode('login');
          setError('This account is registered as a student. Please use Student Login.');
        } else if (result.workerRequest?.status === 'rejected') {
          navigate('/worker-pending', { replace: true });
        } else {
          await logout();
          setError('No active worker account found for this email. Create a worker account below.');
        }
        return;
      }

      // Student Login
      if (result.isAdmin) {
        await logout();
        switchMode('admin');
        setError('This is an administrator account. Please sign in using Admin Login.');
        return;
      }
      if (result.isWorker) {
        await logout();
        switchMode('worker');
        setError('This is a field worker account. Please sign in using Worker Login.');
        return;
      }
      if (result.adminRequest) {
        navigate('/admin-pending', { replace: true });
        return;
      }
      if (result.workerRequest) {
        navigate('/worker-pending', { replace: true });
        return;
      }
      if (!result.profile) {
        await logout();
        setError('No student profile was found for this account. Please register first.');
        return;
      }
      navigate('/student', { replace: true });
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setSubmitting(false);
      handlingAuthRef.current = false;
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAF7] grid lg:grid-cols-12">
      {/* Left visual panel */}
      <div className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-[#14532D] p-10 flex-col justify-between">
        <div className="absolute inset-0">
          <ResilientImage
            src={ASSETS.missionAerial}
            alt="Green Campus aerial view"
            className="w-full h-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#14532D] via-[#14532D]/70 to-[#14532D]/50" />
        </div>

        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-2.5 text-white">
            <span className="w-9 h-9 rounded-lg bg-white/15 backdrop-blur-xs flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#A3E635]" />
            </span>
            <span className="font-extrabold text-2xl tracking-[-0.03em] leading-none">Green Campus</span>
          </Link>
        </div>

        <div className="relative z-10 max-w-md space-y-4 text-white">
          <h2 className="text-3xl font-bold tracking-tight leading-tight">
            One campus. Every department, year, and section working together.
          </h2>
          <p className="text-sm text-white/80 leading-relaxed">
            Each student sees only their own submitted complaints. Approved administrators have full
            campus-wide visibility to review, track, and resolve every environmental issue.
          </p>
        </div>
      </div>

      {/* Right auth form panel */}
      <div className="lg:col-span-7 flex flex-col justify-center px-5 py-8 sm:px-10">
        <div className="w-full max-w-xl mx-auto space-y-5">
          <div className="flex items-center justify-between">
            <Link to="/" className="lg:hidden">
              <BrandMark className="text-xl" />
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#526059] hover:text-[#14532D]"
            >
              <ArrowLeft className="w-4 h-4" />
              Back home
            </Link>
          </div>

          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="bg-white border border-[#E3EAE4] rounded-2xl p-6 sm:p-8 space-y-6"
          >
            {/* Three portals: Student | Worker | Admin */}
            {mode !== 'reset' && (
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#EEF4EF] rounded-lg">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activePortalTab === 'login'
                      ? 'bg-white text-[#14532D] shadow-xs'
                      : 'text-[#526059] hover:text-[#17231C]'
                  }`}
                >
                  <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                  Student
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('worker')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activePortalTab === 'worker'
                      ? 'bg-white text-[#14532D] shadow-xs'
                      : 'text-[#526059] hover:text-[#17231C]'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5 shrink-0" />
                  Worker
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('admin')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activePortalTab === 'admin'
                      ? 'bg-white text-[#14532D] shadow-xs'
                      : 'text-[#526059] hover:text-[#17231C]'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  Admin
                </button>
              </div>
            )}

            {/* Heading */}
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-[#17231C]">
                {mode === 'login' && 'Student Login'}
                {mode === 'worker' && 'Worker Login'}
                {mode === 'admin' && 'Admin Login'}
                {mode === 'reset' && 'Reset your password'}
                {mode === 'register-student' && 'Student Registration'}
                {mode === 'register-worker' && 'Create Worker Account'}
                {mode === 'register-admin' && 'Request Administrator Access'}
              </h1>
              <p className="text-sm text-[#526059]">
                {mode === 'login' &&
                  'Sign in to submit complaints with photos and track only your own reports.'}
                {mode === 'worker' &&
                  'Sign in with email and password or Google to view assigned tasks and upload completion photos.'}
                {mode === 'admin' &&
                  'Approved administrators assign work, review fake reports, rate submissions, and update students.'}
                {mode === 'reset' && 'Receive a secure link to choose a new password.'}
                {mode === 'register-student' &&
                  'Create your student account with your unique roll number and academic details.'}
                {mode === 'register-worker' &&
                  'Choose your specialty and start immediately—no email verification or approval wait required.'}
                {mode === 'register-admin' &&
                  'Requests remain pending until approved by an authorized administrator.'}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div
                role="status"
                className="flex items-start gap-2.5 text-sm text-[#14532D] bg-[#EEF4EF] border border-[#CBD7CE] rounded-xl p-3.5"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#10B981]" />
                <span>{success}</span>
              </div>
            )}

            {/* Google Sign-In on login tabs and worker signup */}
            {(mode === 'login' || mode === 'worker' || mode === 'register-worker' || mode === 'admin') && (
              <>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleGoogleAuth}
                  className="w-full h-11 inline-flex items-center justify-center gap-2.5 bg-white border border-[#CBD7CE] rounded-lg text-sm font-semibold text-[#17231C] hover:border-[#14532D] hover:bg-[#F8FAF7] transition-colors cursor-pointer disabled:opacity-60"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  {mode === 'admin'
                    ? 'Sign in as Admin with Google'
                    : mode === 'worker' || mode === 'register-worker'
                      ? 'Continue as Worker with Google'
                      : 'Continue with Google'}
                </button>
                <div className="relative flex items-center">
                  <div className="flex-1 border-t border-[#E3EAE4]" />
                  <span className="px-3 text-xs text-[#526059]">or continue with email</span>
                  <div className="flex-1 border-t border-[#E3EAE4]" />
                </div>
              </>
            )}

            {/* Back to login link inside registration sub-views */}
            {(mode === 'register-student' || mode === 'register-worker' || mode === 'register-admin') && (
              <button
                type="button"
                onClick={() =>
                  switchMode(
                    mode === 'register-admin'
                      ? 'admin'
                      : mode === 'register-worker'
                        ? 'worker'
                        : 'login',
                  )
                }
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14532D] hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {mode === 'register-admin'
                  ? 'Back to Admin Login'
                  : mode === 'register-worker'
                    ? 'Back to Worker Login'
                    : 'Back to Student Login'}
              </button>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {(mode === 'register-student' || mode === 'register-worker' || mode === 'register-admin') && (
                <div className="space-y-1.5">
                  <label htmlFor="auth-name" className="block text-xs font-semibold text-[#17231C]">
                    Full Name <span className="text-[#B91C1C]">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#718078] absolute left-3 top-3" />
                    <input
                      id="auth-name"
                      type="text"
                      required
                      maxLength={100}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={
                        mode === 'register-admin'
                          ? 'Dr. Kavya Rao'
                          : mode === 'register-worker'
                            ? 'Ramesh Kumar'
                            : 'Aarav Sharma'
                      }
                      className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="block text-xs font-semibold text-[#17231C]">
                  {mode === 'register-admin' ? 'Official Email Address' : 'Email Address'}{' '}
                  {(mode === 'register-student' || mode === 'register-worker' || mode === 'register-admin') && (
                    <span className="text-[#B91C1C]">*</span>
                  )}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#718078] absolute left-3 top-3" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      mode === 'register-admin' || mode === 'admin'
                        ? 'admin@campus.edu'
                        : 'student@campus.edu'
                    }
                    className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                  />
                </div>
              </div>

              {/* Student registration academic fields */}
              {mode === 'register-student' && (
                <>
                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label htmlFor="stu-roll" className="block text-xs font-semibold text-[#17231C]">
                        Student Roll Number <span className="text-[#B91C1C]">*</span>
                      </label>
                      <input
                        id="stu-roll"
                        type="text"
                        required
                        minLength={10}
                        maxLength={10}
                        value={rollNumber}
                        onChange={(e) => setRollNumber(e.target.value.toUpperCase())}
                        placeholder="25761A05EZ"
                        className="w-full h-10 px-3 text-sm font-mono uppercase bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                      />
                      <p className="text-[11px] text-[#526059]">
                        Exactly 10 characters (e.g., <span className="font-mono">25761A05EZ</span>)
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="stu-phone" className="block text-xs font-semibold text-[#17231C]">
                        Phone Number (Optional)
                      </label>
                      <input
                        id="stu-phone"
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9]{10}"
                        maxLength={10}
                        value={phone}
                        onChange={(e) => setPhone(normalizePhoneNumber(e.target.value))}
                        placeholder="9876543210"
                        className="w-full h-10 px-3 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                      />
                      <p className="text-[11px] text-[#526059]">
                        Exactly 10 digits (e.g., 9876543210)
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="stu-dept" className="block text-xs font-semibold text-[#17231C]">
                      Department / Branch <span className="text-[#B91C1C]">*</span>
                    </label>
                    <select
                      id="stu-dept"
                      required
                      value={studentDept}
                      onChange={(e) => setStudentDept(e.target.value)}
                      className="w-full h-10 px-3 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                    >
                      {STUDENT_DEPARTMENTS.map((d) => (
                        <option key={d.value} value={d.value}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label htmlFor="stu-year" className="block text-xs font-semibold text-[#17231C]">
                        Academic Year <span className="text-[#B91C1C]">*</span>
                      </label>
                      <select
                        id="stu-year"
                        required
                        value={academicYear}
                        onChange={(e) => setAcademicYear(e.target.value)}
                        className="w-full h-10 px-3 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                      >
                        {ACADEMIC_YEARS.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="stu-section" className="block text-xs font-semibold text-[#17231C]">
                        Section <span className="text-[#B91C1C]">*</span>
                      </label>
                      <select
                        id="stu-section"
                        required
                        value={section}
                        onChange={(e) => setSection(e.target.value)}
                        className="w-full h-10 px-3 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                      >
                        {SECTIONS.map((s) => (
                          <option key={s} value={s}>
                            Section {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}

              {/* Admin access request fields */}
              {mode === 'register-admin' && (
                <>
                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label htmlFor="adm-des" className="block text-xs font-semibold text-[#17231C]">
                        Designation <span className="text-[#B91C1C]">*</span>
                      </label>
                      <select
                        id="adm-des"
                        required
                        value={designation}
                        onChange={(e) => setDesignation(e.target.value as AdminDesignation)}
                        className="w-full h-10 px-3 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                      >
                        {ADMIN_DESIGNATIONS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="adm-dept" className="block text-xs font-semibold text-[#17231C]">
                        Department <span className="text-[#B91C1C]">*</span>
                      </label>
                      <select
                        id="adm-dept"
                        required
                        value={adminDept}
                        onChange={(e) => setAdminDept(e.target.value)}
                        className="w-full h-10 px-3 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                      >
                        {ADMIN_DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="adm-emp" className="block text-xs font-semibold text-[#17231C]">
                      Employee ID (Optional)
                    </label>
                    <input
                      id="adm-emp"
                      type="text"
                      maxLength={40}
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value)}
                      placeholder="e.g., EMP-1042"
                      className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                </>
              )}

              {/* Worker access request fields */}
              {mode === 'register-worker' && (
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label htmlFor="wrk-field" className="block text-xs font-semibold text-[#17231C]">
                      Specialty / Field <span className="text-[#B91C1C]">*</span>
                    </label>
                    <select
                      id="wrk-field"
                      required
                      value={workerField}
                      onChange={(e) => setWorkerField(e.target.value as WorkerField)}
                      className="w-full h-10 px-3 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                    >
                      {WORKER_FIELDS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="wrk-phone" className="block text-xs font-semibold text-[#17231C]">
                      Phone Number (Optional)
                    </label>
                    <input
                      id="wrk-phone"
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]{10}"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => setPhone(normalizePhoneNumber(e.target.value))}
                      placeholder="9876543210"
                      className="w-full h-10 px-3 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                    />
                    <p className="text-[11px] text-[#526059]">
                      Exactly 10 digits (e.g., 9876543210)
                    </p>
                  </div>
                </div>
              )}

              {mode !== 'reset' && (
                <div
                  className={
                    mode === 'register-student' || mode === 'register-admin'
                      ? 'grid sm:grid-cols-2 gap-3.5'
                      : 'space-y-1.5'
                  }
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="auth-password" className="block text-xs font-semibold text-[#17231C]">
                        Password{' '}
                        {(mode === 'register-student' || mode === 'register-worker' || mode === 'register-admin') && (
                          <span className="text-[#B91C1C]">*</span>
                        )}
                      </label>
                      {(mode === 'login' || mode === 'worker' || mode === 'admin') && (
                        <button
                          type="button"
                          onClick={() => switchMode('reset')}
                          className="text-xs font-medium text-[#14532D] hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#718078] absolute left-3 top-3" />
                      <input
                        id="auth-password"
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min. 6 characters"
                        className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                      />
                    </div>
                  </div>

                  {(mode === 'register-student' || mode === 'register-admin') && (
                    <div className="space-y-1.5">
                      <label htmlFor="auth-confirm" className="block text-xs font-semibold text-[#17231C]">
                        Confirm Password <span className="text-[#B91C1C]">*</span>
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#718078] absolute left-3 top-3" />
                        <input
                          id="auth-confirm"
                          type="password"
                          required
                          minLength={6}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter password"
                          className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 inline-flex items-center justify-center gap-2 bg-[#14532D] text-white text-sm font-semibold rounded-lg hover:bg-[#166534] transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {mode === 'login' && 'Sign In as Student'}
                {mode === 'worker' && 'Sign In as Worker'}
                {mode === 'admin' && 'Sign In as Admin'}
                {mode === 'reset' && 'Send Reset Link'}
                {mode === 'register-student' && 'Create Student Account'}
                {mode === 'register-worker' && 'Create Worker Account'}
                {mode === 'register-admin' && 'Submit Admin Access Request'}
              </button>
            </form>

            {/* Subtle contextual portal footer links */}
            {mode === 'login' && (
              <p className="text-center text-xs text-[#526059]">
                New student?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register-student')}
                  className="font-semibold text-[#14532D] hover:underline cursor-pointer"
                >
                  Create a student account
                </button>
              </p>
            )}

            {mode === 'worker' && (
              <p className="text-center text-xs text-[#526059]">
                New field worker?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register-worker')}
                  className="font-semibold text-[#14532D] hover:underline cursor-pointer"
                >
                  Create a worker account
                </button>
              </p>
            )}

            {mode === 'admin' && (
              <p className="text-center text-xs text-[#526059]">
                Need administrator access?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register-admin')}
                  className="font-semibold text-[#14532D] hover:underline cursor-pointer"
                >
                  Request approval
                </button>
              </p>
            )}

            {mode === 'reset' && (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full text-center text-sm font-medium text-[#14532D] hover:underline cursor-pointer"
              >
                Return to sign in
              </button>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
};
