import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import {
  Award,
  BarChart3,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  FolderOpen,
  LayoutDashboard,
  Lightbulb,
  Loader2,
  RefreshCw,
  Settings,
  Tags,
  Trophy,
  UserCircle2,
} from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/DashboardShell';
import {
  QuickSearchItem,
  QuickSearchPalette,
  QuickSearchTrigger,
  useQuickSearchHotkey,
} from '../../components/QuickSearchPalette';
import { CAMPUS_REDUCTION_SUGGESTIONS } from '../../constants';
import { useAuth } from '../../context/AuthContext';
import { db, handleFirestoreError } from '../../firebase';
import {
  fetchAllAdminRequests,
  fetchAllRankings,
  fetchAllUsers,
  fetchAllWorkerRequests,
  fetchAllWorkers,
} from '../../services/firestoreService';
import {
  computeBranchReportStats,
  computeStudentReportRankings,
} from '../../utils/reportRankings';
import {
  ActiveIssueLock,
  AdminRequest,
  CampusReport,
  OperationType,
  StudentRankingEntry,
  UserProfile,
  WorkerRecord,
  WorkerRequest,
} from '../../types';

export interface AdminOutletContext {
  reports: CampusReport[];
  users: UserProfile[];
  rankings: StudentRankingEntry[];
  adminRequests: AdminRequest[];
  workers: WorkerRecord[];
  workerRequests: WorkerRequest[];
  duplicateLocks: ActiveIssueLock[];
  duplicateLocksByReportId: Record<string, ActiveIssueLock>;
  loadingReports: boolean;
  loadingUsers: boolean;
  reportsError: string | null;
  reloadUsers: () => Promise<void>;
  reloadAdminRequests: () => Promise<void>;
  reloadWorkers: () => Promise<void>;
  reloadWorkerRequests: () => Promise<void>;
  reloadRankings: () => Promise<void>;
}

const ADMIN_NAV: NavItem[] = [
  { label: 'Overview', to: '/admin', icon: LayoutDashboard },
  { label: 'All Reports', to: '/admin/reports', icon: FolderOpen },
  { label: 'Manage Issues', to: '/admin/manage', icon: ClipboardList },
  { label: 'Verify Activities', to: '/admin/activities', icon: Award },
  { label: 'Users & Departments', to: '/admin/users', icon: Building2 },
  { label: 'Leaderboard', to: '/admin/leaderboard', icon: Trophy },
  { label: 'Categories', to: '/admin/categories', icon: Tags },
  { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
  { label: 'Suggestions & Tips', to: '/admin/tips', icon: Lightbulb },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
];

const TITLES: Record<string, string> = {
  '/admin': 'Admin Overview',
  '/admin/reports': 'All Reports',
  '/admin/manage': 'Manage Issues',
  '/admin/activities': 'Verify Green Activities',
  '/admin/users': 'Users & Departments',
  '/admin/leaderboard': 'Student & Branch Rankings',
  '/admin/categories': 'Categories',
  '/admin/analytics': 'Department Analytics',
  '/admin/tips': 'Suggestions & Tips',
  '/admin/settings': 'Settings & Announcements',
};

export const AdminLayout: React.FC = () => {
  const { authReady, isAdmin, permissions } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [reports, setReports] = useState<CampusReport[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [rankings, setRankings] = useState<StudentRankingEntry[]>([]);
  const [adminRequests, setAdminRequests] = useState<AdminRequest[]>([]);
  const [workers, setWorkers] = useState<WorkerRecord[]>([]);
  const [workerRequests, setWorkerRequests] = useState<WorkerRequest[]>([]);
  const [duplicateLocks, setDuplicateLocks] = useState<ActiveIssueLock[]>([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const openSearch = useCallback(() => setSearchOpen(true), []);
  useQuickSearchHotkey(openSearch);

  useEffect(() => {
    if (!authReady || !isAdmin) return;
    setLoadingReports(true);
    setReportsError(null);
    const q = query(collection(db, 'reports'), limit(250));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as CampusReport)
          .sort((a, b) => {
            const ta = a.createdAt && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : Number.MAX_SAFE_INTEGER;
            const tb = b.createdAt && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : Number.MAX_SAFE_INTEGER;
            return tb - ta;
          });
        setReports(list);
        setLoadingReports(false);
      },
      (err) => {
        setLoadingReports(false);
        setReportsError(err.message);
        try {
          handleFirestoreError(err, OperationType.LIST, 'reports');
        } catch {
          // inline banner handles error
        }
      },
    );
    return unsub;
  }, [authReady, isAdmin]);

  useEffect(() => {
    if (!authReady || !isAdmin) return;
    const q = query(collection(db, 'activeIssueLocks'), limit(250));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as ActiveIssueLock)
          .sort((a, b) => (b.duplicateCount || 0) - (a.duplicateCount || 0));
        setDuplicateLocks(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'activeIssueLocks');
        } catch {
          // non-fatal fallback: admin tables still load reports normally
        }
      },
    );
    return unsub;
  }, [authReady, isAdmin]);

  const duplicateLocksByReportId = useMemo<Record<string, ActiveIssueLock>>(() => {
    const map: Record<string, ActiveIssueLock> = {};
    duplicateLocks.forEach((lock) => {
      if (lock.reportId) {
        map[lock.reportId] = lock;
      }
    });
    return map;
  }, [duplicateLocks]);

  const reloadUsers = useCallback(async () => {
    if (!authReady || !isAdmin) return;
    setLoadingUsers(true);
    try {
      const list = await fetchAllUsers();
      setUsers(list);
    } catch {
      // handled in UI
    } finally {
      setLoadingUsers(false);
    }
  }, [authReady, isAdmin]);

  const reloadRankings = useCallback(async () => {
    if (!authReady || !isAdmin) return;
    try {
      setRankings(await fetchAllRankings());
    } catch {
      setRankings([]);
    }
  }, [authReady, isAdmin]);

  const reloadAdminRequests = useCallback(async () => {
    if (!authReady || !isAdmin || !permissions.isApprovingAdmin) {
      setAdminRequests([]);
      return;
    }
    try {
      setAdminRequests(await fetchAllAdminRequests());
    } catch {
      setAdminRequests([]);
    }
  }, [authReady, isAdmin, permissions.isApprovingAdmin]);

  const reloadWorkers = useCallback(async () => {
    if (!authReady || !isAdmin) return;
    try {
      setWorkers(await fetchAllWorkers());
    } catch {
      setWorkers([]);
    }
  }, [authReady, isAdmin]);

  const reloadWorkerRequests = useCallback(async () => {
    if (!authReady || !isAdmin) return;
    try {
      setWorkerRequests(await fetchAllWorkerRequests());
    } catch {
      setWorkerRequests([]);
    }
  }, [authReady, isAdmin]);

  useEffect(() => {
    void reloadUsers();
    void reloadRankings();
    void reloadAdminRequests();
    void reloadWorkers();
    void reloadWorkerRequests();
  }, [reloadUsers, reloadRankings, reloadAdminRequests, reloadWorkers, reloadWorkerRequests]);

  const handleRefreshAll = () => {
    void reloadUsers();
    void reloadRankings();
    void reloadAdminRequests();
    void reloadWorkers();
    void reloadWorkerRequests();
  };

  const searchItems = useMemo<QuickSearchItem[]>(() => {
    const items: QuickSearchItem[] = [];

    ADMIN_NAV.forEach((nav) => {
      items.push({
        id: `admin-nav-${nav.to}`,
        group: 'Quick Actions',
        title: nav.label,
        subtitle: TITLES[nav.to] || nav.label,
        keywords:
          nav.to === '/admin/leaderboard'
            ? 'rankings rank branch bar graph solved valid students'
            : nav.to === '/admin/manage'
              ? 'problem status pending resolved assign worker fake duplicate'
              : nav.to === '/admin/analytics'
                ? 'graph chart branches department success rate'
                : '',
        icon: nav.icon,
        action: () => navigate(nav.to),
      });
    });

    const studentRanks = computeStudentReportRankings(reports, users);
    studentRanks.slice(0, 40).forEach((row) => {
      items.push({
        id: `rank-student-${row.uid}`,
        group: 'Rankings',
        title: `#${row.rank} ${row.name}`,
        subtitle: `${row.rollNumber || 'No roll'} · ${row.department} · ${row.validTotal} valid reports`,
        keywords: `student ranking solved rank ${row.successRate}%`,
        icon: Trophy,
        trailing: `${row.validSolved} solved`,
        trailingTone: row.validSolved > 0 ? 'forest' : 'muted',
        action: () =>
          navigate(
            `/admin/leaderboard?q=${encodeURIComponent(row.rollNumber || row.name)}`,
          ),
      });
    });

    const branchRanks = computeBranchReportStats(reports);
    branchRanks.forEach((b) => {
      items.push({
        id: `rank-branch-${b.branch}`,
        group: 'Rankings',
        title: `${b.branch} Branch`,
        subtitle: `Rank #${b.rank} · ${b.validTotal} valid · ${b.successRate}% solved rate`,
        keywords: 'branch ranking graph bar chart department success',
        icon: BarChart3,
        trailing: `${b.validSolved} solved`,
        trailingTone: b.validSolved > 0 ? 'forest' : 'muted',
        action: () =>
          navigate(`/admin/leaderboard?branch=${encodeURIComponent(b.branch)}`),
      });
    });

    reports.forEach((r) => {
      const dupCount = duplicateLocksByReportId[r.reportId]?.duplicateCount || 0;
      items.push({
        id: `admin-report-${r.reportId}`,
        group: 'Problem Status',
        title: r.title,
        subtitle: `${r.reportId} · ${r.reporterName} · ${r.location} · ${r.building}${dupCount > 0 ? ` · ${dupCount} duplicate${dupCount === 1 ? '' : 's'}` : ''}`,
        keywords: `${r.status} ${r.category} ${r.priority} ${r.department}${dupCount > 0 ? ' duplicate repeated urgent' : ''}`,
        icon:
          r.status === 'Resolved'
            ? CheckCircle2
            : r.status === 'In Progress'
              ? Loader2
              : Clock,
        trailing: r.fakeReportConfirmed
          ? 'Fake'
          : dupCount > 0
            ? `${dupCount} dup · ${r.status}`
            : r.status,
        trailingTone: r.fakeReportConfirmed
          ? 'red'
          : dupCount >= 3
            ? 'red'
            : dupCount > 0
              ? 'amber'
              : r.status === 'Resolved'
                ? 'forest'
                : r.status === 'In Progress'
                  ? 'teal'
                  : 'amber',
        action: () => navigate(`/admin/manage?report=${encodeURIComponent(r.reportId)}`),
      });
    });

    users.slice(0, 60).forEach((u) => {
      items.push({
        id: `admin-user-${u.uid}`,
        group: 'Users & Workers',
        title: u.name,
        subtitle: `${u.role} · ${u.department}${u.rollNumber ? ` · ${u.rollNumber}` : ''}${u.phone ? ` · ${u.phone}` : ''}`,
        keywords: `${u.email} ${u.workerField || ''} ${u.blocked ? 'blocked' : ''}`,
        icon: UserCircle2,
        trailing: u.blocked ? 'Blocked' : u.role,
        trailingTone: u.blocked ? 'red' : 'muted',
        action: () => navigate('/admin/users'),
      });
    });

    CAMPUS_REDUCTION_SUGGESTIONS.forEach((group) => {
      items.push({
        id: `admin-sug-${group.topic}`,
        group: 'Suggestions & Tips',
        title: group.topic,
        subtitle: group.summary,
        keywords: group.actions.map((a) => `${a.title} ${a.detail}`).join(' '),
        icon: Lightbulb,
        trailing: `${group.actions.length} tips`,
        trailingTone: 'muted',
        action: () => navigate('/admin/tips'),
      });
    });

    return items;
  }, [reports, users, duplicateLocksByReportId, navigate]);

  return (
    <>
      <DashboardShell
        roleLabel="Admin Console"
        navItems={ADMIN_NAV}
        pageTitle={TITLES[location.pathname] || 'Admin Console'}
        headerSearch={
          <QuickSearchTrigger
            onClick={openSearch}
            placeholder="Search rankings, problem status, users..."
          />
        }
        headerAction={
          <button
            type="button"
            onClick={handleRefreshAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#17231C] bg-white border border-[#CBD7CE] rounded-lg hover:border-[#14532D] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        }
      >
        <Outlet
          context={{
            reports,
            users,
            rankings,
            adminRequests,
            workers,
            workerRequests,
            duplicateLocks,
            duplicateLocksByReportId,
            loadingReports,
            loadingUsers,
            reportsError,
            reloadUsers,
            reloadAdminRequests,
            reloadWorkers,
            reloadWorkerRequests,
            reloadRankings,
          } satisfies AdminOutletContext}
        />
      </DashboardShell>
      <QuickSearchPalette
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        items={searchItems}
        scopeLabel="Admin Console"
        placeholder="Search student rankings, branches, report ID, problem status, users..."
        quickFilters={[
          'Rankings',
          'Problem Status',
          'Quick Actions',
          'Users & Workers',
          'Suggestions & Tips',
        ]}
      />
    </>
  );
};
