import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Loader2,
  Search,
  ShieldCheck,
  Star,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  ACADEMIC_YEARS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  FAKE_REPORT_BLOCK_THRESHOLD,
  LEADERBOARD_DEPARTMENTS,
  normalizeDepartmentKey,
  SECTIONS,
} from '../../constants';
import { useAuth } from '../../context/AuthContext';
import { parseFriendlyError } from '../../firebase';
import {
  adminSetStudentBlocked,
  adminUpdateUserRole,
  reviewAdminRequest,
  reviewWorkerRequest,
  toggleWorkerActive,
} from '../../services/firestoreService';
import type { AdminRequest, UserProfile, WorkerRecord, WorkerRequest } from '../../types';
import { LeaderboardPage } from '../shared/LeaderboardPage';
import { formatDateShort, formatDateTime, ToastBanner } from '../../components/ui/Primitives';
import type { AdminOutletContext } from './AdminLayout';

type SubTab =
  | 'students'
  | 'workers'
  | 'admins'
  | 'departments'
  | 'years'
  | 'sections'
  | 'requests'
  | 'leaderboard';

export const UsersDepartmentsPage: React.FC = () => {
  const { user: currentUser, permissions } = useAuth();
  const {
    users,
    reports,
    rankings,
    adminRequests,
    workers,
    workerRequests,
    loadingUsers,
    reloadUsers,
    reloadAdminRequests,
    reloadWorkers,
    reloadWorkerRequests,
    reloadRankings,
  } = useOutletContext<AdminOutletContext>();

  const [tab, setTab] = useState<SubTab>('students');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [sectionFilter, setSectionFilter] = useState('All');
  const [secDept, setSecDept] = useState<string>(LEADERBOARD_DEPARTMENTS[0]);
  const [secYear, setSecYear] = useState<string>(ACADEMIC_YEARS[1]);
  const [reviewNote, setReviewNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const students = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => u.role === 'student')
      .filter((u) => {
        if (permissions.isDepartmentScoped && permissions.departmentScope) {
          if (normalizeDepartmentKey(u.department) !== permissions.departmentScope) return false;
        }
        const mDept = deptFilter === 'All' || normalizeDepartmentKey(u.department) === deptFilter;
        const mYear = yearFilter === 'All' || u.year === yearFilter;
        const mSec =
          sectionFilter === 'All' ||
          u.section === sectionFilter ||
          u.section === `Section ${sectionFilter}`;
        const mQ =
          !q ||
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.rollNumber || '').toLowerCase().includes(q);
        return mDept && mYear && mSec && mQ;
      });
  }, [users, search, deptFilter, yearFilter, sectionFilter, permissions]);

  const admins = useMemo(
    () => users.filter((u) => u.role === 'admin'),
    [users],
  );

  const pendingCount = adminRequests.filter((r) => r.status === 'pending').length;
  const pendingWorkerCount = workerRequests.filter((r) => r.status === 'pending').length;

  const rankingByUid = useMemo(() => {
    const map = new Map<string, (typeof rankings)[number]>();
    for (const r of rankings) map.set(r.uid, r);
    return map;
  }, [rankings]);

  const deptOverview = useMemo(
    () =>
      LEADERBOARD_DEPARTMENTS.map((dept) => {
        const stuCount = users.filter(
          (u) => u.role === 'student' && normalizeDepartmentKey(u.department) === dept,
        ).length;
        const deptReports = reports.filter(
          (r) => normalizeDepartmentKey(r.department) === dept,
        );
        const deptRankings = rankings.filter(
          (rk) => normalizeDepartmentKey(rk.department) === dept,
        );
        const points = deptRankings.reduce((s, r) => s + (r.verifiedPoints || 0), 0);
        const activities = deptRankings.reduce((s, r) => s + (r.verifiedActivities || 0), 0);
        return {
          dept,
          stuCount,
          reportsCount: deptReports.length,
          resolvedCount: deptReports.filter((r) => r.status === 'Resolved').length,
          activities,
          points,
        };
      }),
    [users, reports, rankings],
  );

  const yearOverview = useMemo(
    () =>
      ACADEMIC_YEARS.map((yr) => {
        const stuCount = users.filter((u) => u.role === 'student' && u.year === yr).length;
        const yrReports = reports.filter((r) => r.year === yr);
        const yrRank = rankings.filter((rk) => rk.year === yr);
        return {
          year: yr,
          stuCount,
          reportsCount: yrReports.length,
          activities: yrRank.reduce((s, r) => s + (r.verifiedActivities || 0), 0),
          points: yrRank.reduce((s, r) => s + (r.verifiedPoints || 0), 0),
        };
      }),
    [users, reports, rankings],
  );

  const sectionOverview = useMemo(
    () =>
      SECTIONS.map((sec) => {
        const stuCount = users.filter(
          (u) =>
            u.role === 'student' &&
            normalizeDepartmentKey(u.department) === secDept &&
            u.year === secYear &&
            (u.section === sec || u.section === `Section ${sec}`),
        ).length;
        const secRank = rankings.filter(
          (rk) =>
            normalizeDepartmentKey(rk.department) === secDept &&
            rk.year === secYear &&
            (rk.section === sec || rk.section === `Section ${sec}`),
        );
        return {
          section: `Section ${sec}`,
          stuCount,
          activities: secRank.reduce((s, r) => s + (r.verifiedActivities || 0), 0),
          points: secRank.reduce((s, r) => s + (r.verifiedPoints || 0), 0),
        };
      }),
    [users, rankings, secDept, secYear],
  );

  const handleReviewRequest = async (req: AdminRequest, decision: 'approved' | 'rejected') => {
    if (!currentUser) return;
    setBusyId(req.uid);
    try {
      await reviewAdminRequest({
        request: req,
        decision,
        reviewNote,
        reviewerUid: currentUser.uid,
      });
      setReviewNote('');
      setToast({
        type: 'success',
        message:
          decision === 'approved'
            ? `${req.name} is now approved as ${req.designation} (${req.department}).`
            : `Request from ${req.name} was rejected.`,
      });
      await Promise.all([reloadAdminRequests(), reloadUsers()]);
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeAdmin = async (admin: UserProfile) => {
    if (!currentUser) return;
    if (admin.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      setToast({ type: 'error', message: 'The primary bootstrapped administrator cannot be revoked.' });
      return;
    }
    setBusyId(admin.uid);
    try {
      await adminUpdateUserRole(admin, 'student', currentUser.uid);
      setToast({ type: 'success', message: `Revoked administrator privileges for ${admin.name}.` });
      await reloadUsers();
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleBlockStudent = async (student: UserProfile) => {
    const nextBlocked = !student.blocked;
    setBusyId(student.uid);
    try {
      await adminSetStudentBlocked({
        studentUid: student.uid,
        blocked: nextBlocked,
        reason: nextBlocked
          ? `Blocked by administrator (${student.fakeReportCount || 0} confirmed fake report strikes).`
          : '',
      });
      await Promise.all([reloadUsers(), reloadRankings()]);
      setToast({
        type: 'success',
        message: nextBlocked
          ? `Blocked ${student.name}'s account from submitting new reports.`
          : `Unblocked ${student.name}'s account.`,
      });
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewWorkerRequest = async (req: WorkerRequest, decision: 'approved' | 'rejected') => {
    if (!currentUser) return;
    setBusyId(req.uid);
    try {
      await reviewWorkerRequest({
        request: req,
        decision,
        reviewNote,
        reviewerUid: currentUser.uid,
      });
      setReviewNote('');
      await Promise.all([reloadWorkerRequests(), reloadWorkers(), reloadUsers()]);
      setToast({
        type: 'success',
        message:
          decision === 'approved'
            ? `${req.name} is now approved as a ${req.field} worker.`
            : `Worker request from ${req.name} was rejected.`,
      });
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleWorker = async (worker: WorkerRecord) => {
    setBusyId(worker.uid);
    try {
      await toggleWorkerActive(worker, !worker.active);
      await reloadWorkers();
      setToast({
        type: 'success',
        message: `${worker.name} is now ${!worker.active ? 'active' : 'inactive'}.`,
      });
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#17231C]">Users & Departments</h2>
        <p className="text-sm text-[#526059]">
          Manage students, fake-report blocks, field workers, administrators, and department/year/section cohorts.
        </p>
      </div>

      {/* Subsections */}
      <div className="flex items-center gap-1 p-1 bg-[#EEF4EF] rounded-xl overflow-x-auto">
        {(
          [
            { id: 'students', label: 'All Students' },
            { id: 'workers', label: `Workers & Requests${pendingWorkerCount > 0 ? ` (${pendingWorkerCount})` : ''}` },
            { id: 'admins', label: 'All Administrators' },
            { id: 'departments', label: 'Department Overview' },
            { id: 'years', label: 'Academic Year Overview' },
            { id: 'sections', label: 'Section Overview (A–H)' },
            { id: 'requests', label: `Admin Requests${pendingCount > 0 ? ` (${pendingCount})` : ''}` },
            { id: 'leaderboard', label: 'Leaderboard' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === item.id ? 'bg-white text-[#14532D] shadow-xs' : 'text-[#526059] hover:text-[#17231C]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'students' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E3EAE4] rounded-2xl p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#718078] absolute left-3 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, roll no., email..."
                className="w-full h-10 pl-9 pr-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg focus:border-[#14532D] focus:bg-white focus:outline-none"
              />
            </div>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="h-10 px-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg"
            >
              <option value="All">All Departments</option>
              {LEADERBOARD_DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="h-10 px-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg"
            >
              <option value="All">All Years</option>
              {ACADEMIC_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="h-10 px-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg"
            >
              <option value="All">All Sections (A–H)</option>
              {SECTIONS.map((s) => <option key={s} value={s}>Section {s}</option>)}
            </select>
          </div>

          <div className="bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
            {loadingUsers ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3].map((i) => <div key={i} className="h-12 bg-[#F3F6F3] rounded-lg animate-pulse" />)}
              </div>
            ) : students.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#526059]">No matching students found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-[#E3EAE4] bg-[#F8FAF7] text-xs font-semibold text-[#526059]">
                      <th className="px-5 py-3.5">Student Name</th>
                      <th className="px-5 py-3.5">Roll Number</th>
                      <th className="px-5 py-3.5">Cohort</th>
                      <th className="px-5 py-3.5 text-center">Rating</th>
                      <th className="px-5 py-3.5 text-center">Fake Strikes</th>
                      <th className="px-5 py-3.5">Account</th>
                      <th className="px-5 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3EAE4]">
                    {students.map((u) => {
                      const rank = rankingByUid.get(u.uid);
                      const avgRating =
                        rank && rank.ratingCount && rank.ratingCount > 0
                          ? Math.round(((rank.ratingSum || 0) / rank.ratingCount) * 10) / 10
                          : null;
                      const strikes = u.fakeReportCount || 0;
                      const overThreshold = strikes >= FAKE_REPORT_BLOCK_THRESHOLD;
                      return (
                        <tr key={u.uid} className="hover:bg-[#F8FAF7]">
                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-[#17231C]">{u.name}</div>
                            <div className="text-xs text-[#526059]">{u.email}</div>
                          </td>
                          <td className="px-5 py-3.5 font-mono text-xs text-[#14532D]">{u.rollNumber || '—'}</td>
                          <td className="px-5 py-3.5 text-xs text-[#526059] whitespace-nowrap">
                            {u.department || '—'} · {u.year || '—'} ·{' '}
                            {u.section ? `Sec ${u.section.replace('Section ', '')}` : '—'}
                          </td>
                          <td className="px-5 py-3.5 text-center">
                            {avgRating !== null ? (
                              <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#B45309]">
                                <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                                {avgRating.toFixed(1)}
                              </span>
                            ) : (
                              <span className="text-xs text-[#94A39B]">—</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-center">
                            <span
                              className={`font-mono text-xs font-semibold tabular-nums ${
                                overThreshold
                                  ? 'text-[#B91C1C]'
                                  : strikes > 0
                                    ? 'text-[#B45309]'
                                    : 'text-[#526059]'
                              }`}
                            >
                              {strikes}
                              {overThreshold && (
                                <AlertTriangle className="w-3 h-3 inline ml-1 text-[#B91C1C]" />
                              )}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            {u.blocked ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C]">
                                <Ban className="w-3.5 h-3.5" />
                                Blocked
                              </span>
                            ) : (
                              <span className="text-xs font-semibold text-[#10B981]">Active</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              disabled={busyId === u.uid}
                              onClick={() => void handleToggleBlockStudent(u)}
                              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer disabled:opacity-50 ${
                                u.blocked
                                  ? 'border-[#CBD7CE] text-[#14532D] bg-[#EEF4EF] hover:border-[#14532D]'
                                  : overThreshold
                                    ? 'border-[#B91C1C] text-white bg-[#B91C1C] hover:bg-[#991B1B]'
                                    : 'border-[#FECACA] text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2]'
                              }`}
                            >
                              {u.blocked ? 'Unblock' : 'Block'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'workers' && (
        <div className="space-y-6">
          {/* Pending / Reviewed Worker Requests */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#17231C]">Field Worker Registration Requests</h3>
            {workerRequests.length === 0 ? (
              <div className="bg-white border border-[#E3EAE4] rounded-2xl p-6 text-center text-sm text-[#526059]">
                No worker access requests submitted yet. Field workers can request access from the Worker Login tab.
              </div>
            ) : (
              <div className="space-y-3">
                <input
                  type="text"
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Optional note when approving or rejecting a worker request..."
                  className="w-full h-10 px-3.5 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                />
                {workerRequests.map((req) => (
                  <div
                    key={req.uid}
                    className="bg-white border border-[#E3EAE4] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#526059]">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold capitalize ${
                            req.status === 'approved'
                              ? 'text-[#10B981]'
                              : req.status === 'rejected'
                                ? 'text-[#B91C1C]'
                                : 'text-[#B45309]'
                          }`}
                        >
                          {req.status === 'approved' && <CheckCircle2 className="w-3.5 h-3.5" />}
                          {req.status === 'rejected' && <XCircle className="w-3.5 h-3.5" />}
                          {req.status === 'pending' && <Clock className="w-3.5 h-3.5" />}
                          {req.status}
                        </span>
                        <span>·</span>
                        <span className="font-mono">{formatDateTime(req.createdAt)}</span>
                      </div>
                      <h4 className="text-base font-semibold text-[#17231C]">{req.name}</h4>
                      <div className="text-xs text-[#526059]">
                        {req.email} · <strong className="text-[#14532D]">{req.field}</strong>
                        {req.phone ? ` · ${req.phone}` : ''}
                      </div>
                    </div>
                    {req.status === 'pending' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyId === req.uid}
                          onClick={() => void handleReviewWorkerRequest(req, 'rejected')}
                          className="px-4 py-2 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg hover:bg-[#FEE2E2] cursor-pointer disabled:opacity-50"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          disabled={busyId === req.uid}
                          onClick={() => void handleReviewWorkerRequest(req, 'approved')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-50"
                        >
                          {busyId === req.uid && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          Approve Worker
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Active & Inactive Field Workers Directory */}
          <div className="bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E3EAE4] flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[#14532D]" />
              <h3 className="text-sm font-semibold text-[#17231C]">Registered Field Workers</h3>
            </div>
            {workers.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#526059]">
                No approved field workers yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-[#E3EAE4] bg-[#F8FAF7] text-xs font-semibold text-[#526059]">
                      <th className="px-5 py-3.5">Worker Name</th>
                      <th className="px-5 py-3.5">Specialty / Field</th>
                      <th className="px-5 py-3.5">Contact</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3EAE4]">
                    {workers.map((w) => (
                      <tr key={w.uid} className="hover:bg-[#F8FAF7]">
                        <td className="px-5 py-3.5 font-semibold text-[#17231C]">{w.name}</td>
                        <td className="px-5 py-3.5 text-[#14532D] font-medium">{w.field}</td>
                        <td className="px-5 py-3.5 text-xs text-[#526059]">
                          {w.email}
                          {w.phone ? ` · ${w.phone}` : ''}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`text-xs font-semibold ${
                              w.active ? 'text-[#10B981]' : 'text-[#526059]'
                            }`}
                          >
                            {w.active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            disabled={busyId === w.uid}
                            onClick={() => void handleToggleWorker(w)}
                            className="px-3 py-1.5 text-xs font-semibold border border-[#CBD7CE] rounded-lg text-[#17231C] hover:border-[#14532D] cursor-pointer disabled:opacity-50"
                          >
                            {w.active ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'admins' && (
        <div className="bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#E3EAE4] bg-[#F8FAF7] text-xs font-semibold text-[#526059]">
                  <th className="px-5 py-3.5">Administrator Name</th>
                  <th className="px-5 py-3.5">Email</th>
                  <th className="px-5 py-3.5">Designation</th>
                  <th className="px-5 py-3.5">Department</th>
                  <th className="px-5 py-3.5">Status</th>
                  {permissions.isApprovingAdmin && (
                    <th className="px-5 py-3.5 text-right">Action</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE4]">
                {admins.map((a) => {
                  const isPrimary = a.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
                  return (
                    <tr key={a.uid} className="hover:bg-[#F8FAF7]">
                      <td className="px-5 py-3.5 font-semibold text-[#17231C]">{a.name}</td>
                      <td className="px-5 py-3.5 text-[#526059]">{a.email}</td>
                      <td className="px-5 py-3.5 text-[#17231C]">
                        {a.designation || (isPrimary ? 'Principal' : 'Campus Administrator')}
                      </td>
                      <td className="px-5 py-3.5 text-[#526059]">{a.department || 'All Departments'}</td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#10B981]">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Approved
                        </span>
                      </td>
                      {permissions.isApprovingAdmin && (
                        <td className="px-5 py-3.5 text-right">
                          {isPrimary ? (
                            <span className="text-xs text-[#526059]">Primary</span>
                          ) : (
                            <button
                              type="button"
                              disabled={busyId === a.uid}
                              onClick={() => void handleRevokeAdmin(a)}
                              className="px-3 py-1.5 text-xs font-semibold border border-[#FECACA] text-[#B91C1C] bg-[#FEF2F2] rounded-lg hover:bg-[#FEE2E2] cursor-pointer disabled:opacity-50"
                            >
                              Revoke
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'departments' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {deptOverview.map((d) => (
            <div key={d.dept} className="bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-2.5">
              <div className="text-base font-bold text-[#17231C]">{d.dept}</div>
              <div className="space-y-1.5 text-xs text-[#526059]">
                <div className="flex justify-between"><span>Students</span><span className="font-semibold text-[#17231C] tabular-nums">{d.stuCount}</span></div>
                <div className="flex justify-between"><span>Reports</span><span className="font-semibold text-[#17231C] tabular-nums">{d.reportsCount}</span></div>
                <div className="flex justify-between"><span>Resolved</span><span className="font-semibold text-[#10B981] tabular-nums">{d.resolvedCount}</span></div>
                <div className="flex justify-between"><span>Verified Activities</span><span className="font-semibold text-[#17231C] tabular-nums">{d.activities}</span></div>
              </div>
              <div className="pt-2 border-t border-[#E3EAE4] flex justify-between items-baseline">
                <span className="text-xs text-[#526059]">Green Points</span>
                <span className="font-mono text-lg font-bold text-[#14532D] tabular-nums">{d.points}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'years' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {yearOverview.map((y) => (
            <div key={y.year} className="bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-2.5">
              <div className="text-lg font-bold text-[#17231C]">{y.year}</div>
              <div className="space-y-1.5 text-xs text-[#526059]">
                <div className="flex justify-between"><span>Students</span><span className="font-semibold text-[#17231C] tabular-nums">{y.stuCount}</span></div>
                <div className="flex justify-between"><span>Reports</span><span className="font-semibold text-[#17231C] tabular-nums">{y.reportsCount}</span></div>
                <div className="flex justify-between"><span>Verified Activities</span><span className="font-semibold text-[#17231C] tabular-nums">{y.activities}</span></div>
              </div>
              <div className="pt-2 border-t border-[#E3EAE4] flex justify-between items-baseline">
                <span className="text-xs text-[#526059]">Green Points</span>
                <span className="font-mono text-lg font-bold text-[#14532D] tabular-nums">{y.points}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'sections' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E3EAE4] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-semibold text-[#17231C]">
              {secDept} · {secYear} — Sections A through H
            </div>
            <div className="flex items-center gap-2">
              <select
                value={secDept}
                onChange={(e) => setSecDept(e.target.value)}
                className="h-10 px-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg"
              >
                {LEADERBOARD_DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <select
                value={secYear}
                onChange={(e) => setSecYear(e.target.value)}
                className="h-10 px-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg"
              >
                {ACADEMIC_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {sectionOverview.map((s) => (
              <div key={s.section} className="bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-2">
                <div className="text-base font-bold text-[#17231C]">{s.section}</div>
                <div className="text-xs text-[#526059] flex justify-between"><span>Students</span><span className="tabular-nums font-semibold text-[#17231C]">{s.stuCount}</span></div>
                <div className="text-xs text-[#526059] flex justify-between"><span>Activities</span><span className="tabular-nums font-semibold text-[#17231C]">{s.activities}</span></div>
                <div className="pt-2 border-t border-[#E3EAE4] flex justify-between items-baseline">
                  <span className="text-xs text-[#526059]">Green Points</span>
                  <span className="font-mono text-lg font-bold text-[#14532D] tabular-nums">{s.points}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'requests' && (
        <div className="space-y-4">
          {!permissions.isApprovingAdmin ? (
            <div className="bg-white border border-[#E3EAE4] rounded-2xl p-8 text-center text-sm text-[#526059]">
              Only authorized Principal or Campus Administrator accounts can review and approve
              administrator registration requests.
            </div>
          ) : adminRequests.length === 0 ? (
            <div className="bg-white border border-[#E3EAE4] rounded-2xl p-10 text-center text-sm text-[#526059]">
              No administrator registration requests submitted yet.
            </div>
          ) : (
            <div className="space-y-4">
              <input
                type="text"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Optional note to attach when approving or rejecting a request..."
                className="w-full h-10 px-3.5 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
              />
              {adminRequests.map((req) => (
                <div
                  key={req.uid}
                  className="bg-white border border-[#E3EAE4] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#526059]">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold capitalize ${
                          req.status === 'approved'
                            ? 'text-[#10B981]'
                            : req.status === 'rejected'
                              ? 'text-[#B91C1C]'
                              : 'text-[#B45309]'
                        }`}
                      >
                        {req.status === 'approved' && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {req.status === 'rejected' && <XCircle className="w-3.5 h-3.5" />}
                        {req.status === 'pending' && <Clock className="w-3.5 h-3.5" />}
                        {req.status}
                      </span>
                      <span>·</span>
                      <span className="font-mono">{formatDateTime(req.createdAt)}</span>
                    </div>
                    <h3 className="text-base font-semibold text-[#17231C]">{req.name}</h3>
                    <div className="text-xs text-[#526059]">
                      {req.email} · <strong className="text-[#17231C]">{req.designation}</strong> ·{' '}
                      {req.department}
                      {req.employeeId ? ` · ID: ${req.employeeId}` : ''}
                    </div>
                    {req.reviewNote && (
                      <div className="text-xs text-[#526059] pt-1">Note: {req.reviewNote}</div>
                    )}
                  </div>

                  {req.status === 'pending' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === req.uid}
                        onClick={() => void handleReviewRequest(req, 'rejected')}
                        className="px-4 py-2 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg hover:bg-[#FEE2E2] cursor-pointer disabled:opacity-50"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.uid}
                        onClick={() => void handleReviewRequest(req, 'approved')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-50"
                      >
                        {busyId === req.uid && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Approve Admin
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'leaderboard' && <LeaderboardPage />}

      {toast && <ToastBanner {...toast} onDismiss={() => setToast(null)} />}
    </div>
  );
};
