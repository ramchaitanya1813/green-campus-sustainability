import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, Medal, Search, Star, Trophy, Users } from 'lucide-react';
import {
  ACADEMIC_YEARS,
  LEADERBOARD_DEPARTMENTS,
  normalizeDepartmentKey,
  SECTIONS,
} from '../../constants';
import { fetchAllRankings } from '../../services/firestoreService';
import type { StudentRankingEntry } from '../../types';
import { AnimatedCounter } from '../../components/ui/Primitives';

type TabKey = 'department' | 'year' | 'section' | 'student';

export const LeaderboardPage: React.FC = () => {
  const [entries, setEntries] = useState<StudentRankingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabKey>('department');

  // Section comparison MUST explicitly identify Department + Academic Year
  const [secDept, setSecDept] = useState<string>(LEADERBOARD_DEPARTMENTS[0]);
  const [secYear, setSecYear] = useState<string>(ACADEMIC_YEARS[1]);

  // Student filters
  const [studentDeptFilter, setStudentDeptFilter] = useState('All');
  const [studentYearFilter, setStudentYearFilter] = useState('All');
  const [studentSectionFilter, setStudentSectionFilter] = useState('All');
  const [search, setSearch] = useState('');

  useEffect(() => {
    setLoading(true);
    void fetchAllRankings()
      .then(setEntries)
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, []);

  const totals = useMemo(() => {
    const totalStudents = entries.length;
    const totalPoints = entries.reduce((s, e) => s + (e.verifiedPoints || 0), 0);
    const totalActivities = entries.reduce((s, e) => s + (e.verifiedActivities || 0), 0);
    const totalResolved = entries.reduce((s, e) => s + (e.resolvedReports || 0), 0);
    return { totalStudents, totalPoints, totalActivities, totalResolved };
  }, [entries]);

  const deptRankings = useMemo(() => {
    const rows = LEADERBOARD_DEPARTMENTS.map((dept) => {
      const members = entries.filter((e) => normalizeDepartmentKey(e.department) === dept);
      const students = members.length;
      const verifiedActivities = members.reduce((s, e) => s + (e.verifiedActivities || 0), 0);
      const verifiedReports = members.reduce((s, e) => s + (e.verifiedReports || 0), 0);
      const resolvedReports = members.reduce((s, e) => s + (e.resolvedReports || 0), 0);
      const totalPoints = members.reduce((s, e) => s + (e.verifiedPoints || 0), 0);
      const ratingSum = members.reduce((s, e) => s + (e.ratingSum || 0), 0);
      const ratingCount = members.reduce((s, e) => s + (e.ratingCount || 0), 0);
      const avgRating = ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : null;
      const sustainabilityScore =
        students > 0 ? Math.round((totalPoints / students) * 10) / 10 : 0;
      return {
        dept,
        students,
        verifiedActivities,
        verifiedReports,
        resolvedReports,
        totalPoints,
        ratingCount,
        avgRating,
        sustainabilityScore,
      };
    });
    return rows
      .sort((a, b) => b.totalPoints - a.totalPoints || b.sustainabilityScore - a.sustainabilityScore || a.dept.localeCompare(b.dept))
      .map((r, i) => ({ ...r, rank: i + 1 }));
  }, [entries]);

  const yearRankings = useMemo(() => {
    const rows = ACADEMIC_YEARS.map((yr) => {
      const members = entries.filter((e) => e.year === yr);
      const students = members.length;
      const verifiedActivities = members.reduce((s, e) => s + (e.verifiedActivities || 0), 0);
      const verifiedReports = members.reduce((s, e) => s + (e.verifiedReports || 0), 0);
      const resolvedReports = members.reduce((s, e) => s + (e.resolvedReports || 0), 0);
      const totalPoints = members.reduce((s, e) => s + (e.verifiedPoints || 0), 0);
      const ratingSum = members.reduce((s, e) => s + (e.ratingSum || 0), 0);
      const ratingCount = members.reduce((s, e) => s + (e.ratingCount || 0), 0);
      const avgRating = ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : null;
      const avgScore = students > 0 ? Math.round((totalPoints / students) * 10) / 10 : 0;
      return { year: yr, students, verifiedActivities, verifiedReports, resolvedReports, totalPoints, avgScore, ratingCount, avgRating };
    });
    return rows
      .sort((a, b) => b.totalPoints - a.totalPoints || a.year.localeCompare(b.year))
      .map((r, i) => ({ ...r, rank: i + 1 }));
  }, [entries]);

  const sectionRankings = useMemo(() => {
    const scoped = entries.filter(
      (e) => normalizeDepartmentKey(e.department) === secDept && e.year === secYear,
    );
    const rows = SECTIONS.map((sec) => {
      const members = scoped.filter((e) => e.section === sec || e.section === `Section ${sec}`);
      const students = members.length;
      const verifiedActivities = members.reduce((s, e) => s + (e.verifiedActivities || 0), 0);
      const verifiedReports = members.reduce((s, e) => s + (e.verifiedReports || 0), 0);
      const totalPoints = members.reduce((s, e) => s + (e.verifiedPoints || 0), 0);
      const ratingSum = members.reduce((s, e) => s + (e.ratingSum || 0), 0);
      const ratingCount = members.reduce((s, e) => s + (e.ratingCount || 0), 0);
      const avgRating = ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : null;
      const avgScore = students > 0 ? Math.round((totalPoints / students) * 10) / 10 : 0;
      return { section: `Section ${sec}`, short: sec, students, verifiedActivities, verifiedReports, totalPoints, avgScore, ratingCount, avgRating };
    });
    return rows
      .sort((a, b) => b.totalPoints - a.totalPoints || a.short.localeCompare(b.short))
      .map((r, i) => ({ ...r, rank: i + 1 }));
  }, [entries, secDept, secYear]);

  const studentRankings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries
      .filter((e) => {
        const mDept = studentDeptFilter === 'All' || normalizeDepartmentKey(e.department) === studentDeptFilter;
        const mYear = studentYearFilter === 'All' || e.year === studentYearFilter;
        const mSec =
          studentSectionFilter === 'All' ||
          e.section === studentSectionFilter ||
          e.section === `Section ${studentSectionFilter}`;
        const mQ =
          !q ||
          e.name.toLowerCase().includes(q) ||
          (e.rollNumber || '').toLowerCase().includes(q);
        return mDept && mYear && mSec && mQ;
      })
      .sort((a, b) => (b.verifiedPoints || 0) - (a.verifiedPoints || 0) || (b.verifiedActivities || 0) - (a.verifiedActivities || 0));
  }, [entries, studentDeptFilter, studentYearFilter, studentSectionFilter, search]);

  const topThreeDepts = deptRankings.slice(0, 3);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-[#17231C]">Sustainability Leaderboard</h2>
        <p className="text-sm text-[#526059]">
          Rankings are calculated exclusively from administrator-verified Green Points and live
          Firestore student records. Sustainability Score reflects average verified points per
          registered student.
        </p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Ranked Students', value: totals.totalStudents, icon: Users },
          { label: 'Total Verified Green Points', value: totals.totalPoints, icon: Award },
          { label: 'Verified Green Activities', value: totals.totalActivities, icon: Trophy },
          { label: 'Resolved Student Reports', value: totals.totalResolved, icon: Medal },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-[#526059]">
                <span className="truncate">{card.label}</span>
                <Icon className="w-4 h-4 text-[#14532D] shrink-0" />
              </div>
              <div className="text-3xl font-bold text-[#17231C] tabular-nums">
                {loading ? '—' : <AnimatedCounter value={card.value} />}
              </div>
            </div>
          );
        })}
      </div>

      {/* Ranking Category Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#EEF4EF] rounded-xl overflow-x-auto">
        {(
          [
            { id: 'department', label: 'Department Ranking' },
            { id: 'year', label: 'Academic Year Ranking' },
            { id: 'section', label: 'Section-wise Ranking (A–H)' },
            { id: 'student', label: 'Individual Student Ranking' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === t.id ? 'bg-white text-[#14532D] shadow-xs' : 'text-[#526059] hover:text-[#17231C]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white border border-[#E3EAE4] rounded-2xl p-6 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 bg-[#F3F6F3] rounded-lg animate-pulse" />
          ))}
        </div>
      ) : tab === 'department' ? (
        <div className="space-y-6">
          {/* Podium cards */}
          <div className="grid md:grid-cols-3 gap-4">
            {topThreeDepts.map((d, idx) => (
              <motion.div
                key={d.dept}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.05 }}
                className={`rounded-2xl p-5 border space-y-3 ${
                  idx === 0
                    ? 'bg-[#14532D] text-white border-[#14532D]'
                    : 'bg-white text-[#17231C] border-[#E3EAE4]'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className={idx === 0 ? 'text-[#A3E635]' : 'text-[#14532D]'}>
                    Rank #{d.rank}
                  </span>
                  <span className={idx === 0 ? 'text-white/75' : 'text-[#526059]'}>
                    {d.students} students
                  </span>
                </div>
                <div className="text-xl font-bold">{d.dept}</div>
                <div className="flex items-center justify-between text-xs">
                  <span className={idx === 0 ? 'text-white/75' : 'text-[#526059]'}>
                    Report Rating
                  </span>
                  {d.avgRating !== null ? (
                    <span
                      className={`inline-flex items-center gap-1 font-mono font-semibold tabular-nums ${
                        idx === 0 ? 'text-[#FDE047]' : 'text-[#B45309]'
                      }`}
                    >
                      <Star className="w-3.5 h-3.5 fill-current" />
                      {d.avgRating.toFixed(1)}
                      <span className="opacity-75 font-normal">({d.ratingCount})</span>
                    </span>
                  ) : (
                    <span className={idx === 0 ? 'text-white/60' : 'text-[#718078]'}>No ratings</span>
                  )}
                </div>
                <div className="flex items-baseline justify-between pt-2 border-t border-current/15">
                  <span className="text-xs opacity-80">Total Green Points</span>
                  <span className="text-2xl font-bold font-mono tabular-nums">{d.totalPoints}</span>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Chart */}
          <div className="bg-white border border-[#E3EAE4] rounded-2xl p-6">
            <h3 className="text-base font-semibold text-[#17231C] mb-1">
              Total Green Points by Department
            </h3>
            <p className="text-xs text-[#526059] mb-4">Verified points across all 8 engineering departments</p>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptRankings} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE4" vertical={false} />
                  <XAxis dataKey="dept" tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E3EAE4', fontSize: 12 }} />
                  <Bar dataKey="totalPoints" name="Green Points" fill="#14532D" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Full Table */}
          <div className="bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#E3EAE4] bg-[#F8FAF7] text-xs font-semibold text-[#526059]">
                    <th className="px-5 py-3.5">Rank</th>
                    <th className="px-5 py-3.5">Department</th>
                    <th className="px-5 py-3.5 text-right">Students</th>
                    <th className="px-5 py-3.5 text-right">Activities</th>
                    <th className="px-5 py-3.5 text-right">Verified Reports</th>
                    <th className="px-5 py-3.5 text-right">Resolved</th>
                    <th className="px-5 py-3.5 text-right">Avg Rating</th>
                    <th className="px-5 py-3.5 text-right">Green Points</th>
                    <th className="px-5 py-3.5 text-right">Avg Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3EAE4]">
                  {deptRankings.map((d) => (
                    <tr key={d.dept} className="hover:bg-[#F8FAF7]">
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#14532D]">#{d.rank}</td>
                      <td className="px-5 py-3.5 font-semibold text-[#17231C]">{d.dept}</td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-[#526059]">{d.students}</td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-[#526059]">{d.verifiedActivities}</td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-[#526059]">{d.verifiedReports}</td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-[#526059]">{d.resolvedReports}</td>
                      <td className="px-5 py-3.5 text-right tabular-nums">
                        {d.avgRating !== null ? (
                          <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#B45309]">
                            <Star className="w-3.5 h-3.5 fill-current" />
                            {d.avgRating.toFixed(1)}
                            <span className="text-[#718078] font-normal">({d.ratingCount})</span>
                          </span>
                        ) : (
                          <span className="text-xs text-[#718078]">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-semibold text-[#14532D] tabular-nums">
                        {d.totalPoints}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs text-[#526059] tabular-nums">
                        {d.sustainabilityScore}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : tab === 'year' ? (
        <div className="space-y-6">
          <div className="bg-white border border-[#E3EAE4] rounded-2xl p-6">
            <h3 className="text-base font-semibold text-[#17231C] mb-1">Academic Year Comparison</h3>
            <p className="text-xs text-[#526059] mb-4">Verified Green Points across 1st to 4th Year cohorts</p>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={yearRankings} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE4" vertical={false} />
                  <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E3EAE4', fontSize: 12 }} />
                  <Bar dataKey="totalPoints" name="Green Points" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={64} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {yearRankings.map((yr) => (
              <div key={yr.year} className="bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-[#14532D]">#{yr.rank}</span>
                  <span className="text-[#526059]">{yr.students} students</span>
                </div>
                <div className="text-lg font-bold text-[#17231C]">{yr.year}</div>
                <div className="text-xs text-[#526059] flex justify-between">
                  <span>Activities</span>
                  <span className="tabular-nums font-medium text-[#17231C]">{yr.verifiedActivities}</span>
                </div>
                <div className="text-xs text-[#526059] flex justify-between">
                  <span>Verified Reports</span>
                  <span className="tabular-nums font-medium text-[#17231C]">{yr.verifiedReports}</span>
                </div>
                {yr.avgRating !== null && (
                  <div className="text-xs text-[#526059] flex justify-between items-center">
                    <span>Avg Rating</span>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#B45309] tabular-nums">
                      <Star className="w-3 h-3 fill-current" />
                      {yr.avgRating.toFixed(1)} ({yr.ratingCount})
                    </span>
                  </div>
                )}
                <div className="pt-2 border-t border-[#E3EAE4] flex justify-between items-baseline">
                  <span className="text-xs text-[#526059]">Green Points</span>
                  <span className="text-xl font-bold font-mono text-[#14532D] tabular-nums">{yr.totalPoints}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : tab === 'section' ? (
        <div className="space-y-6">
          <div className="bg-white border border-[#E3EAE4] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-[#17231C]">
                {secDept} — {secYear} (Sections A–H)
              </div>
              <p className="text-xs text-[#526059]">
                Comparing only sections belonging to the selected department and academic year.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={secDept}
                onChange={(e) => setSecDept(e.target.value)}
                aria-label="Department for section comparison"
                className="h-10 px-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg focus:border-[#14532D] focus:outline-none"
              >
                {LEADERBOARD_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <select
                value={secYear}
                onChange={(e) => setSecYear(e.target.value)}
                aria-label="Academic year for section comparison"
                className="h-10 px-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg focus:border-[#14532D] focus:outline-none"
              >
                {ACADEMIC_YEARS.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-white border border-[#E3EAE4] rounded-2xl p-6">
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sectionRankings} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE4" vertical={false} />
                  <XAxis dataKey="section" tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#526059' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E3EAE4', fontSize: 12 }} />
                  <Bar dataKey="totalPoints" name="Green Points" fill="#14532D" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {sectionRankings.map((sec) => (
              <div key={sec.section} className="bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-[#14532D]">#{sec.rank}</span>
                  <span className="text-[#526059]">{sec.students} students</span>
                </div>
                <div className="text-base font-bold text-[#17231C]">
                  {secDept} · {secYear} · {sec.section}
                </div>
                <div className="text-xs text-[#526059] flex justify-between pt-2 border-t border-[#E3EAE4]">
                  <span>Verified Activities</span>
                  <span className="tabular-nums font-medium text-[#17231C]">{sec.verifiedActivities}</span>
                </div>
                <div className="text-xs text-[#526059] flex justify-between">
                  <span>Total Points</span>
                  <span className="font-mono font-semibold text-[#14532D] tabular-nums">{sec.totalPoints}</span>
                </div>
                <div className="text-xs text-[#526059] flex justify-between">
                  <span>Avg / Student</span>
                  <span className="font-mono tabular-nums">{sec.avgScore}</span>
                </div>
                {sec.avgRating !== null && (
                  <div className="text-xs text-[#526059] flex justify-between items-center">
                    <span>Avg Rating</span>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#B45309] tabular-nums">
                      <Star className="w-3 h-3 fill-current" />
                      {sec.avgRating.toFixed(1)} ({sec.ratingCount})
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white border border-[#E3EAE4] rounded-2xl p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#718078] absolute left-3 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student or roll number..."
                className="w-full h-10 pl-9 pr-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg focus:border-[#14532D] focus:bg-white focus:outline-none"
              />
            </div>
            <select
              value={studentDeptFilter}
              onChange={(e) => setStudentDeptFilter(e.target.value)}
              className="h-10 px-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg focus:border-[#14532D] focus:outline-none"
            >
              <option value="All">All Departments</option>
              {LEADERBOARD_DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <select
              value={studentYearFilter}
              onChange={(e) => setStudentYearFilter(e.target.value)}
              className="h-10 px-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg focus:border-[#14532D] focus:outline-none"
            >
              <option value="All">All Years</option>
              {ACADEMIC_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <select
              value={studentSectionFilter}
              onChange={(e) => setStudentSectionFilter(e.target.value)}
              className="h-10 px-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg focus:border-[#14532D] focus:outline-none"
            >
              <option value="All">All Sections (A–H)</option>
              {SECTIONS.map((s) => <option key={s} value={s}>Section {s}</option>)}
            </select>
          </div>

          <div className="bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
            {studentRankings.length === 0 ? (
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
                      <th className="px-5 py-3.5">Department</th>
                      <th className="px-5 py-3.5">Year</th>
                      <th className="px-5 py-3.5">Section</th>
                      <th className="px-5 py-3.5 text-right">Activities</th>
                      <th className="px-5 py-3.5 text-right">Rating</th>
                      <th className="px-5 py-3.5 text-right">Verified Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3EAE4]">
                    {studentRankings.map((st, idx) => {
                      const avg =
                        (st.ratingCount || 0) > 0
                          ? (st.ratingSum || 0) / (st.ratingCount || 1)
                          : null;
                      return (
                        <tr key={st.uid} className="hover:bg-[#F8FAF7]">
                          <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#14532D]">
                            #{idx + 1}
                          </td>
                          <td className="px-5 py-3.5 font-semibold text-[#17231C]">{st.name}</td>
                          <td className="px-5 py-3.5 font-mono text-xs text-[#526059]">
                            {st.rollNumber || '—'}
                          </td>
                          <td className="px-5 py-3.5 text-[#526059]">{st.department}</td>
                          <td className="px-5 py-3.5 text-[#526059] whitespace-nowrap">{st.year || '—'}</td>
                          <td className="px-5 py-3.5 text-[#526059] whitespace-nowrap">
                            {st.section ? `Section ${st.section.replace('Section ', '')}` : '—'}
                          </td>
                          <td className="px-5 py-3.5 text-right tabular-nums text-[#526059]">
                            {st.verifiedActivities + st.verifiedReports}
                          </td>
                          <td className="px-5 py-3.5 text-right tabular-nums">
                            {avg !== null ? (
                              <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#B45309]">
                                <Star className="w-3.5 h-3.5 fill-current" />
                                {avg.toFixed(1)}
                                <span className="text-[#718078] font-normal">({st.ratingCount})</span>
                              </span>
                            ) : (
                              <span className="text-xs text-[#718078]">—</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono font-bold text-[#14532D] tabular-nums">
                            {st.verifiedPoints}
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
    </div>
  );
};
