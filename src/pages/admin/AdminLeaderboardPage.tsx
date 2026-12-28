import React, { useEffect, useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import {
  Ban,
  Building2,
  CheckCircle2,
  Search,
  ShieldAlert,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { LEADERBOARD_DEPARTMENTS } from '../../constants';
import { AnimatedCounter } from '../../components/ui/Primitives';
import { BranchSuccessBarChart } from '../../components/admin/BranchSuccessBarChart';
import { LeaderboardPage } from '../shared/LeaderboardPage';
import {
  computeBranchReportStats,
  computeStudentReportRankings,
} from '../../utils/reportRankings';
import type { AdminOutletContext } from './AdminLayout';

type AdminRankView = 'solved' | 'points';

export const AdminLeaderboardPage: React.FC = () => {
  const { reports, users, loadingReports } = useOutletContext<AdminOutletContext>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useState<AdminRankView>('solved');
  const [branchFilter, setBranchFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [solvedOnly, setSolvedOnly] = useState(false);

  useEffect(() => {
    const qParam = searchParams.get('q');
    const branchParam = searchParams.get('branch');
    if (!qParam && !branchParam) return;
    setView('solved');
    if (qParam !== null) {
      setSearch(qParam);
      setBranchFilter('All');
    }
    if (branchParam !== null) {
      setBranchFilter(branchParam);
      setSearch('');
    }
    const next = new URLSearchParams(searchParams);
    next.delete('q');
    next.delete('branch');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const studentRows = useMemo(
    () => computeStudentReportRankings(reports, users),
    [reports, users],
  );

  const branchRows = useMemo(() => computeBranchReportStats(reports), [reports]);

  const totals = useMemo(() => {
    const validSolved = reports.filter((r) => r.status === 'Resolved' && !r.fakeReportConfirmed).length;
    const fakeExcluded = reports.filter((r) => Boolean(r.fakeReportConfirmed)).length;
    const rankedStudents = studentRows.filter((s) => s.validSolved > 0).length;
    const topBranch = branchRows.find((b) => b.validSolved > 0) || null;
    return { validSolved, fakeExcluded, rankedStudents, topBranch };
  }, [reports, studentRows, branchRows]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return studentRows.filter((s) => {
      if (solvedOnly && s.validSolved === 0) return false;
      if (branchFilter !== 'All' && s.department !== branchFilter) return false;
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.rollNumber.toLowerCase().includes(q) &&
        !s.department.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [studentRows, solvedOnly, branchFilter, search]);

  const topThreeStudents = useMemo(
    () => studentRows.filter((s) => s.validSolved > 0).slice(0, 3),
    [studentRows],
  );

  const availableBranchOptions = useMemo(() => {
    const base: string[] = [...LEADERBOARD_DEPARTMENTS];
    if (studentRows.some((s) => s.department === 'Other') && !base.includes('Other')) {
      base.push('Other');
    }
    return base;
  }, [studentRows]);

  return (
    <div className="space-y-6">
      {/* Admin-only mode switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-[#17231C]">
            {view === 'solved'
              ? 'Valid & Solved Report Rankings (Admin Only)'
              : 'Sustainability Leaderboard'}
          </h2>
          <p className="text-sm text-[#526059]">
            {view === 'solved'
              ? 'Live rankings calculated directly from valid, resolved environmental reports. Confirmed fake reports are excluded from all rankings and success bars.'
              : 'Campus-wide participation scores based on verified Green Points.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#EEF4EF] rounded-xl shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setView('solved')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              view === 'solved'
                ? 'bg-white text-[#14532D] shadow-xs'
                : 'text-[#526059] hover:text-[#17231C]'
            }`}
          >
            Solved Report Rankings
          </button>
          <button
            type="button"
            onClick={() => setView('points')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              view === 'points'
                ? 'bg-white text-[#14532D] shadow-xs'
                : 'text-[#526059] hover:text-[#17231C]'
            }`}
          >
            Green Points Board
          </button>
        </div>
      </div>

      {view === 'points' ? (
        <LeaderboardPage />
      ) : (
        <div className="space-y-6">
          {/* KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-[#526059]">
                <span>Valid & Solved Reports</span>
                <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
              </div>
              <div className="text-3xl font-bold text-[#14532D] tabular-nums">
                {loadingReports ? '—' : <AnimatedCounter value={totals.validSolved} />}
              </div>
            </div>

            <div className="bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-[#526059]">
                <span>Ranked Students (Solved &ge; 1)</span>
                <Users className="w-4 h-4 text-[#14532D] shrink-0" />
              </div>
              <div className="text-3xl font-bold text-[#17231C] tabular-nums">
                {loadingReports ? '—' : <AnimatedCounter value={totals.rankedStudents} />}
              </div>
            </div>

            <div className="bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-[#526059]">
                <span>Top Branch</span>
                <Building2 className="w-4 h-4 text-[#14532D] shrink-0" />
              </div>
              <div className="text-2xl font-bold text-[#17231C] truncate">
                {loadingReports ? '—' : totals.topBranch ? totals.topBranch.branch : '—'}
              </div>
              {totals.topBranch && (
                <div className="text-[11px] font-mono text-[#10B981] font-semibold">
                  {totals.topBranch.validSolved} solved
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-[#526059]">
                <span>Fake Reports Excluded</span>
                <ShieldAlert className="w-4 h-4 text-[#DC2626] shrink-0" />
              </div>
              <div className="text-3xl font-bold text-[#B91C1C] tabular-nums">
                {loadingReports ? '—' : <AnimatedCounter value={totals.fakeExcluded} />}
              </div>
            </div>
          </div>

          {/* Branch Bar Graph based on Successful Reports */}
          <BranchSuccessBarChart
            data={branchRows}
            title="Branch Bar Graph — Successful Reports"
            subtitle="Each LBRCE branch ranked by valid, solved environmental complaints. Confirmed fake reports are excluded."
            heightClass="h-72"
            showOpenSeries={true}
          />

          {/* Branch Summary Table */}
          <div className="bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E3EAE4] flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#17231C]">Branch Success Breakdown</h3>
              <span className="text-xs text-[#526059]">Sorted by valid solved count</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#E3EAE4] bg-[#F8FAF7] text-xs font-semibold text-[#526059]">
                    <th className="px-5 py-3">Rank</th>
                    <th className="px-5 py-3">Branch</th>
                    <th className="px-5 py-3 text-right">Successful (Solved)</th>
                    <th className="px-5 py-3 text-right">Valid Open</th>
                    <th className="px-5 py-3 text-right">Total Valid</th>
                    <th className="px-5 py-3 text-right">Fake Excluded</th>
                    <th className="px-5 py-3 text-right">Success Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3EAE4]">
                  {branchRows.map((b) => (
                    <tr key={b.branch} className="hover:bg-[#F8FAF7]">
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-[#14532D]">
                        #{b.rank}
                      </td>
                      <td className="px-5 py-3 font-semibold text-[#17231C]">{b.branch}</td>
                      <td className="px-5 py-3 text-right font-mono font-bold text-[#14532D] tabular-nums">
                        {b.validSolved}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-[#0F766E] tabular-nums">
                        {b.validOpen}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-[#526059] tabular-nums">
                        {b.validTotal}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums">
                        {b.fakeCount > 0 ? (
                          <span className="text-[#B91C1C] font-semibold">{b.fakeCount}</span>
                        ) : (
                          <span className="text-[#718078]">0</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs font-semibold text-[#10B981] tabular-nums">
                        {b.validTotal > 0 ? `${b.successRate}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top 3 Student Cards */}
          {topThreeStudents.length > 0 && (
            <div className="grid md:grid-cols-3 gap-4">
              {topThreeStudents.map((st, idx) => (
                <div
                  key={st.uid}
                  className={`rounded-2xl p-5 border space-y-2.5 ${
                    idx === 0
                      ? 'bg-[#14532D] text-white border-[#14532D]'
                      : 'bg-white text-[#17231C] border-[#E3EAE4]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className={`inline-flex items-center gap-1.5 ${idx === 0 ? 'text-[#A3E635]' : 'text-[#14532D]'}`}>
                      <Trophy className="w-3.5 h-3.5" />
                      Rank #{st.rank}
                    </span>
                    <span className={idx === 0 ? 'text-white/75' : 'text-[#526059]'}>
                      {st.department}
                    </span>
                  </div>
                  <div className="text-lg font-bold truncate">{st.name}</div>
                  <div className={`text-xs font-mono ${idx === 0 ? 'text-white/75' : 'text-[#526059]'}`}>
                    {st.rollNumber || 'No roll number'}
                  </div>
                  <div className="pt-2 border-t border-current/15 flex items-baseline justify-between">
                    <span className="text-xs opacity-80">Valid Solved Reports</span>
                    <span className="text-2xl font-bold font-mono tabular-nums">
                      {st.validSolved}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Student Ranking Filters & Table */}
          <div className="space-y-4">
            <div className="bg-white border border-[#E3EAE4] rounded-2xl p-4 flex flex-col md:flex-row md:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#718078] absolute left-3 top-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student name, roll number, or branch..."
                  className="w-full h-10 pl-9 pr-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg focus:border-[#14532D] focus:bg-white focus:outline-none"
                />
              </div>
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                aria-label="Filter students by branch"
                className="h-10 px-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg focus:border-[#14532D] focus:outline-none"
              >
                <option value="All">All Branches</option>
                {availableBranchOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#17231C] px-2 cursor-pointer whitespace-nowrap select-none">
                <input
                  type="checkbox"
                  checked={solvedOnly}
                  onChange={(e) => setSolvedOnly(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#14532D]"
                />
                Solved reports only (&ge; 1)
              </label>
            </div>

            <div className="bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E3EAE4] flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#17231C]">
                  Student Ranking by Valid Solved Reports
                </h3>
                <span className="text-xs text-[#526059] tabular-nums">
                  {filteredStudents.length} {filteredStudents.length === 1 ? 'student' : 'students'}
                </span>
              </div>

              {loadingReports ? (
                <div className="p-6 space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-12 bg-[#F3F6F3] rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : filteredStudents.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#526059]">
                  No students match the selected filters yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-[#E3EAE4] bg-[#F8FAF7] text-xs font-semibold text-[#526059]">
                        <th className="px-5 py-3.5">Rank</th>
                        <th className="px-5 py-3.5">Student Name</th>
                        <th className="px-5 py-3.5">Roll Number</th>
                        <th className="px-5 py-3.5">Branch</th>
                        <th className="px-5 py-3.5">Year / Sec</th>
                        <th className="px-5 py-3.5 text-right">Valid Solved</th>
                        <th className="px-5 py-3.5 text-right">Total Valid</th>
                        <th className="px-5 py-3.5 text-right">Fake Strikes</th>
                        <th className="px-5 py-3.5 text-right">Success Rate</th>
                        <th className="px-5 py-3.5 text-right">Avg Rating</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3EAE4]">
                      {filteredStudents.map((st) => (
                        <tr key={st.uid} className="hover:bg-[#F8FAF7]">
                          <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#14532D]">
                            #{st.rank}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-[#17231C]">{st.name}</span>
                              {st.blocked && (
                                <span
                                  title="Blocked student account"
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#B91C1C]"
                                >
                                  <Ban className="w-3 h-3" />
                                  Blocked
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 font-mono text-xs text-[#526059]">
                            {st.rollNumber || '—'}
                          </td>
                          <td className="px-5 py-3.5 text-[#526059]">{st.department}</td>
                          <td className="px-5 py-3.5 text-[#526059] whitespace-nowrap text-xs">
                            {st.year || '—'}
                            {st.section ? ` · Sec ${st.section.replace('Section ', '')}` : ''}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono font-bold text-[#14532D] tabular-nums">
                            {st.validSolved}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono text-[#526059] tabular-nums">
                            {st.validTotal}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono tabular-nums">
                            {st.fakeCount > 0 ? (
                              <span className="text-[#B91C1C] font-semibold">{st.fakeCount}</span>
                            ) : (
                              <span className="text-[#718078]">0</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold text-[#10B981] tabular-nums">
                            {st.validTotal > 0 ? `${st.successRate}%` : '—'}
                          </td>
                          <td className="px-5 py-3.5 text-right tabular-nums">
                            {st.avgRating !== null ? (
                              <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#B45309]">
                                <Star className="w-3.5 h-3.5 fill-current" />
                                {st.avgRating.toFixed(1)}
                                <span className="text-[#718078] font-normal">({st.ratingCount})</span>
                              </span>
                            ) : (
                              <span className="text-xs text-[#718078]">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
