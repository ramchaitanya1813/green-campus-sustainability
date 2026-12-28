import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  MessageSquareText,
  Star,
  Wrench,
  X,
} from 'lucide-react';
import { fetchReportPhotos } from '../services/firestoreService';
import type { CampusReport, ReportPhotoDoc } from '../types';
import { LbrceCampusMap } from './LbrceCampusMap';
import {
  CategoryIcon,
  formatDateShort,
  formatDateTime,
  PriorityLabel,
  StatusLabel,
} from './ui/Primitives';

interface Props {
  report: CampusReport | null;
  onClose: () => void;
  footerSlot?: React.ReactNode;
  photoRefreshKey?: number;
}

const STEPS = ['Pending', 'In Progress', 'Resolved'] as const;

export const ReportTimelineModal: React.FC<Props> = ({
  report,
  onClose,
  footerSlot,
  photoRefreshKey = 0,
}) => {
  const stepIndex = report ? STEPS.indexOf(report.status) : 0;
  const [photos, setPhotos] = useState<ReportPhotoDoc | null>(null);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [zoomPhoto, setZoomPhoto] = useState<{ src: string; label: string } | null>(null);

  useEffect(() => {
    if (!report) {
      setPhotos(null);
      return;
    }
    if (!report.hasStudentPhoto && !report.hasWorkerPhoto) {
      setPhotos(null);
      return;
    }
    let cancelled = false;
    setLoadingPhotos(true);
    void fetchReportPhotos(report.reportId)
      .then((docData) => {
        if (!cancelled) setPhotos(docData);
      })
      .finally(() => {
        if (!cancelled) setLoadingPhotos(false);
      });
    return () => {
      cancelled = true;
    };
  }, [report?.reportId, report?.hasStudentPhoto, report?.hasWorkerPhoto, photoRefreshKey]);

  return (
    <AnimatePresence>
      {report && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-[#17231C]/45 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-[#E3EAE4] rounded-2xl shadow-xl"
          >
            {/* Header */}
            <div className="sticky top-0 bg-white/95 backdrop-blur-sm border-b border-[#E3EAE4] px-6 py-4 flex items-start justify-between gap-4 z-10">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#526059] mb-1">
                  <span className="font-mono font-medium text-[#14532D]">{report.reportId}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <CategoryIcon category={report.category} className="w-3.5 h-3.5 text-[#14532D]" />
                    {report.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <PriorityLabel priority={report.priority} />
                </div>
                <h2 className="text-lg font-semibold text-[#17231C] leading-snug">{report.title}</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close report details"
                className="w-9 h-9 rounded-lg border border-[#E3EAE4] flex items-center justify-center text-[#526059] hover:text-[#17231C] hover:bg-[#F8FAF7] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Visual 3-stage progress bar */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-[#526059]">Resolution Progress</span>
                  <StatusLabel status={report.status} />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {STEPS.map((step, idx) => {
                    const done = idx <= stepIndex;
                    const active = idx === stepIndex;
                    return (
                      <div key={step} className="space-y-2">
                        <div
                          className={`h-1.5 rounded-full transition-colors ${
                            done ? 'bg-[#14532D]' : 'bg-[#E3EAE4]'
                          }`}
                        />
                        <div className="flex items-center gap-1.5 text-xs">
                          {step === 'Resolved' ? (
                            <CheckCircle2
                              className={`w-3.5 h-3.5 ${done ? 'text-[#10B981]' : 'text-[#94A39B]'}`}
                            />
                          ) : step === 'In Progress' ? (
                            <Loader2
                              className={`w-3.5 h-3.5 ${done ? 'text-[#0D9488]' : 'text-[#94A39B]'}`}
                            />
                          ) : (
                            <Clock
                              className={`w-3.5 h-3.5 ${done ? 'text-[#D97706]' : 'text-[#94A39B]'}`}
                            />
                          )}
                          <span className={active ? 'font-semibold text-[#17231C]' : 'text-[#526059]'}>
                            {step}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Metadata grid */}
              <div className="grid sm:grid-cols-2 gap-4 py-4 border-y border-[#E3EAE4] text-sm">
                <div className="flex items-center gap-2.5 text-[#17231C]">
                  <MapPin className="w-4 h-4 text-[#526059] shrink-0" />
                  <span>
                    <span className="text-[#526059]">Location: </span>
                    <span className="font-medium">{report.location}</span>
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-[#17231C]">
                  <Building2 className="w-4 h-4 text-[#526059] shrink-0" />
                  <span>
                    <span className="text-[#526059]">Building: </span>
                    <span className="font-medium">{report.building}</span>
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-[#17231C]">
                  <Calendar className="w-4 h-4 text-[#526059] shrink-0" />
                  <span>
                    <span className="text-[#526059]">Observed: </span>
                    <span className="font-medium tabular-nums">{formatDateShort(report.observedDate)}</span>
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-[#17231C]">
                  <Clock className="w-4 h-4 text-[#526059] shrink-0" />
                  <span>
                    <span className="text-[#526059]">Submitted: </span>
                    <span className="font-medium tabular-nums">{formatDateShort(report.createdAt)}</span>
                  </span>
                </div>
              </div>

              {/* Description */}
              <div>
                <h3 className="text-xs font-semibold text-[#526059] mb-2">Issue Description</h3>
                <p className="text-sm text-[#17231C] leading-relaxed whitespace-pre-wrap">
                  {report.description}
                </p>
              </div>

              {/* Pinned LBRCE Map Location */}
              {typeof report.latitude === 'number' && typeof report.longitude === 'number' && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#526059]">
                    <MapPin className="w-3.5 h-3.5 text-[#14532D]" />
                    Pinned Map Location (LBRCE, Mylavaram)
                  </div>
                  <LbrceCampusMap
                    mode="preview"
                    point={{ lat: report.latitude, lng: report.longitude }}
                    label={`${report.location} — ${report.building}`}
                  />
                </div>
              )}

              {/* Fake Report Flag / Confirmed Alert */}
              {(report.fakeReportFlagged || report.fakeReportConfirmed) && (
                <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-[#991B1B]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
                  <div className="space-y-0.5">
                    <div className="font-bold">
                      {report.fakeReportConfirmed
                        ? 'Confirmed as Fake Report (Strike Applied)'
                        : 'Flagged as Fake by Field Worker — Awaiting Admin Review'}
                    </div>
                    {report.workerNotes && !report.fakeReportConfirmed && (
                      <p className="text-[#7F1D1D]">{report.workerNotes}</p>
                    )}
                  </div>
                </div>
              )}

              {/* Assigned Field Worker & Rating summary */}
              {(report.assignedWorkerName || typeof report.reportRating === 'number') && (
                <div className="bg-[#F8FAF7] border border-[#E3EAE4] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  {report.assignedWorkerName && (
                    <div className="flex items-start gap-2.5">
                      <Wrench className="w-4 h-4 text-[#14532D] shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <div className="font-semibold text-[#17231C]">
                          Assigned: {report.assignedWorkerName}{' '}
                          <span className="text-[#526059] font-normal">
                            ({report.assignedWorkerField || 'Maintenance'})
                          </span>
                        </div>
                        <div className="text-[#526059]">
                          Field Status:{' '}
                          <strong
                            className={
                              report.workerStatus === 'Work Completed'
                                ? 'text-[#10B981]'
                                : report.workerStatus === 'Flagged as Fake'
                                  ? 'text-[#B91C1C]'
                                  : 'text-[#14532D]'
                            }
                          >
                            {report.workerStatus || 'Assigned'}
                          </strong>
                        </div>
                        {report.workerNotes && (
                          <p className="text-[#526059] pt-0.5">
                            Worker notes: <span className="text-[#17231C]">{report.workerNotes}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {typeof report.reportRating === 'number' && (
                    <div className="inline-flex items-center gap-1 font-semibold text-[#B45309]">
                      <Star className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B]" />
                      <span className="font-mono tabular-nums">{report.reportRating}/5</span>
                      <span className="text-[#526059] font-normal ml-1">Report Rating</span>
                    </div>
                  )}
                </div>
              )}

              {/* Student & Worker Evidence Photos */}
              {(report.hasStudentPhoto || report.hasWorkerPhoto || loadingPhotos) && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#526059]">
                    <Camera className="w-3.5 h-3.5 text-[#14532D]" />
                    Attached Photos
                  </div>
                  {loadingPhotos ? (
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="h-36 rounded-xl bg-[#F3F6F3] animate-pulse" />
                    </div>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-3">
                      {photos?.studentPhoto && (
                        <button
                          type="button"
                          onClick={() =>
                            setZoomPhoto({
                              src: photos.studentPhoto!,
                              label: 'Student Problem Photo',
                            })
                          }
                          className="text-left rounded-xl overflow-hidden border border-[#E3EAE4] bg-[#F8FAF7] hover:border-[#14532D] transition-colors cursor-pointer group"
                        >
                          <img
                            src={photos.studentPhoto}
                            alt="Student reported issue"
                            className="w-full h-40 object-cover group-hover:scale-[1.02] transition-transform"
                          />
                          <div className="px-3 py-2 text-[11px] font-semibold text-[#17231C]">
                            Student Problem Photo
                          </div>
                        </button>
                      )}
                      {photos?.workerPhoto && (
                        <button
                          type="button"
                          onClick={() =>
                            setZoomPhoto({
                              src: photos.workerPhoto!,
                              label: 'Worker Field / Completion Photo',
                            })
                          }
                          className="text-left rounded-xl overflow-hidden border border-[#E3EAE4] bg-[#F8FAF7] hover:border-[#14532D] transition-colors cursor-pointer group"
                        >
                          <img
                            src={photos.workerPhoto}
                            alt="Worker field update"
                            className="w-full h-40 object-cover group-hover:scale-[1.02] transition-transform"
                          />
                          <div className="px-3 py-2 text-[11px] font-semibold text-[#14532D]">
                            Worker Field / Fix Photo
                          </div>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Admin remarks & resolution notes */}
              {(report.adminRemarks || report.resolutionNotes) && (
                <div className="bg-[#F8FAF7] border border-[#E3EAE4] rounded-xl p-4 space-y-3">
                  {report.adminRemarks && (
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#14532D] mb-1">
                        <MessageSquareText className="w-3.5 h-3.5" />
                        Administrator Remarks
                      </div>
                      <p className="text-sm text-[#17231C] leading-relaxed">{report.adminRemarks}</p>
                    </div>
                  )}
                  {report.resolutionNotes && (
                    <div className={report.adminRemarks ? 'pt-3 border-t border-[#E3EAE4]' : ''}>
                      <div className="text-xs font-semibold text-[#14532D] mb-1">Resolution Notes</div>
                      <p className="text-sm text-[#17231C] leading-relaxed">{report.resolutionNotes}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Status History Timeline */}
              <div>
                <h3 className="text-xs font-semibold text-[#526059] mb-3">Status History</h3>
                <ol className="space-y-4">
                  {[...(report.statusHistory || [])].reverse().map((entry, idx) => (
                    <li key={`${entry.updatedAt}-${idx}`} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <div
                          className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                            idx === 0 ? 'bg-[#14532D]' : 'bg-[#CBD7CE]'
                          }`}
                        />
                        {idx < report.statusHistory.length - 1 && (
                          <div className="w-px flex-1 bg-[#E3EAE4] mt-1" />
                        )}
                      </div>
                      <div className="pb-2 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-[#17231C]">{entry.status}</span>
                          <span aria-hidden="true" className="text-[#94A39B]">·</span>
                          <span className="text-[#526059]">{entry.updatedBy}</span>
                          <span aria-hidden="true" className="text-[#94A39B]">·</span>
                          <span className="font-mono text-[11px] text-[#526059] tabular-nums">
                            {formatDateTime(entry.updatedAt)}
                          </span>
                        </div>
                        <p className="text-sm text-[#526059] mt-0.5 leading-snug">{entry.remark}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              {footerSlot && <div className="pt-4 border-t border-[#E3EAE4]">{footerSlot}</div>}
            </div>
          </motion.div>

          {/* Photo Lightbox */}
          {zoomPhoto && (
            <div
              onClick={(e) => {
                e.stopPropagation();
                setZoomPhoto(null);
              }}
              className="fixed inset-0 z-60 bg-[#0B120E]/85 flex flex-col items-center justify-center p-4"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setZoomPhoto(null);
                }}
                aria-label="Close photo preview"
                className="mb-3 self-end px-3 py-1.5 text-xs font-semibold text-white bg-white/15 rounded-lg hover:bg-white/25 cursor-pointer"
              >
                Close
              </button>
              <img
                src={zoomPhoto.src}
                alt={zoomPhoto.label}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[80vh] max-w-full rounded-xl object-contain border border-white/20"
              />
              <p className="mt-2 text-xs text-white/85 font-medium">{zoomPhoto.label}</p>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
