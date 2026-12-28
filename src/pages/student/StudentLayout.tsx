import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  Award,
  CheckCircle2,
  Clock,
  Compass,
  FilePlus2,
  FolderOpen,
  LayoutDashboard,
  Lightbulb,
  Loader2,
  MapPin,
  Megaphone,
  Plus,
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
import { CAMPUS_LOCATIONS, CAMPUS_REDUCTION_SUGGESTIONS } from '../../constants';
import { useAuth } from '../../context/AuthContext';
import { db, handleFirestoreError } from '../../firebase';
import { fetchAnnouncements } from '../../services/firestoreService';
import { CampusAnnouncement, CampusReport, OperationType } from '../../types';

export interface StudentOutletContext {
  reports: CampusReport[];
  announcements: CampusAnnouncement[];
  loadingReports: boolean;
  reportsError: string | null;
}

const STUDENT_NAV: NavItem[] = [
  { label: 'Overview', to: '/student', icon: LayoutDashboard },
  { label: 'Report an Issue', to: '/student/report', icon: FilePlus2 },
  { label: 'My Reports', to: '/student/reports', icon: FolderOpen },
  { label: 'Track Issues', to: '/student/track', icon: Compass },
  { label: 'Green Activities', to: '/student/activities', icon: Award },
  { label: 'Leaderboard', to: '/student/leaderboard', icon: Trophy },
  { label: 'Suggestions & Tips', to: '/student/tips', icon: Lightbulb },
  { label: 'Profile', to: '/student/profile', icon: UserCircle2 },
];

const TITLES: Record<string, string> = {
  '/student': 'Overview',
  '/student/report': 'Report an Issue',
  '/student/reports': 'My Reports',
  '/student/track': 'Track Issues',
  '/student/activities': 'Green Activities',
  '/student/leaderboard': 'Sustainability Leaderboard',
  '/student/tips': 'Suggestions & Tips',
  '/student/profile': 'Profile',
};

export const StudentLayout: React.FC = () => {
  const { user, authReady } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [reports, setReports] = useState<CampusReport[]>([]);
  const [announcements, setAnnouncements] = useState<CampusAnnouncement[]>([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const openSearch = useCallback(() => setSearchOpen(true), []);
  useQuickSearchHotkey(openSearch);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid) return;
    setLoadingReports(true);
    setReportsError(null);
    const q = query(
      collection(db, 'reports'),
      where('userId', '==', uid),
      limit(100),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as CampusReport);
        list.sort((a, b) => {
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
          // Handled via inline error banner state
        }
      },
    );
    return unsub;
  }, [authReady, uid]);

  useEffect(() => {
    if (!authReady || !uid) return;
    void fetchAnnouncements()
      .then(setAnnouncements)
      .catch(() => setAnnouncements([]));
  }, [authReady, uid]);

  const searchItems = useMemo<QuickSearchItem[]>(() => {
    const items: QuickSearchItem[] = [];

    STUDENT_NAV.forEach((nav) => {
      items.push({
        id: `nav-${nav.to}`,
        group: 'Quick Actions',
        title: nav.label,
        subtitle: `Open ${nav.label.toLowerCase()}`,
        keywords:
          nav.to === '/student/leaderboard'
            ? 'rankings points rank eco'
            : nav.to === '/student/track'
              ? 'problem status timeline progress pending resolved'
              : nav.to === '/student/tips'
                ? 'water electricity construction pollution wastage'
                : '',
        icon: nav.icon,
        action: () => navigate(nav.to),
      });
    });

    reports.forEach((r) => {
      items.push({
        id: `report-${r.reportId}`,
        group: 'Problem Status',
        title: r.title,
        subtitle: `${r.reportId} · ${r.location} · ${r.building} · ${r.category}`,
        keywords: `${r.status} ${r.priority} ${r.description || ''}`,
        icon:
          r.status === 'Resolved'
            ? CheckCircle2
            : r.status === 'In Progress'
              ? Loader2
              : Clock,
        trailing: r.status,
        trailingTone:
          r.status === 'Resolved'
            ? 'forest'
            : r.status === 'In Progress'
              ? 'teal'
              : 'amber',
        action: () => navigate(`/student/track?report=${encodeURIComponent(r.reportId)}`),
      });
    });

    announcements.forEach((a) => {
      items.push({
        id: `ann-${a.announcementId}`,
        group: 'Announcements',
        title: a.title,
        subtitle: `${a.category} · ${a.body}`,
        icon: Megaphone,
        action: () => navigate('/student'),
      });
    });

    CAMPUS_REDUCTION_SUGGESTIONS.forEach((group) => {
      items.push({
        id: `sug-${group.topic}`,
        group: 'Suggestions & Tips',
        title: group.topic,
        subtitle: group.summary,
        keywords: group.actions.map((a) => `${a.title} ${a.detail}`).join(' '),
        icon: Lightbulb,
        trailing: `${group.actions.length} tips`,
        trailingTone: 'muted',
        action: () => navigate('/student/tips'),
      });
    });

    CAMPUS_LOCATIONS.forEach((place) => {
      items.push({
        id: `place-${place}`,
        group: 'Campus Places',
        title: place,
        subtitle: 'Report an environmental issue at this LBRCE location',
        icon: MapPin,
        action: () => navigate('/student/report'),
      });
    });

    return items;
  }, [reports, announcements, navigate]);

  const pageTitle = TITLES[location.pathname] || 'Student Dashboard';

  return (
    <>
      <DashboardShell
        roleLabel="Student Workspace"
        navItems={STUDENT_NAV}
        pageTitle={pageTitle}
        headerSearch={
          <QuickSearchTrigger
            onClick={openSearch}
            placeholder="Search status, rankings, tips..."
          />
        }
        headerAction={
          location.pathname !== '/student/report' ? (
            <Link
              to="/student/report"
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Report Issue</span>
            </Link>
          ) : null
        }
      >
        <Outlet
          context={{
            reports,
            announcements,
            loadingReports,
            reportsError,
          } satisfies StudentOutletContext}
        />
      </DashboardShell>
      <QuickSearchPalette
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        items={searchItems}
        scopeLabel="Student Workspace"
        placeholder="Search your problem status, rankings, suggestions, LBRCE places..."
        quickFilters={[
          'Quick Actions',
          'Problem Status',
          'Suggestions & Tips',
          'Campus Places',
          'Announcements',
        ]}
      />
    </>
  );
};
