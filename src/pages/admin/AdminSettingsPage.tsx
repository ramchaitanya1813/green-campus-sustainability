import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Loader2, Megaphone, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { parseFriendlyError } from '../../firebase';
import {
  createAnnouncement,
  deleteAnnouncement,
  fetchAnnouncements,
  fetchCampusSettings,
  saveCampusSettings,
  syncPublicStatsFromReports,
} from '../../services/firestoreService';
import type { CampusAnnouncement } from '../../types';
import { formatDateShort, ToastBanner } from '../../components/ui/Primitives';
import type { AdminOutletContext } from './AdminLayout';

export const AdminSettingsPage: React.FC = () => {
  const { user } = useAuth();
  const { reports } = useOutletContext<AdminOutletContext>();

  const [campusName, setCampusName] = useState('Green Campus University');
  const [contactEmail, setContactEmail] = useState('sustainability@campus.edu');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [officeLocation, setOfficeLocation] = useState('Sustainability Office, Main Block');
  const [savingSettings, setSavingSettings] = useState(false);

  const [announcements, setAnnouncements] = useState<CampusAnnouncement[]>([]);
  const [annTitle, setAnnTitle] = useState('');
  const [annCategory, setAnnCategory] = useState('Campus Initiative');
  const [annBody, setAnnBody] = useState('');
  const [postingAnn, setPostingAnn] = useState(false);
  const [syncingStats, setSyncingStats] = useState(false);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    void fetchCampusSettings()
      .then((s) => {
        if (s) {
          setCampusName(s.campusName);
          setContactEmail(s.contactEmail);
          setAcademicYear(s.academicYear);
          setOfficeLocation(s.officeLocation);
        }
      })
      .catch(() => {});
    void fetchAnnouncements()
      .then(setAnnouncements)
      .catch(() => {});
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingSettings(true);
    try {
      await saveCampusSettings({
        campusName,
        contactEmail,
        academicYear,
        officeLocation,
        updatedBy: user.uid,
      });
      setToast({ type: 'success', message: 'Campus settings saved.' });
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setSavingSettings(false);
    }
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setPostingAnn(true);
    try {
      await createAnnouncement({
        title: annTitle,
        body: annBody,
        category: annCategory,
        createdBy: user.uid,
      });
      setAnnTitle('');
      setAnnBody('');
      setAnnouncements(await fetchAnnouncements());
      setToast({ type: 'success', message: 'Announcement published to student dashboards.' });
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setPostingAnn(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    try {
      await deleteAnnouncement(id);
      setAnnouncements((prev) => prev.filter((a) => a.announcementId !== id));
      setToast({ type: 'success', message: 'Announcement removed.' });
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    }
  };

  const handleSyncStats = async () => {
    setSyncingStats(true);
    try {
      const next = await syncPublicStatsFromReports(reports);
      setToast({
        type: 'success',
        message: `Public landing metrics synced: ${next.totalReports} total, ${next.resolvedReports} resolved.`,
      });
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setSyncingStats(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <div className="lg:col-span-6 space-y-6">
        <form
          onSubmit={handleSaveSettings}
          className="bg-white border border-[#E3EAE4] rounded-2xl p-6 space-y-4"
        >
          <div>
            <h2 className="text-lg font-semibold text-[#17231C]">Campus Configuration</h2>
            <p className="text-xs text-[#526059]">
              Institutional metadata used for sustainability administration.
            </p>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#17231C]">Campus Name</label>
            <input
              type="text"
              required
              maxLength={120}
              value={campusName}
              onChange={(e) => setCampusName(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#17231C]">Contact Email</label>
            <input
              type="email"
              required
              maxLength={160}
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#17231C]">Academic Year</label>
              <input
                type="text"
                required
                maxLength={20}
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#17231C]">Office Location</label>
              <input
                type="text"
                required
                maxLength={140}
                value={officeLocation}
                onChange={(e) => setOfficeLocation(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-60"
          >
            {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Settings
          </button>
        </form>

        <div className="bg-white border border-[#E3EAE4] rounded-2xl p-6 space-y-3">
          <h3 className="text-base font-semibold text-[#17231C]">Sync Public Landing Metrics</h3>
          <p className="text-xs text-[#526059] leading-relaxed">
            Recompute the public non-PII counters displayed on the Green Campus landing page from
            the verified reports collection ({reports.length} total currently loaded).
          </p>
          <button
            type="button"
            disabled={syncingStats}
            onClick={handleSyncStats}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#14532D] bg-[#EEF4EF] border border-[#CBD7CE] rounded-lg hover:bg-[#E3EAE4] cursor-pointer disabled:opacity-60"
          >
            {syncingStats ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Recalculate Public Stats
          </button>
        </div>
      </div>

      <div className="lg:col-span-6 space-y-6">
        <form
          onSubmit={handlePostAnnouncement}
          className="bg-white border border-[#E3EAE4] rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#14532D]" />
            <h2 className="text-lg font-semibold text-[#17231C]">Publish Announcement</h2>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-semibold text-[#17231C]">Title</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="e.g., Campus Tree Planting Drive"
                className="w-full h-10 px-3 text-sm border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#17231C]">Topic</label>
              <input
                type="text"
                required
                maxLength={60}
                value={annCategory}
                onChange={(e) => setAnnCategory(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#17231C]">Message</label>
            <textarea
              required
              minLength={5}
              maxLength={600}
              rows={3}
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              className="w-full p-3 text-sm border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={postingAnn}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-60"
          >
            {postingAnn ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Post Announcement
          </button>
        </form>

        <div className="bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E3EAE4] text-sm font-semibold text-[#17231C]">
            Published Announcements ({announcements.length})
          </div>
          {announcements.length === 0 ? (
            <div className="p-6 text-sm text-[#526059]">No announcements yet.</div>
          ) : (
            <div className="divide-y divide-[#E3EAE4]">
              {announcements.map((a) => (
                <div key={a.announcementId} className="px-6 py-4 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs text-[#526059]">
                      <span className="font-semibold text-[#14532D]">{a.category}</span> ·{' '}
                      {formatDateShort(a.createdAt)}
                    </div>
                    <div className="text-sm font-semibold text-[#17231C]">{a.title}</div>
                    <p className="text-xs text-[#526059] leading-relaxed">{a.body}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAnnouncement(a.announcementId)}
                    aria-label="Delete announcement"
                    className="p-1.5 rounded-md text-[#526059] hover:text-[#B91C1C] hover:bg-[#FEF2F2] shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {toast && <ToastBanner {...toast} onDismiss={() => setToast(null)} />}
    </div>
  );
};
