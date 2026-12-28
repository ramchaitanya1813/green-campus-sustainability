import React, { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  FolderOpen,
  Lightbulb,
  Loader2,
  Users,
} from 'lucide-react';
import { ISSUE_CATEGORIES, ISSUE_PRIORITIES } from '../../constants';
import { useAuth } from '../../context/AuthContext';
import { parseFriendlyError } from '../../firebase';
import { seedInitialCatalogForAdmin } from '../../services/firestoreService';
import {
  AnimatedCounter,
  CategoryIcon,
  formatDateShort,
  formatDateTime,
  PriorityLabel,
  StatusLabel,
  ToastBanner,
} from '../../components/ui/Primitives';
import type { AdminOutletContext } from './AdminLayout';

const PRIORITY_COLORS: Record<string, string> = {
  Low: '#94A39B',
  Medium: '#10B981',
  High: '#D97706',
  Urgent: '#DC2626',
};

export const AdminOverview: React.FC = () => {
  const { user } = useAuth();
  const { reports, users, duplicateLocks, loadingReports, loadingUsers, reportsError } =
    useOutletContext<AdminOutletContext>();
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const repeatedIssues = useMemo(() => {
    const byId = new Map(reports.map((r) => [r.reportId, r]));
    return duplicateLocks
      .filter((lock) => (lock.duplicateCount || 0) > 0 && lock.status !== 'Resolved')
      .sort((a, b) => (b.duplicateCount || 0) - (a.duplicateCount || 0))
      .slice(0, 5)
      .map((lock) => ({
        lock,
        report: byId.get(lock.reportId) || null,
      }));
  }, [duplicateLocks, reports]);

  const stats = useMemo(() => {
    const total = reports.length;
    const pending = reports.filter((r) => r.status === 'Pending').length;
    const inProgress = reports.filter((r) => r.status === 'In Progress').length;
    const resolved = reports.filter((r) => r.status === 'Resolved').length;
    const rate = total > 0 ? Math.round((resolved / total) * 100) : 0;
    return { total, pending, inProgress, resolved, rate };
  }, [reports]);

  const monthlyTrends = useMemo(() => {
    const map = new Map<string, { month: string; submitted: number; resolved: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      map.set(key, { month: label, submitted: 0, resolved: 0 });
    }
    reports.forEach((r) => {
      const d = r.createdAt && 'toDate' in r.createdAt ? r.createdAt.toDate() : null;
      if (!d) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = map.get(key);
      if (bucket) {
        bucket.submitted += 1;
        if (r.status === 'Resolved') bucket.resolved += 1;
      }
    });
    return Array.from(map.values());
  }, [reports]);

  const categoryData = useMemo(
    () =>
      ISSUE_CATEGORIES.map((c) => ({
        name: c.replace('Poor Green Space Maintenance', 'Green Space').replace('Other Environmental Issues', 'Other').replace('Environmental Pollution', 'Pollution').replace('Electricity Wastage', 'Electricity').replace('Water Leakage', 'Water').replace('Waste Management', 'Waste'),
        count: reports.filter((r) => r.category === c).length,
      })),
    [reports],
  );

  const priorityData = useMemo(
    () =>
      ISSUE_PRIORITIES.map((p) => ({
        name: p,
        value: reports.filter((r) => r.priority === p).length,
        color: PRIORITY_COLORS[p],
      })).filter((d) => d.value > 0),
    [reports],
  );

  const activityFeed = useMemo(() => {
    const items: Array<{
      id: string;
      reportId: string;
      title: string;
      status: string;
      remark: string;
      updatedBy: string;
      updatedAt: string;
    }> = [];
    reports.forEach((r) => {
      (r.statusHistory || []).forEach((h, i) => {
        items.push({
          id: `${r.reportId}-${i}-${h.updatedAt}`,
          reportId: r.reportId,
          title: r.title,
          status: h.status,
          remark: h.remark,
          updatedBy: h.updatedBy,
          updatedAt: h.updatedAt,
        });
      });
    });
    return items
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 6);
  }, [reports]);

  const handleSeedCatalog = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      const res = await seedInitialCatalogForAdmin(user.uid);
      if (res.tipsAdded + res.categoriesAdded + res.announcementsAdded === 0) {
        setToast({ type: 'success', message: 'Catalog and public statistics are already initialized.' });
      } else {
        setToast({
          type: 'success',
          message: `Initialized ${res.tipsAdded} tips, ${res.categoriesAdded} categories, and ${res.announcementsAdded} announcements.`,
        });
      }
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      {reportsError && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-sm rounded-xl p-4">
          {reportsError}
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total Complaints', value: stats.total, icon: FolderOpen, tone: 'text-[#14532D]', to: '/admin/manage' },
          { label: 'Pending Issues', value: stats.pending, icon: Clock, tone: 'text-[#B45309]', to: '/admin/manage' },
          { label: 'In Progress', value: stats.inProgress, icon: Loader2, tone: 'text-[#0F766E]', to: '/admin/manage' },
          { label: 'Resolved Issues', value: stats.resolved, icon: CheckCircle2, tone: 'text-[#10B981]', to: '/admin/leaderboard' },
          { label: 'Registered Users', value: users.length, icon: Users, tone: 'text-[#14532D]', isUser: true, to: '/admin/users' },
        ].map((card) => {
          const Icon = card.icon;
          const isLoading = card.isUser ? loadingUsers : loadingReports;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="group bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-2.5 transition-all duration-200 hover:border-[#14532D]/40 hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#526059]">
                <span className="truncate group-hover:text-[#17231C] transition-colors">{card.label}</span>
                <Icon className={`w-4 h-4 shrink-0 ${card.tone}`} />
              </div>
              <div className="text-3xl font-bold tracking-tight text-[#17231C] tabular-nums">
                {isLoading ? '—' : <AnimatedCounter value={card.value} />}
              </div>
            </Link>
          );
        })}
      </div>

      {/* Resolution Rate Banner + Catalog Setup Action */}
      <div className="bg-white border border-[#E3EAE4] rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex-1 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-[#17231C]">Verified Campus Resolution Rate</span>
            <span className="font-mono font-semibold text-[#14532D] tabular-nums">{stats.rate}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#EEF4EF] overflow-hidden">
            <div
              className="h-full bg-[#10B981] rounded-full transition-all duration-500"
              style={{ width: `${stats.rate}%` }}
            />
          </div>
        </div>
        <button
          type="button"
          disabled={seeding}
          onClick={handleSeedCatalog}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#14532D] bg-[#EEF4EF] border border-[#CBD7CE] rounded-lg hover:bg-[#E3EAE4] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {seeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
          Initialize Default Catalog
        </button>
      </div>

      {/* Monthly Trend + Priority */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-[#E3EAE4] rounded-2xl p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-[#17231C]">Monthly Complaint Trends</h3>
            <p className="text-xs text-[#526059]">Submitted vs. resolved issues over the last 6 months</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyTrends} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="gcSubmitted" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14532D" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#14532D" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gcResolved" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE4" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E3EAE4', fontSize: 12 }} />
                <Area type="monotone" dataKey="submitted" name="Submitted" stroke="#14532D" strokeWidth={2} fill="url(#gcSubmitted)" />
                <Area type="monotone" dataKey="resolved" name="Resolved" stroke="#10B981" strokeWidth={2} fill="url(#gcResolved)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E3EAE4] rounded-2xl p-6 flex flex-col">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-[#17231C]">Priority Distribution</h3>
            <p className="text-xs text-[#526059]">Share of complaints by urgency</p>
          </div>
          {priorityData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-[#526059]">
              No reports recorded yet.
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-between gap-4">
              <div className="w-full h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={priorityData} dataKey="value" nameKey="name" innerRadius={42} outerRadius={68} paddingAngle={2}>
                      {priorityData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full grid grid-cols-2 gap-2 text-xs">
                {ISSUE_PRIORITIES.map((p) => {
                  const count = reports.filter((r) => r.priority === p).length;
                  return (
                    <div key={p} className="flex items-center justify-between px-2 py-1">
                      <span className="inline-flex items-center gap-1.5 text-[#526059]">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: PRIORITY_COLORS[p] }} />
                        {p}
                      </span>
                      <span className="font-semibold text-[#17231C] tabular-nums">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Category Distribution */}
      <div className="bg-white border border-[#E3EAE4] rounded-2xl p-6">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-[#17231C]">Category-wise Distribution</h3>
          <p className="text-xs text-[#526059]">All environmental complaints grouped by category</p>
        </div>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE4" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E3EAE4', fontSize: 12 }} />
              <Bar dataKey="count" name="Issues" fill="#14532D" radius={[6, 6, 0, 0]} maxBarSize={48} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Most Repeated Issues (Urgency Watch) */}
      {repeatedIssues.length > 0 && (
        <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#FDE68A] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Copy className="w-4 h-4 text-[#B45309]" />
              <h3 className="text-base font-semibold text-[#17231C]">
                Most Repeated Issues (Urgency Watch)
              </h3>
            </div>
            <Link
              to="/admin/manage"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#92400E] hover:underline"
            >
              Review in Manage Issues
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-[#FDE68A]/70 bg-white">
            {repeatedIssues.map(({ lock, report }) => {
              const dupCount = lock.duplicateCount || 0;
              const toneClass =
                dupCount >= 4
                  ? 'text-[#991B1B]'
                  : dupCount >= 2
                    ? 'text-[#C2410C]'
                    : 'text-[#B45309]';
              const urgencyLabel =
                dupCount >= 4
                  ? 'Critical urgency'
                  : dupCount >= 2
                    ? 'High urgency'
                    : 'Elevated urgency';
              return (
                <Link
                  key={lock.dedupeKey}
                  to={`/admin/manage?report=${encodeURIComponent(lock.reportId)}`}
                  className="px-6 py-3.5 hover:bg-[#FFFBEB]/60 transition-colors flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#526059]">
                      <span className="font-mono text-[#14532D]">{lock.reportId}</span>
                      <span aria-hidden="true">·</span>
                      <span>{lock.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{lock.status}</span>
                    </div>
                    <div className="text-sm font-semibold text-[#17231C] truncate">
                      {report?.title || `${lock.location} — ${lock.building}`}
                    </div>
                    <div className="text-xs text-[#526059]">
                      {lock.location} · {lock.building}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`text-sm font-bold tabular-nums ${toneClass}`}>
                      {dupCount} duplicate{dupCount === 1 ? '' : 's'} ({dupCount + 1} total)
                    </div>
                    <div className={`text-[11px] font-medium ${toneClass}`}>{urgencyLabel}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Reports & Latest Activity Feed */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E3EAE4] flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#17231C]">Recent Reports</h3>
            <Link
              to="/admin/manage"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D] hover:underline"
            >
              Manage issues
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {reports.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#526059]">No reports submitted yet.</div>
          ) : (
            <div className="divide-y divide-[#E3EAE4]">
              {reports.slice(0, 5).map((r) => (
                <Link
                  key={r.reportId}
                  to="/admin/manage"
                  className="px-6 py-4 hover:bg-[#F8FAF7] transition-colors flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#526059]">
                      <span className="font-mono text-[#14532D]">{r.reportId}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <CategoryIcon category={r.category} className="w-3.5 h-3.5" />
                        {r.category}
                      </span>
                      <span>·</span>
                      <PriorityLabel priority={r.priority} />
                    </div>
                    <div className="text-sm font-semibold text-[#17231C] truncate">{r.title}</div>
                    <div className="text-xs text-[#526059]">
                      {r.reporterName} · {r.location} · {formatDateShort(r.createdAt)}
                    </div>
                  </div>
                  <StatusLabel status={r.status} />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E3EAE4] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#14532D]" />
            <h3 className="text-base font-semibold text-[#17231C]">Latest Activity Feed</h3>
          </div>
          {activityFeed.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#526059]">No activity recorded yet.</div>
          ) : (
            <div className="divide-y divide-[#E3EAE4]">
              {activityFeed.map((item) => (
                <div key={item.id} className="px-6 py-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-[#14532D]">{item.reportId}</span>
                    <span className="text-[#526059] tabular-nums">{formatDateTime(item.updatedAt)}</span>
                  </div>
                  <div className="text-xs text-[#17231C]">
                    <span className="font-semibold">{item.updatedBy}</span> marked as{' '}
                    <span className="font-semibold text-[#14532D]">{item.status}</span>
                  </div>
                  <div className="text-xs text-[#526059] line-clamp-1">{item.remark}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Access: Wastage & Pollution Reduction Suggestions */}
      <div className="bg-white border border-[#E3EAE4] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EEF4EF] text-[#14532D] flex items-center justify-center shrink-0">
            <Lightbulb className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-[#17231C]">
              Wastage & Pollution Reduction Suggestions
            </h3>
            <p className="text-xs text-[#526059]">
              Browse and publish campus actions for water wastage, electricity loss, construction
              pollution, environmental pollution, noise, plastic, e-waste, and light pollution.
            </p>
          </div>
        </div>
        <Link
          to="/admin/tips"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          Open Suggestions
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {toast && <ToastBanner {...toast} onDismiss={() => setToast(null)} />}
    </div>
  );
};
