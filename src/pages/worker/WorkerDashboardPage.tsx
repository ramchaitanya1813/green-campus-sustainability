import React, { useEffect, useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  Loader2,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { parseFriendlyError } from '../../firebase';
import {
  saveWorkerReportPhoto,
  workerUpdateTaskStatus,
} from '../../services/firestoreService';
import { compressImageFile } from '../../utils/imageCompress';
import type { CampusReport, WorkerTaskStatus } from '../../types';
import { ReportTimelineModal } from '../../components/ReportTimelineModal';
import {
  CategoryIcon,
  formatDateShort,
  PriorityLabel,
  StatusLabel,
  ToastBanner,
} from '../../components/ui/Primitives';
import type { WorkerOutletContext } from './WorkerLayout';

export const WorkerDashboardPage: React.FC<{ completedOnly?: boolean }> = ({
  completedOnly = false,
}) => {
  const { user, workerRecord, profile } = useAuth();
  const { tasks, loadingTasks, tasksError } = useOutletContext<WorkerOutletContext>();
  const [searchParams, setSearchParams] = useSearchParams();

  const [statusFilter, setStatusFilter] = useState<'All' | WorkerTaskStatus>('All');
  const [selected, setSelected] = useState<CampusReport | null>(null);
  const [notes, setNotes] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoSizeKB, setPhotoSizeKB] = useState(0);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [photoRefreshKey, setPhotoRefreshKey] = useState(0);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const counts = useMemo(() => {
    const assigned = tasks.filter((t) => (t.workerStatus || 'Assigned') === 'Assigned').length;
    const inProgress = tasks.filter((t) => t.workerStatus === 'In Progress').length;
    const completed = tasks.filter((t) => t.workerStatus === 'Work Completed').length;
    const flagged = tasks.filter((t) => t.workerStatus === 'Flagged as Fake').length;
    return { assigned, inProgress, completed, flagged };
  }, [tasks]);

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      const ws = t.workerStatus || 'Assigned';
      if (completedOnly) return ws === 'Work Completed';
      if (statusFilter === 'All') return true;
      return ws === statusFilter;
    });
  }, [tasks, completedOnly, statusFilter]);

  const openTask = (t: CampusReport) => {
    setSelected(t);
    setNotes(t.workerNotes || '');
    setPhotoDataUrl(null);
    setPhotoSizeKB(0);
  };

  useEffect(() => {
    const targetId = searchParams.get('report');
    if (!targetId || tasks.length === 0) return;
    const match = tasks.find((t) => t.reportId === targetId);
    if (match) {
      openTask(match);
      const next = new URLSearchParams(searchParams);
      next.delete('report');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, tasks]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    try {
      const compressed = await compressImageFile(file);
      setPhotoDataUrl(compressed.dataUrl);
      setPhotoSizeKB(compressed.sizeKB);
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to compress image.',
      });
    } finally {
      setPhotoBusy(false);
      e.target.value = '';
    }
  };

  const handleUpdateTask = async (
    nextStatus: Exclude<WorkerTaskStatus, 'Unassigned' | 'Assigned'>,
  ) => {
    if (!selected || !user) return;
    if (nextStatus === 'Flagged as Fake' && notes.trim().length < 5) {
      setToast({
        type: 'error',
        message: 'Please explain why this report is fake/invalid in the field notes before flagging.',
      });
      return;
    }

    setUpdating(true);
    try {
      if (photoDataUrl) {
        await saveWorkerReportPhoto({
          reportId: selected.reportId,
          studentUid: selected.userId,
          workerUid: user.uid,
          dataUrl: photoDataUrl,
        });
        setPhotoRefreshKey((k) => k + 1);
      }
      await workerUpdateTaskStatus({
        report: selected,
        workerName: workerRecord?.name || profile?.name || user.displayName || 'Field Worker',
        workerField: workerRecord?.field || profile?.workerField || 'Maintenance',
        workerStatus: nextStatus,
        workerNotes: notes,
      });
      setToast({
        type: 'success',
        message:
          nextStatus === 'Flagged as Fake'
            ? `Report ${selected.reportId} flagged as fake and escalated to Admin.`
            : `Updated ${selected.reportId} to "${nextStatus}". Admin has been notified.`,
      });
      setSelected(null);
      setPhotoDataUrl(null);
      setPhotoSizeKB(0);
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#17231C]">
          {completedOnly ? 'Completed Work History' : 'Assigned Maintenance Tasks'}
        </h2>
        <p className="text-sm text-[#526059]">
          {completedOnly
            ? 'Tasks you have completed and handed back to campus administrators.'
            : 'Inspect assigned campus issues, upload field/completion photos, update status to Admin, or flag fake reports.'}
        </p>
      </div>

      {/* KPI Strip */}
      {!completedOnly && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Assigned', value: counts.assigned, icon: ClipboardList, color: 'text-[#14532D]' },
            { label: 'In Progress', value: counts.inProgress, icon: Clock, color: 'text-[#0D9488]' },
            { label: 'Work Completed', value: counts.completed, icon: CheckCircle2, color: 'text-[#10B981]' },
            { label: 'Flagged Fake', value: counts.flagged, icon: AlertTriangle, color: 'text-[#B91C1C]' },
          ].map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-[#526059]">
                  <span>{c.label}</span>
                  <Icon className={`w-4 h-4 ${c.color}`} />
                </div>
                <div className="text-3xl font-bold text-[#17231C] tabular-nums">{c.value}</div>
              </div>
            );
          })}
        </div>
      )}

      {/* Filter tabs */}
      {!completedOnly && (
        <div className="inline-flex items-center gap-1 p-1 bg-[#EEF4EF] rounded-xl overflow-x-auto max-w-full">
          {(['All', 'Assigned', 'In Progress', 'Work Completed', 'Flagged as Fake'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-[#14532D] shadow-xs'
                    : 'text-[#526059] hover:text-[#17231C]'
                }`}
              >
                {st}
              </button>
            ),
          )}
        </div>
      )}

      {tasksError && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-sm rounded-xl p-4">
          {tasksError}
        </div>
      )}

      <div className="bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
        {loadingTasks ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 bg-[#F3F6F3] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Wrench className="w-7 h-7 text-[#94A39B] mx-auto" />
            <p className="text-sm text-[#526059]">
              {tasks.length === 0
                ? 'No tasks have been assigned to you yet. When an administrator assigns a report matching your specialty, it will appear here automatically.'
                : 'No tasks match this status filter.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#E3EAE4] bg-[#F8FAF7] text-xs font-semibold text-[#526059]">
                  <th className="px-5 py-3.5 whitespace-nowrap">Report ID</th>
                  <th className="px-5 py-3.5">Issue & Category</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Location</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Priority</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Worker Status</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Admin Status</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Reported</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE4]">
                {filtered.map((t) => {
                  const ws = t.workerStatus || 'Assigned';
                  return (
                    <tr
                      key={t.reportId}
                      onClick={() => openTask(t)}
                      className="hover:bg-[#F8FAF7] transition-colors cursor-pointer"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs text-[#14532D] whitespace-nowrap">
                        {t.reportId}
                        {t.hasStudentPhoto && (
                          <Camera className="w-3.5 h-3.5 inline ml-1.5 text-[#526059]" />
                        )}
                      </td>
                      <td className="px-5 py-3.5 min-w-[210px]">
                        <div className="font-semibold text-[#17231C]">{t.title}</div>
                        <div className="text-xs text-[#526059] inline-flex items-center gap-1 mt-0.5">
                          <CategoryIcon category={t.category} className="w-3 h-3" />
                          {t.category}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-[#526059] whitespace-nowrap">
                        {t.location} · {t.building}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <PriorityLabel priority={t.priority} />
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            ws === 'Work Completed'
                              ? 'text-[#10B981]'
                              : ws === 'Flagged as Fake'
                                ? 'text-[#B91C1C]'
                                : ws === 'In Progress'
                                  ? 'text-[#0D9488]'
                                  : 'text-[#B45309]'
                          }`}
                        >
                          {ws}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <StatusLabel status={t.status} />
                      </td>
                      <td className="px-5 py-3.5 text-[#526059] tabular-nums whitespace-nowrap">
                        {formatDateShort(t.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Worker Task Update Modal */}
      <ReportTimelineModal
        report={selected}
        photoRefreshKey={photoRefreshKey}
        onClose={() => setSelected(null)}
        footerSlot={
          selected ? (
            <div className="space-y-4">
              <div className="text-xs font-semibold text-[#14532D]">
                Field Worker Update (Sent to Administrator)
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#526059]">
                  Field Notes / Inspection Finding
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Describe the repair completed, parts replaced, or why the report appears fake/invalid..."
                  className="w-full p-3 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-[#526059]">
                    Upload Field / Fix Photo (Optional)
                  </label>
                  {photoDataUrl && (
                    <span className="text-[11px] font-mono text-[#526059] tabular-nums">
                      Compressed: {photoSizeKB} KB
                    </span>
                  )}
                </div>
                {photoDataUrl ? (
                  <div className="relative rounded-xl overflow-hidden border border-[#CBD7CE] bg-[#F8FAF7] max-w-xs">
                    <img
                      src={photoDataUrl}
                      alt="Worker upload preview"
                      className="w-full max-h-44 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoDataUrl(null);
                        setPhotoSizeKB(0);
                      }}
                      className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold bg-white/95 text-[#B91C1C] border border-[#FECACA] rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  </div>
                ) : (
                  <label className="flex items-center justify-center gap-2 px-4 py-4 border border-dashed border-[#CBD7CE] rounded-xl bg-[#F8FAF7]/70 text-xs font-medium text-[#526059] hover:border-[#14532D] hover:text-[#14532D] transition-colors cursor-pointer">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={photoBusy || updating}
                      onChange={(e) => void handlePhotoChange(e)}
                      className="sr-only"
                    />
                    {photoBusy ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Compressing photo...
                      </>
                    ) : (
                      <>
                        <Camera className="w-4 h-4" />
                        Attach problem or completed work photo
                      </>
                    )}
                  </label>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={updating || photoBusy}
                  onClick={() => void handleUpdateTask('Flagged as Fake')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#B91C1C] border border-[#FECACA] bg-[#FEF2F2] rounded-lg hover:bg-[#FEE2E2] cursor-pointer disabled:opacity-50"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Flag as Fake Report
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={updating || photoBusy}
                    onClick={() => void handleUpdateTask('In Progress')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#14532D] bg-[#EEF4EF] border border-[#CBD7CE] rounded-lg hover:border-[#14532D] cursor-pointer disabled:opacity-50"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    Mark In Progress
                  </button>
                  <button
                    type="button"
                    disabled={updating || photoBusy}
                    onClick={() => void handleUpdateTask('Work Completed')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-50"
                  >
                    {updating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    Mark Work Completed
                  </button>
                </div>
              </div>
            </div>
          ) : null
        }
      />

      {toast && <ToastBanner {...toast} onDismiss={() => setToast(null)} />}
    </div>
  );
};
