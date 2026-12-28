import React, { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  FilePlus2,
  LayoutGrid,
  List,
  Loader2,
  Search,
  Star,
  Wrench,
} from 'lucide-react';
import { ISSUE_CATEGORIES, ISSUE_STATUSES } from '../../constants';
import type { CampusReport } from '../../types';
import { ReportTimelineModal } from '../../components/ReportTimelineModal';
import {
  CategoryIcon,
  formatDateShort,
  PriorityLabel,
  StatusLabel,
} from '../../components/ui/Primitives';
import type { StudentOutletContext } from './StudentLayout';

export const MyReportsPage: React.FC<{ trackingMode?: boolean }> = ({ trackingMode = false }) => {
  const { reports, loadingReports, reportsError } = useOutletContext<StudentOutletContext>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>(trackingMode ? 'cards' : 'table');
  const [selected, setSelected] = useState<CampusReport | null>(null);

  useEffect(() => {
    const targetId = searchParams.get('report');
    if (!targetId || reports.length === 0) return;
    const match = reports.find((r) => r.reportId === targetId);
    if (match) {
      setSelected(match);
      setSearch(match.reportId);
      const next = new URLSearchParams(searchParams);
      next.delete('report');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, reports, setSearchParams]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      const matchQuery =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.reportId.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        r.building.toLowerCase().includes(q);
      const matchCat = categoryFilter === 'All' || r.category === categoryFilter;
      const matchStatus = statusFilter === 'All' || r.status === statusFilter;
      return matchQuery && matchCat && matchStatus;
    });
  }, [reports, search, categoryFilter, statusFilter]);

  const progressIndex = (status: CampusReport['status']) =>
    status === 'Resolved' ? 2 : status === 'In Progress' ? 1 : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#17231C]">
            {trackingMode ? 'Track Issue Progress' : 'My Submitted Reports'}
          </h2>
          <p className="text-sm text-[#526059]">
            {trackingMode
              ? 'Live status timeline synced automatically as administrators review and resolve your reports.'
              : 'Search, filter, and inspect every environmental report tied to your student account.'}
          </p>
        </div>
        {!trackingMode && (
          <div className="inline-flex items-center gap-1 p-1 bg-[#EEF4EF] rounded-lg self-start">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                viewMode === 'table' ? 'bg-white text-[#14532D] shadow-xs' : 'text-[#526059]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                viewMode === 'cards' ? 'bg-white text-[#14532D] shadow-xs' : 'text-[#526059]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Cards
            </button>
          </div>
        )}
      </div>

      {/* Filters toolbar */}
      <div className="bg-white border border-[#E3EAE4] rounded-2xl p-4 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#718078] absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by report ID, title, or location..."
            className="w-full h-10 pl-9 pr-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg text-[#17231C] placeholder:text-[#718078] focus:border-[#14532D] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
          className="h-10 px-3 text-sm bg-[#F8FAF7] border border-[#E3EAE4] rounded-lg text-[#17231C] focus:border-[#14532D] focus:outline-none"
        >
          <option value="All">All Categories</option>
          {ISSUE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <div className="inline-flex items-center gap-1 p-1 bg-[#EEF4EF] rounded-lg overflow-x-auto">
          {['All', ...ISSUE_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st ? 'bg-white text-[#14532D] shadow-xs' : 'text-[#526059]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {reportsError && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-sm rounded-xl p-4">
          {reportsError}
        </div>
      )}

      {loadingReports ? (
        <div className="bg-white border border-[#E3EAE4] rounded-2xl p-6 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 rounded-lg bg-[#F3F6F3] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E3EAE4] rounded-2xl p-12 text-center space-y-3">
          <p className="text-sm text-[#526059]">
            {reports.length === 0
              ? 'You have not reported any environmental issues yet.'
              : 'No reports match your current search or filter criteria.'}
          </p>
          {reports.length === 0 && (
            <Link
              to="/student/report"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534]"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              Report an Issue
            </Link>
          )}
        </div>
      ) : viewMode === 'table' && !trackingMode ? (
        <div className="bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#E3EAE4] text-xs font-semibold text-[#526059] bg-[#F8FAF7]">
                  <th className="px-5 py-3.5 whitespace-nowrap">Report ID</th>
                  <th className="px-5 py-3.5">Title & Category</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Location</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Submitted</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Priority</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE4]">
                {filtered.map((r) => (
                  <tr
                    key={r.reportId}
                    onClick={() => setSelected(r)}
                    className="hover:bg-[#F8FAF7] transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3.5 font-mono text-xs text-[#14532D] whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {r.reportId}
                        {(r.hasStudentPhoto || r.hasWorkerPhoto) && (
                          <Camera className="w-3.5 h-3.5 text-[#526059]" aria-label="Has photo attachment" />
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 min-w-[220px]">
                      <div className="font-semibold text-[#17231C] flex items-center gap-2">
                        <span>{r.title}</span>
                        {typeof r.reportRating === 'number' && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-mono font-semibold text-[#B45309] shrink-0">
                            <Star className="w-3 h-3 fill-current" />
                            {r.reportRating}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#526059] flex flex-wrap items-center gap-2 mt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <CategoryIcon category={r.category} className="w-3 h-3" />
                          {r.category}
                        </span>
                        {r.assignedWorkerName && (
                          <span className="inline-flex items-center gap-1 text-[#14532D]">
                            <Wrench className="w-3 h-3" />
                            {r.assignedWorkerName} ({r.workerStatus || 'Assigned'})
                          </span>
                        )}
                        {r.fakeReportConfirmed ? (
                          <span className="inline-flex items-center gap-1 text-[#991B1B] font-medium">
                            <AlertTriangle className="w-3 h-3" />
                            Confirmed Fake
                          </span>
                        ) : r.fakeReportFlagged ? (
                          <span className="inline-flex items-center gap-1 text-[#B45309] font-medium">
                            <AlertTriangle className="w-3 h-3" />
                            Flagged for Review
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-[#526059] whitespace-nowrap">
                      {r.location} · {r.building}
                    </td>
                    <td className="px-5 py-3.5 text-[#526059] tabular-nums whitespace-nowrap">
                      {formatDateShort(r.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <PriorityLabel priority={r.priority} />
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <StatusLabel status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((r) => {
            const idx = progressIndex(r.status);
            return (
              <button
                key={r.reportId}
                type="button"
                onClick={() => setSelected(r)}
                className="text-left bg-white border border-[#E3EAE4] rounded-2xl p-5 hover:border-[#CBD7CE] transition-colors space-y-4 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#526059]">
                      <span className="font-mono text-[#14532D] inline-flex items-center gap-1">
                        {r.reportId}
                        {(r.hasStudentPhoto || r.hasWorkerPhoto) && (
                          <Camera className="w-3 h-3 text-[#526059]" />
                        )}
                      </span>
                      <span aria-hidden="true">·</span>
                      <PriorityLabel priority={r.priority} />
                      {typeof r.reportRating === 'number' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 font-mono font-semibold text-[#B45309]">
                            <Star className="w-3 h-3 fill-current" />
                            {r.reportRating}/5
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-[#17231C] leading-snug">{r.title}</h3>
                  </div>
                  <StatusLabel status={r.status} />
                </div>

                <div className="text-xs text-[#526059] flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1">
                    <CategoryIcon category={r.category} className="w-3.5 h-3.5 text-[#14532D]" />
                    {r.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {r.location}, {r.building}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatDateShort(r.createdAt)}</span>
                </div>

                {/* Inline Progress Timeline */}
                <div className="space-y-1.5 pt-2 border-t border-[#E3EAE4]">
                  <div className="grid grid-cols-3 gap-1.5">
                    {['Pending', 'In Progress', 'Resolved'].map((step, sIdx) => (
                      <div key={step} className="space-y-1">
                        <div
                          className={`h-1.5 rounded-full ${
                            sIdx <= idx ? 'bg-[#14532D]' : 'bg-[#E3EAE4]'
                          }`}
                        />
                        <div className="flex items-center gap-1 text-[11px] text-[#526059]">
                          {sIdx === 0 && <Clock className="w-3 h-3" />}
                          {sIdx === 1 && <Loader2 className="w-3 h-3" />}
                          {sIdx === 2 && <CheckCircle2 className="w-3 h-3" />}
                          <span className={sIdx === idx ? 'font-semibold text-[#17231C]' : ''}>
                            {step}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                  {r.assignedWorkerName && (
                    <p className="text-xs text-[#14532D] pt-1 flex items-center gap-1.5">
                      <Wrench className="w-3 h-3 shrink-0" />
                      <span>
                        Assigned to <span className="font-medium">{r.assignedWorkerName}</span>
                        {r.workerStatus ? ` · ${r.workerStatus}` : ''}
                      </span>
                    </p>
                  )}
                  {(r.fakeReportConfirmed || r.fakeReportFlagged) && (
                    <p className={`text-xs pt-0.5 flex items-center gap-1.5 font-medium ${r.fakeReportConfirmed ? 'text-[#991B1B]' : 'text-[#B45309]'}`}>
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>
                        {r.fakeReportConfirmed
                          ? 'Confirmed fake report by administrator'
                          : 'Flagged by field worker for admin review'}
                      </span>
                    </p>
                  )}
                  {r.adminRemarks && (
                    <p className="text-xs text-[#526059] pt-1 line-clamp-1">
                      Latest remark: <span className="text-[#17231C]">{r.adminRemarks}</span>
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <ReportTimelineModal report={selected} onClose={() => setSelected(null)} />
    </div>
  );
};
