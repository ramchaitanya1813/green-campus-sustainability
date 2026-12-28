import React, { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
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
  ArrowRight,
  CheckCircle2,
  Clock,
  FilePlus2,
  FolderOpen,
  Lightbulb,
  Loader2,
  Megaphone,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ISSUE_CATEGORIES } from '../../constants';
import type { CampusReport } from '../../types';
import { ReportTimelineModal } from '../../components/ReportTimelineModal';
import {
  AnimatedCounter,
  CategoryIcon,
  formatDateShort,
  PriorityLabel,
  StatusLabel,
} from '../../components/ui/Primitives';
import type { StudentOutletContext } from './StudentLayout';

export const StudentOverview: React.FC = () => {
  const { profile, user } = useAuth();
  const { reports, announcements, loadingReports, reportsError } =
    useOutletContext<StudentOutletContext>();
  const [selected, setSelected] = useState<CampusReport | null>(null);

  const stats = useMemo(() => {
    const total = reports.length;
    const pending = reports.filter((r) => r.status === 'Pending').length;
    const inProgress = reports.filter((r) => r.status === 'In Progress').length;
    const resolved = reports.filter((r) => r.status === 'Resolved').length;
    const rate = total > 0 ? Math.round((resolved / total) * 100) : 0;
    return { total, pending, inProgress, resolved, rate };
  }, [reports]);

  const statusChartData = useMemo(
    () => [
      { name: 'Pending', value: stats.pending, color: '#D97706' },
      { name: 'In Progress', value: stats.inProgress, color: '#0D9488' },
      { name: 'Resolved', value: stats.resolved, color: '#10B981' },
    ],
    [stats],
  );

  const categoryChartData = useMemo(() => {
    return ISSUE_CATEGORIES.map((cat) => ({
      name: cat.replace('Poor Green Space Maintenance', 'Green Space').replace('Other Environmental Issues', 'Other').replace('Environmental Pollution', 'Pollution').replace('Electricity Wastage', 'Electricity').replace('Water Leakage', 'Water').replace('Waste Management', 'Waste'),
      count: reports.filter((r) => r.category === cat).length,
    }));
  }, [reports]);

  const firstName = (profile?.name || user?.displayName || 'Student').split(' ')[0];

  return (
    <div className="space-y-6">
      {/* Greeting Banner */}
      <div className="bg-white border border-[#E3EAE4] rounded-2xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-bold tracking-tight text-[#17231C]">
            Welcome back, {firstName}
          </h2>
          <p className="text-sm text-[#526059] max-w-xl leading-relaxed">
            Monitor the environmental issues you have reported across campus and follow updates from
            facilities administrators in real time.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/student/report"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap"
          >
            <FilePlus2 className="w-4 h-4" />
            Quick Report Issue
          </Link>
          <Link
            to="/student/track"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#17231C] border border-[#CBD7CE] rounded-lg hover:border-[#14532D] transition-colors whitespace-nowrap"
          >
            Track Issues
          </Link>
        </div>
      </div>

      {reportsError && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-sm rounded-xl p-4">
          Unable to load reports right now: {reportsError}
        </div>
      )}

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Reports', value: stats.total, icon: FolderOpen, tone: 'text-[#14532D]', to: '/student/reports' },
          { label: 'Pending Reports', value: stats.pending, icon: Clock, tone: 'text-[#B45309]', to: '/student/track' },
          { label: 'In Progress', value: stats.inProgress, icon: Loader2, tone: 'text-[#0F766E]', to: '/student/track' },
          { label: 'Resolved Issues', value: stats.resolved, icon: CheckCircle2, tone: 'text-[#10B981]', to: '/student/reports' },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="group bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-3 transition-all duration-200 hover:border-[#14532D]/40 hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#526059]">
                <span className="group-hover:text-[#17231C] transition-colors">{card.label}</span>
                <Icon className={`w-4 h-4 ${card.tone}`} />
              </div>
              <div className="text-3xl font-bold tracking-tight text-[#17231C] tabular-nums">
                {loadingReports ? '—' : <AnimatedCounter value={card.value} />}
              </div>
            </Link>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-[#E3EAE4] rounded-2xl p-6 flex flex-col">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-[#17231C]">Report Status Overview</h3>
            <p className="text-xs text-[#526059]">
              Verified breakdown across your submitted issues
            </p>
          </div>
          {stats.total === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <p className="text-sm text-[#526059] mb-3">
                Submit your first report to see live status charts.
              </p>
              <Link
                to="/student/report"
                className="text-xs font-semibold text-[#14532D] hover:underline"
              >
                Report an Issue →
              </Link>
            </div>
          ) : (
            <div className="flex-1 min-h-[220px] flex flex-col sm:flex-row items-center gap-4">
              <div className="w-full h-52 sm:w-1/2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={74}
                      paddingAngle={2}
                    >
                      {statusChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full sm:w-1/2 space-y-2.5 text-sm">
                {statusChartData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-[#526059]">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="font-semibold text-[#17231C] tabular-nums">{item.value}</span>
                  </div>
                ))}
                <div className="pt-2.5 border-t border-[#E3EAE4] flex items-center justify-between text-xs">
                  <span className="text-[#526059]">Resolution rate</span>
                  <span className="font-semibold text-[#14532D] tabular-nums">{stats.rate}%</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E3EAE4] rounded-2xl p-6 flex flex-col">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-[#17231C]">Reports by Category</h3>
            <p className="text-xs text-[#526059]">
              Distribution of environmental concerns you have logged
            </p>
          </div>
          <div className="flex-1 min-h-[220px] h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE4" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #E3EAE4',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" name="Reports" fill="#14532D" radius={[6, 6, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Reports & Announcements */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E3EAE4] flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#17231C]">Recent Reports</h3>
            <Link
              to="/student/reports"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D] hover:underline"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {loadingReports ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 bg-[#F3F6F3] rounded-lg animate-pulse" />
              ))}
            </div>
          ) : reports.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-[#526059]">You have not submitted any environmental reports yet.</p>
              <Link
                to="/student/report"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534]"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                Submit First Report
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-[#E3EAE4]">
              {reports.slice(0, 5).map((report) => (
                <button
                  key={report.reportId}
                  type="button"
                  onClick={() => setSelected(report)}
                  className="w-full text-left px-6 py-4 hover:bg-[#F8FAF7] transition-colors flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#526059]">
                      <span className="font-mono text-[#14532D]">{report.reportId}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <CategoryIcon category={report.category} className="w-3.5 h-3.5" />
                        {report.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <PriorityLabel priority={report.priority} />
                    </div>
                    <div className="text-sm font-semibold text-[#17231C] truncate">
                      {report.title}
                    </div>
                    <div className="text-xs text-[#526059]">
                      {report.location} · {report.building} · {formatDateShort(report.createdAt)}
                    </div>
                  </div>
                  <StatusLabel status={report.status} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Verified Sustainability Summary */}
          <div className="bg-[#EEF4EF] border border-[#CBD7CE] rounded-2xl p-6 space-y-3">
            <h3 className="text-sm font-semibold text-[#14532D]">Sustainability Impact Summary</h3>
            <p className="text-sm text-[#17231C] leading-relaxed">
              You have logged <strong className="tabular-nums">{stats.total}</strong> campus issue
              {stats.total === 1 ? '' : 's'}, with{' '}
              <strong className="tabular-nums">{stats.resolved}</strong> verified as resolved by
              facilities operations.
            </p>
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs text-[#526059]">
                <span>Your resolution rate</span>
                <span className="font-semibold text-[#14532D] tabular-nums">{stats.rate}%</span>
              </div>
              <div className="h-2 rounded-full bg-white overflow-hidden">
                <div
                  className="h-full bg-[#14532D] rounded-full transition-all duration-500"
                  style={{ width: `${stats.rate}%` }}
                />
              </div>
            </div>
          </div>

          {/* Campus Announcements */}
          <div className="bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E3EAE4] flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#14532D]" />
              <h3 className="text-base font-semibold text-[#17231C]">Campus Announcements</h3>
            </div>
            {announcements.length === 0 ? (
              <div className="p-6 text-sm text-[#526059]">
                No campus announcements posted yet.
              </div>
            ) : (
              <div className="divide-y divide-[#E3EAE4]">
                {announcements.slice(0, 3).map((ann) => (
                  <div key={ann.announcementId} className="px-6 py-4 space-y-1">
                    <div className="text-xs text-[#526059]">
                      <span className="font-medium text-[#14532D]">{ann.category}</span>
                      <span className="mx-1.5">·</span>
                      <span className="tabular-nums">{formatDateShort(ann.createdAt)}</span>
                    </div>
                    <h4 className="text-sm font-semibold text-[#17231C]">{ann.title}</h4>
                    <p className="text-xs text-[#526059] leading-relaxed">{ann.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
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
              Actionable campus steps for water wastage, electricity loss, construction dust,
              environmental pollution, noise, plastic, e-waste, and light pollution.
            </p>
          </div>
        </div>
        <Link
          to="/student/tips"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          View Suggestions
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <ReportTimelineModal report={selected} onClose={() => setSelected(null)} />
    </div>
  );
};
