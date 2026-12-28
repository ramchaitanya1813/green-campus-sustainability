import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { CheckCircle2, Clock, Loader2, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { parseFriendlyError } from '../../firebase';
import {
  fetchAllActivitiesForAdmin,
  verifyOrRejectGreenActivity,
} from '../../services/firestoreService';
import type { GreenActivity } from '../../types';
import { formatDateShort, ToastBanner } from '../../components/ui/Primitives';
import type { AdminOutletContext } from './AdminLayout';

export const VerifyActivitiesPage: React.FC = () => {
  const { user, permissions } = useAuth();
  const { reloadRankings } = useOutletContext<AdminOutletContext>();
  const [activities, setActivities] = useState<GreenActivity[]>([]);
  const [filter, setFilter] = useState<'pending' | 'verified' | 'rejected' | 'all'>('pending');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAllActivitiesForAdmin(
        permissions.isDepartmentScoped && permissions.departmentScope
          ? permissions.departmentScope
          : undefined,
      );
      setActivities(list);
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setLoading(false);
    }
  }, [permissions.isDepartmentScoped, permissions.departmentScope]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDecision = async (activity: GreenActivity, decision: 'verified' | 'rejected') => {
    if (!user) return;
    setBusyId(activity.activityId);
    try {
      await verifyOrRejectGreenActivity({
        activity,
        decision,
        reviewerUid: user.uid,
      });
      setToast({
        type: 'success',
        message:
          decision === 'verified'
            ? `Verified and credited +${activity.points} Green Points to ${activity.studentName}.`
            : `Rejected activity ${activity.activityId}.`,
      });
      await Promise.all([load(), reloadRankings()]);
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setBusyId(null);
    }
  };

  const visible =
    filter === 'all' ? activities : activities.filter((a) => a.verificationStatus === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#17231C]">Verify Green Activities</h2>
          <p className="text-sm text-[#526059]">
            Review student sustainability submissions. Points are written to the immutable ledger
            and added to department rankings only after verification.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-[#EEF4EF] rounded-lg self-start">
          {(['pending', 'verified', 'rejected', 'all'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                filter === f ? 'bg-white text-[#14532D] shadow-xs' : 'text-[#526059]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {!permissions.canVerifyActivities ? (
        <div className="bg-white border border-[#E3EAE4] rounded-2xl p-8 text-center text-sm text-[#526059]">
          Your current administrator designation does not have permission to verify student
          activities.
        </div>
      ) : loading ? (
        <div className="bg-white border border-[#E3EAE4] rounded-2xl p-6 space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-14 bg-[#F3F6F3] rounded-lg animate-pulse" />)}
        </div>
      ) : visible.length === 0 ? (
        <div className="bg-white border border-[#E3EAE4] rounded-2xl p-10 text-center text-sm text-[#526059]">
          No {filter === 'all' ? '' : filter} sustainability activities found.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((act) => (
            <div
              key={act.activityId}
              className="bg-white border border-[#E3EAE4] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="text-xs text-[#526059] flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[#14532D]">{act.activityId}</span>
                  <span>·</span>
                  <span>{act.activityType}</span>
                  <span>·</span>
                  <span className="font-mono font-semibold text-[#14532D] tabular-nums">
                    {act.points} pts
                  </span>
                  <span>·</span>
                  <span>{formatDateShort(act.createdAt)}</span>
                </div>
                <div className="text-sm font-semibold text-[#17231C]">
                  {act.studentName}
                  {act.rollNumber ? ` (${act.rollNumber})` : ''} · {act.department}
                  {act.year ? ` · ${act.year}` : ''}
                  {act.section ? ` · Section ${act.section.replace('Section ', '')}` : ''}
                </div>
                <p className="text-sm text-[#526059] leading-relaxed">{act.description}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {act.verificationStatus === 'pending' ? (
                  <>
                    <button
                      type="button"
                      disabled={busyId === act.activityId}
                      onClick={() => void handleDecision(act, 'rejected')}
                      className="px-3.5 py-2 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg hover:bg-[#FEE2E2] cursor-pointer disabled:opacity-50"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busyId === act.activityId}
                      onClick={() => void handleDecision(act, 'verified')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-50"
                    >
                      {busyId === act.activityId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Verify (+{act.points} pts)
                    </button>
                  </>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold capitalize ${
                      act.verificationStatus === 'verified' ? 'text-[#10B981]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {act.verificationStatus === 'verified' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : act.verificationStatus === 'rejected' ? (
                      <XCircle className="w-3.5 h-3.5" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                    {act.verificationStatus}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {toast && <ToastBanner {...toast} onDismiss={() => setToast(null)} />}
    </div>
  );
};
