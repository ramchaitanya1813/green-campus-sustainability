import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { CheckCircle2, ClipboardList, Clock, Loader2, User, Wrench } from 'lucide-react';
import { DashboardShell, NavItem } from '../../components/DashboardShell';
import {
  QuickSearchItem,
  QuickSearchPalette,
  QuickSearchTrigger,
  useQuickSearchHotkey,
} from '../../components/QuickSearchPalette';
import { useAuth } from '../../context/AuthContext';
import { db, handleFirestoreError } from '../../firebase';
import { CampusReport, OperationType } from '../../types';

export interface WorkerOutletContext {
  tasks: CampusReport[];
  loadingTasks: boolean;
  tasksError: string | null;
}

const WORKER_NAV: NavItem[] = [
  { label: 'Assigned Tasks', to: '/worker', icon: ClipboardList },
  { label: 'Completed Work', to: '/worker/completed', icon: CheckCircle2 },
  { label: 'Profile', to: '/worker/profile', icon: User },
];

const TITLES: Record<string, string> = {
  '/worker': 'Assigned Field Tasks',
  '/worker/completed': 'Completed Tasks History',
  '/worker/profile': 'Worker Profile',
};

export const WorkerLayout: React.FC = () => {
  const { user, workerRecord, authReady, isWorker } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<CampusReport[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [tasksError, setTasksError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const openSearch = useCallback(() => setSearchOpen(true), []);
  useQuickSearchHotkey(openSearch);

  useEffect(() => {
    if (!authReady || !user || !isWorker) return;
    setLoadingTasks(true);
    setTasksError(null);
    const q = query(
      collection(db, 'reports'),
      where('assignedWorkerUid', '==', user.uid),
      limit(150),
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as CampusReport)
          .sort((a, b) => {
            const ta = a.updatedAt && 'toMillis' in a.updatedAt ? a.updatedAt.toMillis() : Number.MAX_SAFE_INTEGER;
            const tb = b.updatedAt && 'toMillis' in b.updatedAt ? b.updatedAt.toMillis() : Number.MAX_SAFE_INTEGER;
            return tb - ta;
          });
        setTasks(list);
        setLoadingTasks(false);
      },
      (err) => {
        setLoadingTasks(false);
        setTasksError(err.message);
        try {
          handleFirestoreError(err, OperationType.LIST, 'reports');
        } catch {
          // inline banner shows error
        }
      },
    );
    return unsub;
  }, [authReady, user, isWorker]);

  const searchItems = useMemo<QuickSearchItem[]>(() => {
    const items: QuickSearchItem[] = WORKER_NAV.map((nav) => ({
      id: `worker-nav-${nav.to}`,
      group: 'Quick Actions',
      title: nav.label,
      subtitle: TITLES[nav.to] || nav.label,
      icon: nav.icon,
      action: () => navigate(nav.to),
    }));

    tasks.forEach((t) => {
      const ws = t.workerStatus || 'Assigned';
      items.push({
        id: `worker-task-${t.reportId}`,
        group: 'Assigned Tasks',
        title: t.title,
        subtitle: `${t.reportId} · ${t.location} · ${t.building}`,
        keywords: `${t.category} ${t.priority} ${ws} ${t.status}`,
        icon:
          ws === 'Work Completed'
            ? CheckCircle2
            : ws === 'In Progress'
              ? Loader2
              : Clock,
        trailing: ws,
        trailingTone:
          ws === 'Work Completed'
            ? 'forest'
            : ws === 'Flagged as Fake'
              ? 'red'
              : ws === 'In Progress'
                ? 'teal'
                : 'amber',
        action: () =>
          navigate(
            `${ws === 'Work Completed' ? '/worker/completed' : '/worker'}?report=${encodeURIComponent(t.reportId)}`,
          ),
      });
    });

    return items;
  }, [tasks, navigate]);

  return (
    <>
      <DashboardShell
        roleLabel={workerRecord?.field ? `${workerRecord.field} Portal` : 'Worker Portal'}
        navItems={WORKER_NAV}
        pageTitle={TITLES[location.pathname] || 'Worker Portal'}
        headerSearch={
          <QuickSearchTrigger
            onClick={openSearch}
            placeholder="Search assigned tasks, status..."
          />
        }
        headerAction={
          workerRecord?.field ? (
            <span className="hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold text-[#14532D] whitespace-nowrap">
              <Wrench className="w-3.5 h-3.5" />
              {workerRecord.field}
            </span>
          ) : undefined
        }
      >
        <Outlet
          context={{
            tasks,
            loadingTasks,
            tasksError,
          } satisfies WorkerOutletContext}
        />
      </DashboardShell>
      <QuickSearchPalette
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        items={searchItems}
        scopeLabel="Worker Portal"
        placeholder="Search assigned tasks, problem status, campus location..."
        quickFilters={['Assigned Tasks', 'Quick Actions']}
      />
    </>
  );
};
