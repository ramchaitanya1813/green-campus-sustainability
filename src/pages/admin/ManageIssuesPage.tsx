import React, { useEffect, useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  Ban,
  Camera,
  CheckCircle2,
  Copy,
  Loader2,
  Save,
  Search,
  Star,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  CAMPUS_LOCATIONS,
  CATEGORY_DEFAULT_WORKER_FIELD,
  FAKE_REPORT_BLOCK_THRESHOLD,
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  LEADERBOARD_DEPARTMENTS,
  normalizeDepartmentKey,
} from '../../constants';
import { useAuth } from '../../context/AuthContext';
import { parseFriendlyError } from '../../firebase';
import {
  adminAssignWorkerToReport,
  adminConfirmFakeReport,
  adminDeleteReport,
  adminRateReport,
  adminSetStudentBlocked,
  adminUpdateReport,
  awardPointsForVerifiedReport,
} from '../../services/firestoreService';
import type { CampusReport, IssueCategoryName, IssuePriority, IssueStatus } from '../../types';
import { ReportTimelineModal } from '../../components/ReportTimelineModal';
import {
  CategoryIcon,
  formatDateShort,
  PriorityLabel,
  StatusLabel,
  ToastBanner,
} from '../../components/ui/Primitives';
import type { AdminOutletContext } from './AdminLayout';

export const ManageIssuesPage: React.FC<{ allowManage?: boolean }> = ({ allowManage = true }) => {
  const { profile, user, permissions } = useAuth();
  const {
    reports,
    users,
    workers,
    duplicateLocksByReportId,
    loadingReports,
    reportsError,
    reloadRankings,
    reloadUsers,
  } = useOutletContext<AdminOutletContext>();

  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);
  const [sortByDuplicates, setSortByDuplicates] = useState(false);

  const [selected, setSelected] = useState<CampusReport | null>(null);
  const [editStatus, setEditStatus] = useState<IssueStatus>('Pending');
  const [editCategory, setEditCategory] = useState<IssueCategoryName>('Water Leakage');
  const [editPriority, setEditPriority] = useState<IssuePriority>('Medium');
  const [editRemarks, setEditRemarks] = useState('');
  const [editResolution, setEditResolution] = useState('');
  const [selectedWorkerUid, setSelectedWorkerUid] = useState('');
  const [saving, setSaving] = useState(false);
  const [assigningWorker, setAssigningWorker] = useState(false);
  const [verifyingPts, setVerifyingPts] = useState(false);
  const [flaggingFake, setFlaggingFake] = useState(false);
  const [blockingStudent, setBlockingStudent] = useState(false);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const activeWorkers = useMemo(() => workers.filter((w) => w.active), [workers]);

  const sortedWorkersForSelected = useMemo(() => {
    if (!selected) return activeWorkers;
    const preferred = CATEGORY_DEFAULT_WORKER_FIELD[selected.category];
    return [...activeWorkers].sort((a, b) => {
      const aMatch = a.field === preferred ? 0 : 1;
      const bMatch = b.field === preferred ? 0 : 1;
      return aMatch - bMatch || a.name.localeCompare(b.name);
    });
  }, [activeWorkers, selected]);

  const selectedStudent = useMemo(
    () => (selected ? users.find((u) => u.uid === selected.userId) || null : null),
    [selected, users],
  );

  const openReport = (r: CampusReport) => {
    setSelected(r);
    setEditStatus(r.status);
    setEditCategory(r.category);
    setEditPriority(r.priority);
    setEditRemarks(r.adminRemarks || '');
    setEditResolution(r.resolutionNotes || '');
    if (r.assignedWorkerUid) {
      setSelectedWorkerUid(r.assignedWorkerUid);
    } else {
      const preferred = CATEGORY_DEFAULT_WORKER_FIELD[r.category];
      const match = activeWorkers.find((w) => w.field === preferred);
      setSelectedWorkerUid(match?.uid || activeWorkers[0]?.uid || '');
    }
  };

  useEffect(() => {
    const targetId = searchParams.get('report');
    if (!targetId || reports.length === 0) return;
    const match = reports.find((r) => r.reportId === targetId);
    if (match) {
      openReport(match);
      setSearch(match.reportId);
      const next = new URLSearchParams(searchParams);
      next.delete('report');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, reports]);

  const duplicateStats = useMemo(() => {
    let issuesWithDuplicates = 0;
    let totalDuplicateAttempts = 0;
    reports.forEach((r) => {
      const count = duplicateLocksByReportId[r.reportId]?.duplicateCount || 0;
      if (count > 0) {
        issuesWithDuplicates += 1;
        totalDuplicateAttempts += count;
      }
    });
    return { issuesWithDuplicates, totalDuplicateAttempts };
  }, [reports, duplicateLocksByReportId]);

  const getDuplicateUrgency = (count: number): { label: string; className: string } => {
    if (count >= 4) return { label: 'Critical urgency', className: 'text-[#991B1B]' };
    if (count >= 2) return { label: 'High urgency', className: 'text-[#C2410C]' };
    return { label: 'Elevated urgency', className: 'text-[#B45309]' };
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = reports.filter((r) => {
      const mQ =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.reportId.toLowerCase().includes(q) ||
        r.reporterName.toLowerCase().includes(q) ||
        r.building.toLowerCase().includes(q);
      const mCat = categoryFilter === 'All' || r.category === categoryFilter;
      const mLoc = locationFilter === 'All' || r.location === locationFilter;
      const mDept = deptFilter === 'All' || normalizeDepartmentKey(r.department) === deptFilter;
      const mPri = priorityFilter === 'All' || r.priority === priorityFilter;
      const mSt = statusFilter === 'All' || r.status === statusFilter;
      const dupCount = duplicateLocksByReportId[r.reportId]?.duplicateCount || 0;
      const mDup = !duplicatesOnly || dupCount > 0;
      return mQ && mCat && mLoc && mDept && mPri && mSt && mDup;
    });

    if (sortByDuplicates) {
      return [...list].sort(
        (a, b) =>
          (duplicateLocksByReportId[b.reportId]?.duplicateCount || 0) -
          (duplicateLocksByReportId[a.reportId]?.duplicateCount || 0),
      );
    }
    return list;
  }, [
    reports,
    search,
    categoryFilter,
    locationFilter,
    deptFilter,
    priorityFilter,
    statusFilter,
    duplicatesOnly,
    sortByDuplicates,
    duplicateLocksByReportId,
  ]);

  const handleSaveUpdate = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await adminUpdateReport({
        report: selected,
        status: editStatus,
        category: editCategory,
        priority: editPriority,
        adminRemarks: editRemarks,
        resolutionNotes: editResolution,
        adminName: profile?.name || user?.displayName || 'Administrator',
      });
      setToast({
        type: 'success',
        message: `Updated ${selected.reportId} to ${editStatus}. Student timeline synced.`,
      });
      setSelected(null);
      await reloadRankings();
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyPoints = async () => {
    if (!selected || !user) return;
    setVerifyingPts(true);
    try {
      await awardPointsForVerifiedReport({ report: selected, reviewerUid: user.uid });
      setToast({
        type: 'success',
        message: `Awarded +10 verified Green Points to ${selected.reporterName} for ${selected.reportId}.`,
      });
      setSelected({ ...selected, verifiedForPoints: true });
      await reloadRankings();
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setVerifyingPts(false);
    }
  };

  const handleAssignWorker = async () => {
    if (!selected || !selectedWorkerUid) return;
    const worker = activeWorkers.find((w) => w.uid === selectedWorkerUid);
    if (!worker) return;
    setAssigningWorker(true);
    try {
      await adminAssignWorkerToReport({
        report: selected,
        worker,
        adminName: profile?.name || user?.displayName || 'Administrator',
      });
      setSelected({
        ...selected,
        assignedWorkerUid: worker.uid,
        assignedWorkerName: worker.name,
        assignedWorkerField: worker.field,
        workerStatus: 'Assigned',
      });
      setToast({
        type: 'success',
        message: `Assigned ${selected.reportId} to ${worker.name} (${worker.field}).`,
      });
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setAssigningWorker(false);
    }
  };

  const handleConfirmFake = async () => {
    if (!selected) return;
    setFlaggingFake(true);
    try {
      const { newStrikeCount } = await adminConfirmFakeReport({
        report: selected,
        adminName: profile?.name || user?.displayName || 'Administrator',
        reason: selected.workerNotes || editRemarks,
      });
      setSelected({ ...selected, fakeReportFlagged: true, fakeReportConfirmed: true });
      await Promise.all([reloadUsers(), reloadRankings()]);
      setToast({
        type: 'success',
        message:
          newStrikeCount >= FAKE_REPORT_BLOCK_THRESHOLD
            ? `Confirmed fake report. ${selected.reporterName} now has ${newStrikeCount} strikes — consider blocking this account below.`
            : `Confirmed fake report. ${selected.reporterName} now has ${newStrikeCount} strike(s).`,
      });
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setFlaggingFake(false);
    }
  };

  const handleToggleBlockStudent = async (shouldBlock: boolean) => {
    if (!selected) return;
    setBlockingStudent(true);
    try {
      await adminSetStudentBlocked({
        studentUid: selected.userId,
        blocked: shouldBlock,
        reason: shouldBlock
          ? `Blocked after ${selectedStudent?.fakeReportCount ?? FAKE_REPORT_BLOCK_THRESHOLD} confirmed fake reports.`
          : '',
      });
      await Promise.all([reloadUsers(), reloadRankings()]);
      setToast({
        type: 'success',
        message: shouldBlock
          ? `Blocked student account for ${selected.reporterName}.`
          : `Unblocked student account for ${selected.reporterName}.`,
      });
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setBlockingStudent(false);
    }
  };

  const handleRateReport = async (stars: number) => {
    if (!selected) return;
    setRatingBusy(true);
    try {
      await adminRateReport({ report: selected, rating: stars });
      setSelected({ ...selected, reportRating: stars });
      await reloadRankings();
      setToast({
        type: 'success',
        message: `Rated ${selected.reportId} ${stars}/5 stars for ${selected.reporterName}.`,
      });
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setRatingBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!selected) return;
    setDeleting(true);
    try {
      await adminDeleteReport(selected);
      setToast({ type: 'success', message: `Deleted report ${selected.reportId}.` });
      setSelected(null);
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#17231C]">
          {allowManage ? 'Manage Campus Issues' : 'All Submitted Reports'}
        </h2>
        <p className="text-sm text-[#526059]">
          Filter by department, category, location, priority, or status. Verify genuine reports to
          award +10 Green Points without double-counting.
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-[#E3EAE4] rounded-2xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#718078] absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by report ID, title, reporter name, or building..."
            className="w-full h-10 pl-9 pr-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg focus:border-[#14532D] focus:bg-white focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="h-10 px-3 text-xs sm:text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg">
            <option value="All">All Departments</option>
            {LEADERBOARD_DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="h-10 px-3 text-xs sm:text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg">
            <option value="All">All Categories</option>
            {ISSUE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={locationFilter} onChange={(e) => setLocationFilter(e.target.value)} className="h-10 px-3 text-xs sm:text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg">
            <option value="All">All Locations</option>
            {CAMPUS_LOCATIONS.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="h-10 px-3 text-xs sm:text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg">
            <option value="All">All Priorities</option>
            {ISSUE_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-10 px-3 text-xs sm:text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg">
            <option value="All">All Statuses</option>
            {ISSUE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        {/* Duplicate urgency controls */}
        <div className="pt-2 border-t border-[#E3EAE4] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#526059]">
            <Copy className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
            {duplicateStats.issuesWithDuplicates > 0 ? (
              <span>
                <strong className="text-[#17231C] tabular-nums">
                  {duplicateStats.issuesWithDuplicates}
                </strong>{' '}
                active issue{duplicateStats.issuesWithDuplicates === 1 ? '' : 's'} with{' '}
                <strong className="text-[#B45309] tabular-nums">
                  {duplicateStats.totalDuplicateAttempts}
                </strong>{' '}
                duplicate report attempt{duplicateStats.totalDuplicateAttempts === 1 ? '' : 's'}
              </span>
            ) : (
              <span>No duplicate report attempts recorded on currently active issues.</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDuplicatesOnly((v) => !v)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                duplicatesOnly
                  ? 'bg-[#FEF3C7] text-[#92400E]'
                  : 'bg-[#F3F6F3] text-[#526059] hover:text-[#17231C]'
              }`}
            >
              {duplicatesOnly ? 'Showing duplicates only' : 'Filter: Duplicates only'}
            </button>
            <button
              type="button"
              onClick={() => setSortByDuplicates((v) => !v)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                sortByDuplicates
                  ? 'bg-[#14532D] text-white'
                  : 'bg-[#F3F6F3] text-[#526059] hover:text-[#17231C]'
              }`}
            >
              {sortByDuplicates ? 'Sorted by most repeated' : 'Sort by duplicates'}
            </button>
          </div>
        </div>
      </div>

      {reportsError && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-sm rounded-xl p-4">
          {reportsError}
        </div>
      )}

      <div className="bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
        {loadingReports ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => <div key={i} className="h-12 bg-[#F3F6F3] rounded-lg animate-pulse" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#526059]">
            {reports.length === 0
              ? 'No environmental reports have been submitted yet.'
              : 'No reports match your active filters.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#E3EAE4] text-xs font-semibold text-[#526059] bg-[#F8FAF7]">
                  <th className="px-5 py-3.5 whitespace-nowrap">Report ID</th>
                  <th className="px-5 py-3.5">Issue & Category</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Reporter</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Assigned Worker</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Priority</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Duplicates</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Rating</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE4]">
                {filtered.map((r) => (
                  <tr key={r.reportId} onClick={() => openReport(r)} className="hover:bg-[#F8FAF7] transition-colors cursor-pointer">
                    <td className="px-5 py-3.5 font-mono text-xs text-[#14532D] whitespace-nowrap">
                      {r.reportId}
                      {r.verifiedForPoints && (
                        <CheckCircle2 className="w-3.5 h-3.5 inline ml-1.5 text-[#10B981]" />
                      )}
                      {(r.hasStudentPhoto || r.hasWorkerPhoto) && (
                        <Camera className="w-3.5 h-3.5 inline ml-1 text-[#526059]" />
                      )}
                      {(r.fakeReportFlagged || r.fakeReportConfirmed) && (
                        <AlertTriangle className="w-3.5 h-3.5 inline ml-1 text-[#B91C1C]" />
                      )}
                    </td>
                    <td className="px-5 py-3.5 min-w-[210px]">
                      <div className="font-semibold text-[#17231C]">{r.title}</div>
                      <div className="text-xs text-[#526059] inline-flex items-center gap-1 mt-0.5">
                        <CategoryIcon category={r.category} className="w-3 h-3" />
                        {r.category}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-[#17231C] font-medium">{r.reporterName}</div>
                      <div className="text-xs text-[#526059]">
                        {r.department ? normalizeDepartmentKey(r.department) : '—'} · {formatDateShort(r.createdAt)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-xs">
                      {r.assignedWorkerName ? (
                        <div>
                          <div className="font-medium text-[#17231C]">{r.assignedWorkerName}</div>
                          <div
                            className={
                              r.workerStatus === 'Work Completed'
                                ? 'text-[#10B981] font-semibold'
                                : r.workerStatus === 'Flagged as Fake'
                                  ? 'text-[#B91C1C] font-semibold'
                                  : 'text-[#526059]'
                            }
                          >
                            {r.assignedWorkerField} · {r.workerStatus || 'Assigned'}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[#94A39B]">Unassigned</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap"><PriorityLabel priority={r.priority} /></td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {(() => {
                        const dupCount = duplicateLocksByReportId[r.reportId]?.duplicateCount || 0;
                        if (dupCount === 0) {
                          return <span className="text-xs text-[#94A39B] tabular-nums">—</span>;
                        }
                        const urgency = getDuplicateUrgency(dupCount);
                        return (
                          <div className="space-y-0.5">
                            <div className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${urgency.className}`}>
                              <Copy className="w-3 h-3" />
                              <span>
                                +{dupCount} dup ({dupCount + 1} total)
                              </span>
                            </div>
                            <div className={`text-[11px] font-medium ${urgency.className}`}>
                              {urgency.label}
                            </div>
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {typeof r.reportRating === 'number' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#B45309]">
                          <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                          {r.reportRating}
                        </span>
                      ) : (
                        <span className="text-xs text-[#94A39B]">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap"><StatusLabel status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ReportTimelineModal
        report={selected}
        onClose={() => setSelected(null)}
        footerSlot={
          selected ? (
            <div className="space-y-4">
              {/* Duplicate Urgency Signal */}
              {(() => {
                const lock = duplicateLocksByReportId[selected.reportId];
                const dupCount = lock?.duplicateCount || 0;
                if (dupCount <= 0) return null;
                const urgency = getDuplicateUrgency(dupCount);
                return (
                  <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 text-xs">
                      <div className={`inline-flex items-center gap-1.5 font-semibold ${urgency.className}`}>
                        <Copy className="w-3.5 h-3.5" />
                        <span>
                          {dupCount} duplicate report{dupCount === 1 ? '' : 's'} received · {urgency.label}
                        </span>
                      </div>
                      <p className="text-[#78350F] leading-relaxed tabular-nums">
                        Total demand: <strong>{dupCount + 1}</strong> students flagged this exact{' '}
                        <strong>{selected.location}</strong> / <strong>{selected.building}</strong> /{' '}
                        <strong>{selected.category}</strong> problem.
                        {lock?.lastDuplicateAt
                          ? ` Latest repeat: ${formatDateShort(lock.lastDuplicateAt)}.`
                          : ''}
                      </p>
                    </div>
                    {allowManage && editPriority !== 'Urgent' && (
                      <button
                        type="button"
                        onClick={() => setEditPriority('Urgent')}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#B91C1C] rounded-lg hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                      >
                        Set Priority: Urgent
                      </button>
                    )}
                  </div>
                );
              })()}

              {/* Worker Assignment Row */}
              {allowManage && (
                <div className="bg-[#F8FAF7] border border-[#E3EAE4] rounded-xl p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#17231C]">
                      <Wrench className="w-3.5 h-3.5 text-[#14532D]" />
                      Assign Field Worker
                    </span>
                    <span className="text-[#526059]">
                      Recommended:{' '}
                      <strong className="text-[#14532D]">
                        {CATEGORY_DEFAULT_WORKER_FIELD[selected.category]}
                      </strong>
                    </span>
                  </div>
                  {activeWorkers.length === 0 ? (
                    <p className="text-xs text-[#526059]">
                      No active field workers yet. Approve worker requests under{' '}
                      <strong className="text-[#17231C]">Users & Departments → Workers & Requests</strong>.
                    </p>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        value={selectedWorkerUid}
                        onChange={(e) => setSelectedWorkerUid(e.target.value)}
                        className="flex-1 h-9 px-3 text-xs bg-white border border-[#CBD7CE] rounded-lg"
                      >
                        {sortedWorkersForSelected.map((w) => (
                          <option key={w.uid} value={w.uid}>
                            {w.name} — {w.field}
                            {w.field === CATEGORY_DEFAULT_WORKER_FIELD[selected.category] ? ' (Best match)' : ''}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={assigningWorker || !selectedWorkerUid}
                        onClick={() => void handleAssignWorker()}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 h-9 text-xs font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        {assigningWorker && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        {selected.assignedWorkerUid ? 'Reassign Worker' : 'Assign Worker'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Green Points + Star Rating row */}
              {permissions.canVerifyActivities && (
                <div className="bg-[#EEF4EF] border border-[#CBD7CE] rounded-xl p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-[#17231C]">
                      {selected.verifiedForPoints ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#14532D]">
                          <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                          Verified for +10 Green Points
                        </span>
                      ) : (
                        <span>
                          Confirm this is a genuine report to award{' '}
                          <strong className="font-mono">+10 Green Points</strong> to {selected.reporterName}.
                        </span>
                      )}
                    </div>
                    {!selected.verifiedForPoints && (
                      <button
                        type="button"
                        disabled={verifyingPts}
                        onClick={() => void handleVerifyPoints()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-50"
                      >
                        {verifyingPts ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Award className="w-3.5 h-3.5" />}
                        Award +10 Points
                      </button>
                    )}
                  </div>

                  {/* Rate genuine report 1-5 stars */}
                  {!selected.fakeReportConfirmed && (
                    <div className="pt-2.5 border-t border-[#CBD7CE] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[#17231C] font-medium">
                        Rate Report Quality (updates student & branch rating):
                      </span>
                      <div className="inline-flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => {
                          const active = (selected.reportRating || 0) >= star;
                          return (
                            <button
                              key={star}
                              type="button"
                              disabled={ratingBusy}
                              onClick={() => void handleRateReport(star)}
                              aria-label={`Rate ${star} stars`}
                              className="p-1 rounded hover:bg-white/70 cursor-pointer disabled:opacity-50"
                            >
                              <Star
                                className={`w-4 h-4 ${
                                  active
                                    ? 'fill-[#F59E0B] text-[#F59E0B]'
                                    : 'text-[#94A39B]'
                                }`}
                              />
                            </button>
                          );
                        })}
                        {typeof selected.reportRating === 'number' && (
                          <span className="ml-1 font-mono font-semibold text-[#B45309]">
                            {selected.reportRating}/5
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Fake Report Moderation & Account Block */}
              {allowManage && (
                <div className="bg-[#FEF2F2]/70 border border-[#FECACA] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5 text-[#7F1D1D]">
                    <div className="font-semibold inline-flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-[#B91C1C]" />
                      Report Integrity & Strikes ({selectedStudent?.fakeReportCount ?? 0} / {FAKE_REPORT_BLOCK_THRESHOLD})
                    </div>
                    <p className="text-[11px]">
                      {selected.fakeReportConfirmed
                        ? 'This report is confirmed fake and counted as a strike.'
                        : selected.fakeReportFlagged
                          ? 'Worker flagged this report as fake. Confirm to add +1 strike.'
                          : 'Confirm as fake only if verified invalid. At 3+ strikes, block the student account.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!selected.fakeReportConfirmed && (
                      <button
                        type="button"
                        disabled={flaggingFake}
                        onClick={() => void handleConfirmFake()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-[#B91C1C] bg-white border border-[#FECACA] rounded-lg hover:bg-[#FEE2E2] cursor-pointer disabled:opacity-50"
                      >
                        {flaggingFake && <Loader2 className="w-3 h-3 animate-spin" />}
                        Confirm Fake (+1 Strike)
                      </button>
                    )}
                    {selectedStudent && (selectedStudent.blocked || (selectedStudent.fakeReportCount || 0) >= FAKE_REPORT_BLOCK_THRESHOLD) && (
                      <button
                        type="button"
                        disabled={blockingStudent}
                        onClick={() => void handleToggleBlockStudent(!selectedStudent.blocked)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-white bg-[#B91C1C] rounded-lg hover:bg-[#991B1B] cursor-pointer disabled:opacity-50"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        {selectedStudent.blocked ? 'Unblock Student' : 'Block Student Account'}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {allowManage &&
                (permissions.canManageAnyReport ||
                  (permissions.isDepartmentScoped &&
                    permissions.departmentScope === normalizeDepartmentKey(selected.department))) && (
                  <>
                    <div className="text-xs font-semibold text-[#14532D]">Administrator Update Controls</div>
                    <div className="grid sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-[#526059]">Status</label>
                        <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as IssueStatus)} className="w-full h-10 px-3 text-sm bg-white border border-[#CBD7CE] rounded-lg">
                          {ISSUE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-[#526059]">Category</label>
                        <select value={editCategory} onChange={(e) => setEditCategory(e.target.value as IssueCategoryName)} className="w-full h-10 px-3 text-sm bg-white border border-[#CBD7CE] rounded-lg">
                          {ISSUE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-[#526059]">Priority</label>
                        <select value={editPriority} onChange={(e) => setEditPriority(e.target.value as IssuePriority)} className="w-full h-10 px-3 text-sm bg-white border border-[#CBD7CE] rounded-lg">
                          {ISSUE_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[#526059]">Administrator Remarks</label>
                      <textarea rows={2} maxLength={1000} value={editRemarks} onChange={(e) => setEditRemarks(e.target.value)} className="w-full p-3 text-sm bg-white border border-[#CBD7CE] rounded-lg" />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[#526059]">Resolution Information</label>
                      <textarea rows={2} maxLength={1000} value={editResolution} onChange={(e) => setEditResolution(e.target.value)} className="w-full p-3 text-sm bg-white border border-[#CBD7CE] rounded-lg" />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      {permissions.isApprovingAdmin ? (
                        <button
                          type="button"
                          disabled={deleting || saving}
                          onClick={() => void handleDelete()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#B91C1C] border border-[#FECACA] bg-[#FEF2F2] rounded-lg hover:bg-[#FEE2E2] cursor-pointer disabled:opacity-50"
                        >
                          {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                          Delete Report
                        </button>
                      ) : <div />}
                      <button
                        type="button"
                        disabled={saving || deleting}
                        onClick={() => void handleSaveUpdate()}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-50"
                      >
                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        Save Status Update
                      </button>
                    </div>
                  </>
                )}
            </div>
          ) : null
        }
      />

      {toast && <ToastBanner {...toast} onDismiss={() => setToast(null)} />}
    </div>
  );
};
