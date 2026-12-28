import React, { useEffect, useState } from 'react';
import { Award, Ban, Loader2, Mail, Save, ShieldAlert, ShieldCheck, Star, Wrench } from 'lucide-react';
import {
  ACADEMIC_YEARS,
  FAKE_REPORT_BLOCK_THRESHOLD,
  isValidPhoneNumber,
  isValidStudentRollNumber,
  normalizePhoneNumber,
  normalizeRollNumber,
  PHONE_ERROR_MESSAGE,
  SECTIONS,
  STUDENT_DEPARTMENTS,
  STUDENT_ROLL_ERROR_MESSAGE,
} from '../../constants';
import { useAuth } from '../../context/AuthContext';
import { parseFriendlyError } from '../../firebase';
import {
  claimStudentRollNumber,
  fetchStudentRanking,
  fetchStudentTransactions,
  updateOwnProfile,
} from '../../services/firestoreService';
import type { PointsTransaction, StudentRankingEntry } from '../../types';
import { formatDateShort, ToastBanner } from '../../components/ui/Primitives';

export const ProfilePage: React.FC = () => {
  const { user, profile, adminRecord, workerRecord, isAdmin, isWorker, isBlocked, setProfileState } = useAuth();
  const isStudent = !isAdmin && !isWorker;
  const [name, setName] = useState(profile?.name || '');
  const [rollNumber, setRollNumber] = useState(profile?.rollNumber || '');
  const [department, setDepartment] = useState(profile?.department || STUDENT_DEPARTMENTS[0].value);
  const [year, setYear] = useState(profile?.year || ACADEMIC_YEARS[0]);
  const [section, setSection] = useState(profile?.section || SECTIONS[0]);
  const [phone, setPhone] = useState(profile?.phone || '');
  const [transactions, setTransactions] = useState<PointsTransaction[]>([]);
  const [ranking, setRanking] = useState<StudentRankingEntry | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const hasLockedRoll = Boolean(profile?.rollNumber && profile.rollNumber.trim().length > 0);
  const totalPoints = transactions.reduce((sum, t) => sum + (t.points || 0), 0);
  const ratingCount = ranking?.ratingCount || 0;
  const avgRating = ratingCount > 0 ? (ranking?.ratingSum || 0) / ratingCount : null;
  const fakeStrikes = profile?.fakeReportCount || ranking?.fakeReportCount || 0;
  const accountBlocked = isStudent && (isBlocked || Boolean(profile?.blocked));

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setRollNumber(profile.rollNumber || '');
      setDepartment(profile.department || STUDENT_DEPARTMENTS[0].value);
      setYear(profile.year || ACADEMIC_YEARS[0]);
      setSection(profile.section || SECTIONS[0]);
      setPhone(profile.phone || '');
    }
  }, [profile]);

  useEffect(() => {
    if (!user || !isStudent) return;
    void fetchStudentTransactions(user.uid)
      .then(setTransactions)
      .catch(() => setTransactions([]));
    void fetchStudentRanking(user.uid)
      .then(setRanking)
      .catch(() => setRanking(null));
  }, [user, isStudent]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    if (name.trim().length < 2) {
      setToast({ type: 'error', message: 'Name must be at least 2 characters.' });
      return;
    }
    if (!isValidPhoneNumber(phone, true)) {
      setToast({ type: 'error', message: PHONE_ERROR_MESSAGE });
      return;
    }

    setSaving(true);
    try {
      if (isStudent && !hasLockedRoll && rollNumber.trim()) {
        if (!isValidStudentRollNumber(rollNumber)) {
          setToast({ type: 'error', message: STUDENT_ROLL_ERROR_MESSAGE });
          setSaving(false);
          return;
        }
        const normalized = normalizeRollNumber(rollNumber);
        await claimStudentRollNumber({
          uid: user.uid,
          name,
          rollNumber: normalized,
          department,
          year,
          section,
          phone,
        });
        setProfileState({
          ...profile,
          name: name.trim(),
          rollNumber: normalized,
          department,
          year,
          section,
          phone: phone.trim(),
        });
        setToast({ type: 'success', message: 'Profile and unique roll number saved.' });
      } else {
        await updateOwnProfile(user.uid, {
          name,
          department,
          phone,
          ...(isStudent ? { year, section } : {}),
        });
        setProfileState({
          ...profile,
          name: name.trim(),
          department,
          phone: phone.trim(),
          ...(isStudent ? { year, section } : {}),
        });
        setToast({ type: 'success', message: 'Profile updated successfully.' });
      }
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {accountBlocked && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-2xl p-4 flex items-start gap-3">
          <Ban className="w-5 h-5 text-[#991B1B] shrink-0 mt-0.5" />
          <div className="space-y-0.5 text-sm">
            <div className="font-semibold text-[#991B1B]">Student Account Blocked</div>
            <p className="text-[#7F1D1D] text-xs leading-relaxed">
              Your account is suspended from submitting new environmental reports or green
              activities ({fakeStrikes} confirmed fake report strike{fakeStrikes === 1 ? '' : 's'}).
              {profile?.blockedReason ? ` Reason: ${profile.blockedReason}` : ''}{' '}
              Please contact the campus sustainability administrator to appeal.
            </p>
          </div>
        </div>
      )}

      <div className="bg-white border border-[#E3EAE4] rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E3EAE4]">
          <div>
            <h2 className="text-xl font-bold text-[#17231C]">{profile?.name || user?.displayName}</h2>
            <p className="text-sm text-[#526059] flex items-center gap-1.5 mt-0.5">
              <Mail className="w-3.5 h-3.5" />
              {profile?.email || user?.email}
            </p>
          </div>
          <div className="text-xs text-[#526059] flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#14532D]">
              {isWorker ? (
                <Wrench className="w-3.5 h-3.5" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              {isAdmin
                ? adminRecord?.designation || profile?.designation || 'Administrator'
                : isWorker
                  ? workerRecord?.field || profile?.workerField || 'Field Worker'
                  : 'Student'}
            </span>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="prof-name" className="block text-xs font-semibold text-[#17231C]">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-11 px-3.5 text-sm border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
              />
            </div>

            {isStudent && (
              <div className="space-y-1.5">
                <label htmlFor="prof-roll" className="block text-xs font-semibold text-[#17231C]">
                  Student Roll Number{' '}
                  <span className="font-normal text-[#526059]">
                    {hasLockedRoll ? '(Admin-locked)' : '(Set once)'}
                  </span>
                </label>
                <input
                  id="prof-roll"
                  type="text"
                  maxLength={10}
                  disabled={hasLockedRoll}
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value.toUpperCase())}
                  placeholder="25761A05EZ"
                  className="w-full h-11 px-3.5 text-sm font-mono uppercase border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none disabled:bg-[#F3F6F3] disabled:text-[#526059]"
                />
                {!hasLockedRoll && (
                  <p className="text-[11px] text-[#526059]">
                    Exactly 10 characters (e.g., <span className="font-mono">25761A05EZ</span>)
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="prof-dept" className="block text-xs font-semibold text-[#17231C]">
                Department
              </label>
              <select
                id="prof-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full h-11 px-3 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
              >
                {STUDENT_DEPARTMENTS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prof-phone" className="block text-xs font-semibold text-[#17231C]">
                Phone Number (Optional)
              </label>
              <input
                id="prof-phone"
                type="tel"
                inputMode="numeric"
                pattern="[0-9]{10}"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(normalizePhoneNumber(e.target.value))}
                placeholder="9876543210"
                className="w-full h-11 px-3.5 text-sm border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
              />
              <p className="text-[11px] text-[#526059]">
                Exactly 10 digits (e.g., 9876543210)
              </p>
            </div>
          </div>

          {isStudent && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="prof-year" className="block text-xs font-semibold text-[#17231C]">
                  Academic Year
                </label>
                <select
                  id="prof-year"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                >
                  {ACADEMIC_YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prof-sec" className="block text-xs font-semibold text-[#17231C]">
                  Section
                </label>
                <select
                  id="prof-sec"
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-white border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                >
                  {SECTIONS.map((s) => (
                    <option key={s} value={s}>
                      Section {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-[#E3EAE4] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#526059]">
              Member since {formatDateShort(profile?.createdAt)} · Role and verified points are protected
            </span>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>

      {/* Student Standing & Report Quality Summary */}
      {isStudent && (
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-[#526059]">
              <span>Report Rating</span>
              <Star className="w-4 h-4 text-[#B45309] fill-current" />
            </div>
            <div className="text-2xl font-bold font-mono text-[#17231C] tabular-nums">
              {avgRating !== null ? `${avgRating.toFixed(1)} / 5` : '—'}
            </div>
            <div className="text-xs text-[#526059]">
              {ratingCount > 0 ? `From ${ratingCount} rated report${ratingCount === 1 ? '' : 's'}` : 'No rated reports yet'}
            </div>
          </div>

          <div className="bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-[#526059]">
              <span>Fake Report Strikes</span>
              <ShieldAlert className={`w-4 h-4 ${fakeStrikes >= FAKE_REPORT_BLOCK_THRESHOLD ? 'text-[#991B1B]' : 'text-[#526059]'}`} />
            </div>
            <div className={`text-2xl font-bold font-mono tabular-nums ${fakeStrikes >= FAKE_REPORT_BLOCK_THRESHOLD ? 'text-[#991B1B]' : 'text-[#17231C]'}`}>
              {fakeStrikes} / {FAKE_REPORT_BLOCK_THRESHOLD}
            </div>
            <div className="text-xs text-[#526059]">
              {fakeStrikes >= FAKE_REPORT_BLOCK_THRESHOLD
                ? 'Block threshold reached'
                : '3+ fake reports may block account'}
            </div>
          </div>

          <div className="bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-[#526059]">
              <span>Account Status</span>
              {accountBlocked ? (
                <Ban className="w-4 h-4 text-[#991B1B]" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[#10B981]" />
              )}
            </div>
            <div className={`text-2xl font-bold ${accountBlocked ? 'text-[#991B1B]' : 'text-[#14532D]'}`}>
              {accountBlocked ? 'Blocked' : 'Active'}
            </div>
            <div className="text-xs text-[#526059]">
              {accountBlocked ? 'Restricted from submitting' : 'Can report & earn points'}
            </div>
          </div>
        </div>
      )}

      {/* Verified Green Points History for students */}
      {isStudent && (
        <div className="bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E3EAE4] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-[#14532D]" />
              <h3 className="text-base font-semibold text-[#17231C]">Verified Green Points Ledger</h3>
            </div>
            <span className="font-mono text-sm font-bold text-[#14532D] tabular-nums">
              {totalPoints} pts
            </span>
          </div>
          {transactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#526059]">
              No verified Green Points transactions yet. Submit genuine reports or green activities
              to earn verified points.
            </div>
          ) : (
            <div className="divide-y divide-[#E3EAE4]">
              {transactions.map((t) => (
                <div key={t.transactionId} className="px-6 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#17231C] truncate">{t.reason}</div>
                    <div className="text-xs text-[#526059] font-mono tabular-nums">
                      {t.transactionId} · {formatDateShort(t.createdAt)}
                    </div>
                  </div>
                  <span className="font-mono text-sm font-semibold text-[#10B981] shrink-0 tabular-nums">
                    +{t.points}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {toast && <ToastBanner {...toast} onDismiss={() => setToast(null)} />}
    </div>
  );
};
