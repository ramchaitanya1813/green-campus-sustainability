import React, { useEffect, useState } from 'react';
import { Award, Ban, CheckCircle2, Clock, Loader2, Send, XCircle } from 'lucide-react';
import { ACTIVITY_POINTS } from '../../constants';
import { useAuth } from '../../context/AuthContext';
import { parseFriendlyError } from '../../firebase';
import {
  fetchStudentActivities,
  submitGreenActivity,
} from '../../services/firestoreService';
import type { ActivityType, GreenActivity } from '../../types';
import { formatDateShort, ToastBanner } from '../../components/ui/Primitives';

export const GreenActivitiesPage: React.FC = () => {
  const { user, profile, isBlocked } = useAuth();
  const [activities, setActivities] = useState<GreenActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [activityType, setActivityType] = useState<Exclude<ActivityType, 'Environmental Report'>>('Green Activity');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    try {
      setActivities(await fetchStudentActivities(user.uid));
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    if (isBlocked) {
      setToast({
        type: 'error',
        message: profile.blockedReason || 'Your account is blocked from submitting activities.',
      });
      return;
    }
    if (description.trim().length < 5) {
      setToast({ type: 'error', message: 'Please describe your activity (minimum 5 characters).' });
      return;
    }
    setSubmitting(true);
    try {
      await submitGreenActivity({
        studentUid: user.uid,
        studentName: profile.name,
        rollNumber: profile.rollNumber || '',
        activityType,
        description,
        department: profile.department,
        year: profile.year || '',
        section: profile.section || '',
      });
      setDescription('');
      setToast({
        type: 'success',
        message: 'Activity submitted for verification. Points are awarded once an admin verifies it.',
      });
      await load();
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const verifiedPoints = activities
    .filter((a) => a.verificationStatus === 'verified')
    .reduce((s, a) => s + a.points, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#17231C]">Green Activities & Points</h2>
          <p className="text-sm text-[#526059]">
            Log verified participation in campus sustainability drives and eco-challenges. Points are
            credited only after administrator verification.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#EEF4EF] border border-[#CBD7CE] rounded-xl text-sm font-semibold text-[#14532D] shrink-0">
          <Award className="w-4 h-4" />
          <span className="font-mono tabular-nums">{verifiedPoints} verified pts</span>
        </div>
      </div>

      {/* Points Guide */}
      <div className="grid sm:grid-cols-3 gap-4">
        {(
          [
            { label: 'Genuine Environmental Report', pts: ACTIVITY_POINTS['Environmental Report'], note: 'Verified by admin in Manage Issues' },
            { label: 'Sustainability Challenge', pts: ACTIVITY_POINTS['Sustainability Challenge'], note: 'Submit participation below' },
            { label: 'Approved Green Activity', pts: ACTIVITY_POINTS['Green Activity'], note: 'Tree planting, cleanups, drives' },
          ] as const
        ).map((item) => (
          <div key={item.label} className="bg-white border border-[#E3EAE4] rounded-2xl p-4 space-y-1">
            <div className="font-mono text-lg font-bold text-[#14532D] tabular-nums">+{item.pts} pts</div>
            <div className="text-sm font-semibold text-[#17231C]">{item.label}</div>
            <div className="text-xs text-[#526059]">{item.note}</div>
          </div>
        ))}
      </div>

      {isBlocked && (
        <div
          role="alert"
          className="bg-[#FEF2F2] border border-[#FECACA] rounded-2xl p-4 flex items-start gap-3 text-sm text-[#991B1B]"
        >
          <Ban className="w-5 h-5 shrink-0 mt-0.5 text-[#B91C1C]" />
          <div className="space-y-0.5">
            <div className="font-bold">Submissions Suspended</div>
            <p className="text-xs">
              {profile?.blockedReason || 'Your account is blocked due to repeated fake reports.'}
            </p>
          </div>
        </div>
      )}

      {/* Submission Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E3EAE4] rounded-2xl p-6 space-y-4"
      >
        <h3 className="text-base font-semibold text-[#17231C]">Submit Activity for Verification</h3>
        <div className="grid sm:grid-cols-2 gap-3">
          {(['Green Activity', 'Sustainability Challenge'] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setActivityType(type)}
              className={`px-4 py-3 rounded-xl border text-left text-sm font-medium transition-colors cursor-pointer ${
                activityType === type
                  ? 'border-[#14532D] bg-[#EEF4EF] text-[#14532D]'
                  : 'border-[#E3EAE4] text-[#526059] hover:border-[#CBD7CE]'
              }`}
            >
              <div>{type}</div>
              <div className="text-xs opacity-80 font-mono tabular-nums">+{ACTIVITY_POINTS[type]} points after verification</div>
            </button>
          ))}
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#17231C]">Description</label>
          <textarea
            required
            minLength={5}
            maxLength={600}
            rows={3}
            disabled={isBlocked}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the campus sustainability activity, location, and date..."
            className="w-full p-3 text-sm border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none disabled:bg-[#F3F6F3]"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting || isBlocked}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Submit for Verification
          </button>
        </div>
      </form>

      {/* Activity List */}
      <div className="bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E3EAE4] text-base font-semibold text-[#17231C]">
          Your Activity Submissions
        </div>
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2].map((i) => <div key={i} className="h-12 bg-[#F3F6F3] rounded-lg animate-pulse" />)}
          </div>
        ) : activities.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#526059]">
            No green activities submitted yet.
          </div>
        ) : (
          <div className="divide-y divide-[#E3EAE4]">
            {activities.map((act) => (
              <div key={act.activityId} className="px-6 py-4 flex items-center justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <div className="text-xs text-[#526059] flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[#14532D]">{act.activityId}</span>
                    <span>·</span>
                    <span>{act.activityType}</span>
                    <span>·</span>
                    <span className="tabular-nums">{formatDateShort(act.createdAt)}</span>
                  </div>
                  <div className="text-sm font-medium text-[#17231C]">{act.description}</div>
                </div>
                <div className="text-right shrink-0 space-y-1">
                  <div className="font-mono text-sm font-bold text-[#14532D] tabular-nums">
                    {act.verificationStatus === 'verified' ? `+${act.points}` : `${act.points} pts`}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold capitalize ${
                      act.verificationStatus === 'verified'
                        ? 'text-[#10B981]'
                        : act.verificationStatus === 'rejected'
                          ? 'text-[#B91C1C]'
                          : 'text-[#B45309]'
                    }`}
                  >
                    {act.verificationStatus === 'verified' && <CheckCircle2 className="w-3.5 h-3.5" />}
                    {act.verificationStatus === 'rejected' && <XCircle className="w-3.5 h-3.5" />}
                    {act.verificationStatus === 'pending' && <Clock className="w-3.5 h-3.5" />}
                    {act.verificationStatus}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {toast && <ToastBanner {...toast} onDismiss={() => setToast(null)} />}
    </div>
  );
};
