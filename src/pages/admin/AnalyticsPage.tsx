import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ACADEMIC_YEARS,
  LEADERBOARD_DEPARTMENTS,
  normalizeDepartmentKey,
  SECTIONS,
} from '../../constants';
import { AnimatedCounter } from '../../components/ui/Primitives';
import { BranchSuccessBarChart } from '../../components/admin/BranchSuccessBarChart';
import { computeBranchReportStats } from '../../utils/reportRankings';
import type { AdminOutletContext } from './AdminLayout';

const PIE_COLORS = ['#14532D', '#10B981', '#0D9488', '#65A30D', '#D97706', '#64748B', '#0284C7', '#7C3AED'];

export const AnalyticsPage: React.FC = () => {
  const { reports, rankings } = useOutletContext<AdminOutletContext>();
  const [deptFilter, setDeptFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [sectionFilter, setSectionFilter] = useState('All');
  const [rangeDays, setRangeDays] = useState<'30' | '90' | '180' | 'all'>('all');

  const cutoffMs = useMemo(() => {
    if (rangeDays === 'all') return 0;
    return Date.now() - Number(rangeDays) * 24 * 60 * 60 * 1000;
  }, [rangeDays]);

  const filteredReports = useMemo(
    () =>
      reports.filter((r) => {
        const mDept = deptFilter === 'All' || normalizeDepartmentKey(r.department) === deptFilter;
        const mYear = yearFilter === 'All' || r.year === yearFilter;
        const mSec =
          sectionFilter === 'All' ||
          r.section === sectionFilter ||
          r.section === `Section ${sectionFilter}`;
        const ms = r.createdAt && 'toMillis' in r.createdAt ? r.createdAt.toMillis() : Date.now();
        return mDept && mYear && mSec && ms >= cutoffMs;
      }),
    [reports, deptFilter, yearFilter, sectionFilter, cutoffMs],
  );

  const filteredRankings = useMemo(
    () =>
      rankings.filter((rk) => {
        const mDept = deptFilter === 'All' || normalizeDepartmentKey(rk.department) === deptFilter;
        const mYear = yearFilter === 'All' || rk.year === yearFilter;
        const mSec =
          sectionFilter === 'All' ||
          rk.section === sectionFilter ||
          rk.section === `Section ${sectionFilter}`;
        return mDept && mYear && mSec;
      }),
    [rankings, deptFilter, yearFilter, sectionFilter],
  );

  const kpis = useMemo(() => {
    const totalReports = filteredReports.length;
    const resolved = filteredReports.filter((r) => r.status === 'Resolved').length;
    const resolutionPct = totalReports > 0 ? Math.round((resolved / totalReports) * 100) : 0;
    const totalPoints = filteredRankings.reduce((s, r) => s + (r.verifiedPoints || 0), 0);
    const totalActivities = filteredRankings.reduce(
      (s, r) => s + (r.verifiedActivities || 0) + (r.verifiedReports || 0),
      0,
    );
    return { totalReports, resolved, resolutionPct, totalPoints, totalActivities };
  }, [filteredReports, filteredRankings]);

  const deptComparison = useMemo(
    () =>
      LEADERBOARD_DEPARTMENTS.map((dept) => {
        const dRank = rankings.filter((r) => normalizeDepartmentKey(r.department) === dept);
        const dRep = filteredReports.filter((r) => normalizeDepartmentKey(r.department) === dept);
        return {
          dept,
          points: dRank.reduce((s, r) => s + (r.verifiedPoints || 0), 0),
          activities: dRank.reduce((s, r) => s + (r.verifiedActivities || 0), 0),
          complaints: dRep.length,
          resolved: dRep.filter((r) => r.status === 'Resolved').length,
        };
      }),
    [rankings, filteredReports],
  );

  const branchSuccessStats = useMemo(
    () => computeBranchReportStats(filteredReports),
    [filteredReports],
  );

  const yearParticipation = useMemo(
    () =>
      ACADEMIC_YEARS.map((yr) => {
        const yRank = filteredRankings.filter((r) => r.year === yr);
        return {
          name: yr,
          value: yRank.reduce((s, r) => s + (r.verifiedPoints || 0), 0),
        };
      }).filter((x) => x.value > 0),
    [filteredRankings],
  );

  const sectionPoints = useMemo(
    () =>
      SECTIONS.map((sec) => {
        const sRank = filteredRankings.filter(
          (r) => r.section === sec || r.section === `Section ${sec}`,
        );
        return {
          section: sec,
          points: sRank.reduce((s, r) => s + (r.verifiedPoints || 0), 0),
        };
      }),
    [filteredRankings],
  );

  const monthlyTrend = useMemo(() => {
    const map = new Map<string, { month: string; reports: number; resolved: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      map.set(key, { month: d.toLocaleDateString('en-US', { month: 'short' }), reports: 0, resolved: 0 });
    }
    filteredReports.forEach((r) => {
      const d = r.createdAt && 'toDate' in r.createdAt ? r.createdAt.toDate() : null;
      if (!d) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const b = map.get(key);
      if (b) {
        b.reports += 1;
        if (r.status === 'Resolved') b.resolved += 1;
      }
    });
    return Array.from(map.values());
  }, [filteredReports]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-[#17231C]">Department Comparison Analytics</h2>
        <p className="text-sm text-[#526059]">
          Live Firestore participation metrics and verified complaint resolution counts. Participation
          scores (Green Points) are reported separately from operational complaint closures.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E3EAE4] rounded-2xl p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="h-10 px-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg">
          <option value="All">All Departments</option>
          {LEADERBOARD_DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className="h-10 px-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg">
          <option value="All">All Academic Years</option>
          {ACADEMIC_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)} className="h-10 px-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg">
          <option value="All">All Sections (A–H)</option>
          {SECTIONS.map((s) => <option key={s} value={s}>Section {s}</option>)}
        </select>
        <select value={rangeDays} onChange={(e) => setRangeDays(e.target.value as '30' | '90' | '180' | 'all')} className="h-10 px-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg">
          <option value="all">All Time</option>
          <option value="30">Last 30 Days</option>
          <option value="90">Last 90 Days</option>
          <option value="180">Last 6 Months</option>
        </select>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Complaints in Scope', value: kpis.totalReports, suffix: '' },
          { label: 'Resolution Rate', value: kpis.resolutionPct, suffix: '%' },
          { label: 'Verified Participation Pts', value: kpis.totalPoints, suffix: '' },
          { label: 'Verified Activities & Reports', value: kpis.totalActivities, suffix: '' },
        ].map((item) => (
          <div key={item.label} className="bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-1.5">
            <div className="text-xs font-medium text-[#526059]">{item.label}</div>
            <div className="text-3xl font-bold text-[#14532D] tabular-nums">
              <AnimatedCounter value={item.value} suffix={item.suffix} />
            </div>
          </div>
        ))}
      </div>

      {/* Successful Reports by Branch (Valid & Solved) */}
      <BranchSuccessBarChart
        data={branchSuccessStats}
        title="Successful Reports by Branch"
        subtitle="Valid, resolved complaints per branch within the selected filters (confirmed fake reports excluded)."
        heightClass="h-64"
        showOpenSeries={true}
      />

      {/* Department-wise Green Points & Complaints */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E3EAE4] rounded-2xl p-6">
          <h3 className="text-base font-semibold text-[#17231C] mb-1">
            Verified Green Points by Department
          </h3>
          <p className="text-xs text-[#526059] mb-4">Participation score totals per branch</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptComparison} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE4" vertical={false} />
                <XAxis dataKey="dept" tick={{ fontSize: 11, fill: '#526059' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E3EAE4', fontSize: 12 }} />
                <Bar dataKey="points" name="Green Points" fill="#14532D" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#E3EAE4] rounded-2xl p-6">
          <h3 className="text-base font-semibold text-[#17231C] mb-1">
            Environmental Complaints by Department
          </h3>
          <p className="text-xs text-[#526059] mb-4">Submitted vs. resolved operational reports</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptComparison} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE4" vertical={false} />
                <XAxis dataKey="dept" tick={{ fontSize: 11, fill: '#526059' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E3EAE4', fontSize: 12 }} />
                <Bar dataKey="complaints" name="Reported" fill="#14532D" radius={[6, 6, 0, 0]} maxBarSize={22} />
                <Bar dataKey="resolved" name="Resolved" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Year Pie + Section A-H Bar + Monthly Line */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white border border-[#E3EAE4] rounded-2xl p-6">
          <h3 className="text-base font-semibold text-[#17231C] mb-1">Year-wise Participation</h3>
          <p className="text-xs text-[#526059] mb-4">Share of verified Green Points</p>
          {yearParticipation.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-sm text-[#526059]">
              No verified points in scope yet.
            </div>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={yearParticipation} dataKey="value" nameKey="name" innerRadius={42} outerRadius={72} paddingAngle={2}>
                    {yearParticipation.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E3EAE4] rounded-2xl p-6">
          <h3 className="text-base font-semibold text-[#17231C] mb-1">Section-wise Points (A–H)</h3>
          <p className="text-xs text-[#526059] mb-4">
            {deptFilter === 'All' ? 'Aggregate across filtered scope' : `${deptFilter} filtered`}
          </p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sectionPoints} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE4" vertical={false} />
                <XAxis dataKey="section" tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E3EAE4', fontSize: 12 }} />
                <Bar dataKey="points" name="Green Points" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E3EAE4] rounded-2xl p-6">
          <h3 className="text-base font-semibold text-[#17231C] mb-1">Monthly Trend</h3>
          <p className="text-xs text-[#526059] mb-4">Reported vs. resolved over 6 months</p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyTrend} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE4" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E3EAE4', fontSize: 12 }} />
                <Line type="monotone" dataKey="reports" name="Reported" stroke="#14532D" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#10B981" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
