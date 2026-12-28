import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Ban,
  Camera,
  CheckCircle2,
  Loader2,
  MapPin,
  Send,
  Trash2,
} from 'lucide-react';
import {
  CAMPUS_LOCATION_SHORT_LABELS,
  CAMPUS_LOCATIONS,
  CAMPUS_NAME,
  DUPLICATE_ISSUE_ERROR_MESSAGE,
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  LBRCE_QUICK_PLACES,
} from '../../constants';
import { useAuth } from '../../context/AuthContext';
import { parseFriendlyError } from '../../firebase';
import { createReport, saveStudentReportPhoto } from '../../services/firestoreService';
import { compressImageFile } from '../../utils/imageCompress';
import type { IssueCategoryName, IssuePriority } from '../../types';
import { LbrceCampusMap, type LatLngPoint } from '../../components/LbrceCampusMap';
import { CategoryIcon } from '../../components/ui/Primitives';

const todayStr = () => new Date().toISOString().slice(0, 10);

export const ReportIssuePage: React.FC = () => {
  const { user, profile, isBlocked } = useAuth();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<IssueCategoryName>('Water Leakage');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState(CAMPUS_LOCATIONS[0]);
  const [building, setBuilding] = useState('');
  const [pinnedPoint, setPinnedPoint] = useState<LatLngPoint | null>(null);
  const [mapSearchTrigger, setMapSearchTrigger] = useState(0);
  const [priority, setPriority] = useState<IssuePriority>('Medium');
  const [observedDate, setObservedDate] = useState(todayStr());

  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoSizeKB, setPhotoSizeKB] = useState<number>(0);
  const [photoBusy, setPhotoBusy] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setPhotoBusy(true);
    try {
      const compressed = await compressImageFile(file);
      setPhotoDataUrl(compressed.dataUrl);
      setPhotoSizeKB(compressed.sizeKB);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setPhotoBusy(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user) {
      setError('Please sign in to submit a report.');
      return;
    }
    if (isBlocked) {
      setError(
        profile?.blockedReason ||
          'Your account has been blocked from submitting new reports due to repeated fake reports.',
      );
      return;
    }
    if (title.trim().length < 3) {
      setError('Issue title must be at least 3 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please provide at least 10 characters describing the issue.');
      return;
    }
    if (building.trim().length < 1) {
      setError('Please enter the building, block, or room name.');
      return;
    }
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(observedDate)) {
      setError('Please choose a valid observation date.');
      return;
    }

    setSubmitting(true);
    try {
      const reportId = await createReport({
        userId: user.uid,
        reporterName: profile?.name || user.displayName || 'Student',
        department: profile?.department || 'Other',
        year: profile?.year || '',
        section: profile?.section || '',
        title,
        category,
        description,
        location,
        building,
        ...(pinnedPoint ? { latitude: pinnedPoint.lat, longitude: pinnedPoint.lng } : {}),
        priority,
        observedDate,
      });
      if (photoDataUrl) {
        try {
          await saveStudentReportPhoto({
            reportId,
            studentUid: user.uid,
            dataUrl: photoDataUrl,
          });
        } catch (photoErr) {
          // Non-fatal: report itself is saved; let user know photo didn't attach.
          setError(`Report ${reportId} was submitted, but the photo failed to attach: ${parseFriendlyError(photoErr)}`);
        }
      }
      setSubmittedId(reportId);
      setTitle('');
      setDescription('');
      setBuilding('');
      setPinnedPoint(null);
      setPriority('Medium');
      setObservedDate(todayStr());
      setPhotoDataUrl(null);
      setPhotoSizeKB(0);
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-[#17231C]">Submit an Environmental Issue</h2>
        <p className="text-sm text-[#526059]">
          Report issues across <strong className="text-[#17231C]">{CAMPUS_NAME}</strong> — select a campus place, pin the exact spot on Google Maps, and attach an optional photo.
        </p>
      </div>

      {isBlocked && (
        <div
          role="alert"
          className="bg-[#FEF2F2] border border-[#FECACA] rounded-2xl p-5 flex items-start gap-3.5 text-sm text-[#991B1B]"
        >
          <Ban className="w-5 h-5 shrink-0 mt-0.5 text-[#B91C1C]" />
          <div className="space-y-1">
            <div className="font-bold">Reporting Suspended — Account Blocked</div>
            <p className="text-xs leading-relaxed">
              {profile?.blockedReason ||
                'Your account has been restricted by a campus administrator due to repeated fake reports.'}
            </p>
            <p className="text-xs text-[#7F1D1D]">
              Confirmed fake report strikes:{' '}
              <strong className="font-mono">{profile?.fakeReportCount ?? 0}</strong>. Contact the
              Sustainability Office to appeal.
            </p>
          </div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {submittedId ? (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-[#10B981]/40 rounded-2xl p-8 sm:p-10 text-center space-y-4"
          >
            <motion.div
              initial={{ scale: 0.5 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
              className="w-14 h-14 rounded-2xl bg-[#EEF4EF] text-[#10B981] flex items-center justify-center mx-auto"
            >
              <CheckCircle2 className="w-8 h-8" />
            </motion.div>
            <h3 className="text-2xl font-bold text-[#17231C]">Report Submitted</h3>
            <p className="text-sm text-[#526059] max-w-md mx-auto">
              Your environmental issue has been permanently saved to Cloud Firestore with tracking ID{' '}
              <span className="font-mono font-semibold text-[#14532D]">{submittedId}</span>.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/student/track"
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors"
              >
                Track Issue Status
              </Link>
              <button
                type="button"
                onClick={() => setSubmittedId(null)}
                className="px-5 py-2.5 text-sm font-semibold text-[#17231C] border border-[#CBD7CE] rounded-lg hover:border-[#14532D] transition-colors cursor-pointer"
              >
                Report Another Issue
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            onSubmit={handleSubmit}
            className="bg-white border border-[#E3EAE4] rounded-2xl p-6 sm:p-8 space-y-6"
          >
            {error && (
              <div
                role="alert"
                className={`flex items-start gap-2.5 text-sm rounded-xl p-3.5 border ${
                  error === DUPLICATE_ISSUE_ERROR_MESSAGE
                    ? 'text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]'
                    : 'text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]'
                }`}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-semibold">
                    {error === DUPLICATE_ISSUE_ERROR_MESSAGE
                      ? 'Duplicate Report — problem is already reported'
                      : error}
                  </div>
                  {error === DUPLICATE_ISSUE_ERROR_MESSAGE && (
                    <div className="text-xs opacity-90">
                      An active complaint already exists for this exact campus place, building
                      block, and issue category. Please wait until it is resolved before reporting
                      the same spot again.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Category selector grid */}
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-[#17231C]">Issue Category</label>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {ISSUE_CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-left text-sm font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[#14532D] bg-[#EEF4EF] text-[#14532D]'
                          : 'border-[#E3EAE4] bg-[#F8FAF7]/50 text-[#526059] hover:border-[#CBD7CE] hover:text-[#17231C]'
                      }`}
                    >
                      <CategoryIcon category={cat} className="w-4 h-4 shrink-0" />
                      <span className="truncate">{cat}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="report-title" className="block text-xs font-semibold text-[#17231C]">
                Issue Title
              </label>
              <input
                id="report-title"
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Continuous tap leak in 2nd floor washroom"
                className="w-full h-11 px-3.5 text-sm bg-white border border-[#CBD7CE] rounded-lg text-[#17231C] placeholder:text-[#718078] focus:border-[#14532D] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="report-desc" className="block text-xs font-semibold text-[#17231C]">
                  Description
                </label>
                <span className="text-[11px] font-mono text-[#526059] tabular-nums">
                  {description.length}/1500
                </span>
              </div>
              <textarea
                id="report-desc"
                required
                minLength={10}
                maxLength={1500}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what you observed, severity, and any immediate hazards..."
                className="w-full p-3.5 text-sm bg-white border border-[#CBD7CE] rounded-lg text-[#17231C] placeholder:text-[#718078] focus:border-[#14532D] focus:outline-none resize-y"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="report-loc" className="block text-xs font-semibold text-[#17231C]">
                  LBRCE Campus Place (Mylavaram)
                </label>
                <select
                  id="report-loc"
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    setMapSearchTrigger((n) => n + 1);
                  }}
                  className="w-full h-11 px-3 text-sm bg-white border border-[#CBD7CE] rounded-lg text-[#17231C] focus:border-[#14532D] focus:outline-none"
                >
                  {CAMPUS_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="report-building" className="block text-xs font-semibold text-[#17231C]">
                  Building / Block / Spot
                </label>
                <input
                  id="report-building"
                  type="text"
                  required
                  maxLength={100}
                  value={building}
                  onChange={(e) => setBuilding(e.target.value)}
                  placeholder="e.g., CSE Block, Room 204 or near Canteen counter"
                  className="w-full h-11 px-3.5 text-sm bg-white border border-[#CBD7CE] rounded-lg text-[#17231C] placeholder:text-[#718078] focus:border-[#14532D] focus:outline-none"
                />
              </div>
            </div>

            {/* Quick LBRCE Campus Place selector + Interactive Google Map */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#17231C]">
                <MapPin className="w-3.5 h-3.5 text-[#14532D]" />
                Quick Select LBRCE Place &amp; Pin on Map
              </div>
              <div className="flex flex-wrap gap-1.5">
                {LBRCE_QUICK_PLACES.map((place) => {
                  const active = location === place;
                  return (
                    <button
                      key={place}
                      type="button"
                      onClick={() => {
                        setLocation(place);
                        setMapSearchTrigger((n) => n + 1);
                      }}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#14532D] text-white border-[#14532D]'
                          : 'bg-[#F8FAF7] text-[#526059] border-[#E3EAE4] hover:border-[#14532D] hover:text-[#14532D]'
                      }`}
                    >
                      {CAMPUS_LOCATION_SHORT_LABELS[place] || place}
                    </button>
                  );
                })}
              </div>
              <LbrceCampusMap
                mode="picker"
                selectedLocation={location}
                pinnedPoint={pinnedPoint}
                onPinChange={setPinnedPoint}
                searchTrigger={mapSearchTrigger}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#17231C]">Priority Level</label>
                <div className="grid grid-cols-4 gap-1 p-1 bg-[#EEF4EF] rounded-lg">
                  {ISSUE_PRIORITIES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        priority === p
                          ? 'bg-white text-[#14532D] shadow-xs'
                          : 'text-[#526059] hover:text-[#17231C]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="report-date" className="block text-xs font-semibold text-[#17231C]">
                  Date of Observation
                </label>
                <input
                  id="report-date"
                  type="date"
                  required
                  max={todayStr()}
                  value={observedDate}
                  onChange={(e) => setObservedDate(e.target.value)}
                  className="w-full h-11 px-3.5 text-sm bg-white border border-[#CBD7CE] rounded-lg text-[#17231C] focus:border-[#14532D] focus:outline-none tabular-nums"
                />
              </div>
            </div>

            {/* Optional compressed photo attachment */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-[#17231C]">
                  Problem Photo (Optional)
                </label>
                {photoDataUrl && (
                  <span className="text-[11px] font-mono text-[#526059] tabular-nums">
                    Compressed: {photoSizeKB} KB
                  </span>
                )}
              </div>
              {photoDataUrl ? (
                <div className="relative rounded-xl overflow-hidden border border-[#CBD7CE] bg-[#F8FAF7] max-w-sm">
                  <img
                    src={photoDataUrl}
                    alt="Problem preview"
                    className="w-full max-h-56 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoDataUrl(null);
                      setPhotoSizeKB(0);
                    }}
                    className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-white/95 text-[#B91C1C] border border-[#FECACA] rounded-lg shadow-xs hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-2.5 px-4 py-5 border border-dashed border-[#CBD7CE] rounded-xl bg-[#F8FAF7]/70 text-xs font-medium text-[#526059] hover:border-[#14532D] hover:text-[#14532D] transition-colors cursor-pointer">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={isBlocked || photoBusy}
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
                      Upload a photo of the problem (JPG, PNG, WebP — auto-compressed)
                    </>
                  )}
                </label>
              )}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E3EAE4]">
              <p className="text-xs text-[#526059]">
                New reports begin with status <strong className="text-[#17231C]">Pending</strong>. Genuine reports earn <strong className="text-[#14532D]">ratings & Green Points</strong>; 3+ fake reports may result in account blocking.
              </p>
              <button
                type="submit"
                disabled={submitting || isBlocked || photoBusy}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Submit Report
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
};
