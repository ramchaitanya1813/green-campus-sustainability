import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Droplets,
  Leaf,
  Loader2,
  Pencil,
  Plus,
  Recycle,
  Sprout,
  Trash2,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  type ReductionTopic,
  TIP_CATEGORIES,
  TIP_CATEGORY_IMAGE,
} from '../../constants';
import { ReductionSuggestionsSection } from '../../components/ReductionSuggestionsSection';
import { parseFriendlyError } from '../../firebase';
import {
  deleteSustainabilityTip,
  fetchSustainabilityTips,
  saveSustainabilityTip,
} from '../../services/firestoreService';
import type { SustainabilityTip, TipCategoryName } from '../../types';
import { ResilientImage, ToastBanner } from '../../components/ui/Primitives';

const categoryIcon = (cat: TipCategoryName) => {
  switch (cat) {
    case 'Save Water':
      return <Droplets className="w-5 h-5" />;
    case 'Save Electricity':
      return <Zap className="w-5 h-5" />;
    case 'Waste Management':
      return <Recycle className="w-5 h-5" />;
    case 'Reduce Pollution':
      return <Wind className="w-5 h-5" />;
    case 'Protect Green Spaces':
      return <Sprout className="w-5 h-5" />;
    default:
      return <Leaf className="w-5 h-5" />;
  }
};

export const SustainabilityTipsPage: React.FC<{ isAdminMode?: boolean }> = ({
  isAdminMode = false,
}) => {
  const [tips, setTips] = useState<SustainabilityTip[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SustainabilityTip | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TipCategoryName>('Save Water');
  const [impactNote, setImpactNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [publishingKey, setPublishingKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const loadTips = async () => {
    setLoading(true);
    try {
      const data = await fetchSustainabilityTips();
      setTips(data);
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTips();
  }, []);

  const filtered = useMemo(
    () => (filter === 'All' ? tips : tips.filter((t) => t.category === filter)),
    [tips, filter],
  );

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setCategory('Save Water');
    setImpactNote('');
    setModalOpen(true);
  };

  const openEdit = (tip: SustainabilityTip) => {
    setEditing(tip);
    setTitle(tip.title);
    setDescription(tip.description);
    setCategory(tip.category);
    setImpactNote(tip.impactNote);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3 || description.trim().length < 10) {
      setToast({ type: 'error', message: 'Provide a valid title and description (min 10 chars).' });
      return;
    }
    setSaving(true);
    try {
      await saveSustainabilityTip({
        tipId: editing?.tipId,
        title,
        description,
        category,
        impactNote,
      });
      setModalOpen(false);
      setToast({
        type: 'success',
        message: editing ? 'Sustainability tip updated.' : 'New sustainability tip published.',
      });
      await loadTips();
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tipId: string) => {
    try {
      await deleteSustainabilityTip(tipId);
      setToast({ type: 'success', message: 'Tip removed.' });
      await loadTips();
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    }
  };

  const handlePublishSuggestion = async (
    key: string,
    titleText: string,
    detailText: string,
    tipCat: TipCategoryName,
    topic: ReductionTopic,
  ) => {
    setPublishingKey(key);
    try {
      await saveSustainabilityTip({
        title: titleText,
        description: detailText,
        category: tipCat,
        impactNote: `Campus action guide: ${topic}`,
      });
      setToast({ type: 'success', message: `Published "${titleText}" to Sustainability Tips.` });
      await loadTips();
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setPublishingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#17231C]">Sustainability Tips</h2>
          <p className="text-sm text-[#526059]">
            Practical eco-friendly actions for conserving water, power, clean air, and campus greenery.
          </p>
        </div>
        {isAdminMode && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors cursor-pointer whitespace-nowrap self-start"
          >
            <Plus className="w-4 h-4" />
            Add Tip
          </button>
        )}
      </div>

      {/* Built-in Campus Pollution & Wastage Reduction Guide */}
      <ReductionSuggestionsSection
        id="suggestions"
        isAdminMode={isAdminMode}
        publishingKey={publishingKey}
        onPublish={(key, t, d, cat, topic) => void handlePublishSuggestion(key, t, d, cat, topic)}
      />

      {/* Published Sustainability Tips */}
      <section className="pt-4 border-t border-[#E3EAE4] space-y-4">
        <h3 className="text-lg font-bold text-[#17231C]">Published Campus Tips</h3>

        {/* Category Filter Segmented Controls */}
        <div className="flex items-center gap-1.5 p-1 bg-[#EEF4EF] rounded-xl overflow-x-auto">
          {['All', ...TIP_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === cat ? 'bg-white text-[#14532D] shadow-xs' : 'text-[#526059] hover:text-[#17231C]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-72 rounded-2xl bg-white border border-[#E3EAE4] animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-[#E3EAE4] rounded-2xl p-12 text-center space-y-2">
            <p className="text-sm text-[#526059]">
              No sustainability tips published in this category yet.
            </p>
            {isAdminMode && (
              <button
                type="button"
                onClick={openCreate}
                className="text-sm font-semibold text-[#14532D] hover:underline cursor-pointer"
              >
                Publish the first tip →
              </button>
            )}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((tip) => (
              <motion.article
                key={tip.tipId}
                layout
                whileHover={{ y: -2 }}
                className="bg-white border border-[#E3EAE4] rounded-2xl overflow-hidden flex flex-col transition-colors hover:border-[#CBD7CE]"
              >
                <div className="aspect-[16/10] bg-[#EEF4EF] overflow-hidden">
                  <ResilientImage
                    src={TIP_CATEGORY_IMAGE[tip.category]}
                    alt={`${tip.category} campus illustration`}
                    className="w-full h-full object-cover"
                    fallbackTitle={tip.category}
                    fallbackIcon={categoryIcon(tip.category)}
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#14532D]">{tip.category}</span>
                    {isAdminMode && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(tip)}
                          aria-label="Edit tip"
                          className="p-1.5 rounded-md text-[#526059] hover:text-[#14532D] hover:bg-[#EEF4EF] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(tip.tipId)}
                          aria-label="Delete tip"
                          className="p-1.5 rounded-md text-[#526059] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-[#17231C] leading-snug">{tip.title}</h3>
                  <p className="text-sm text-[#526059] leading-relaxed flex-1">{tip.description}</p>
                  {tip.impactNote && (
                    <p className="text-xs text-[#14532D] pt-3 border-t border-[#E3EAE4]">
                      {tip.impactNote}
                    </p>
                  )}
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </section>

      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#17231C]/45 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setModalOpen(false)}
          >
            <motion.form
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSave}
              className="w-full max-w-lg bg-white border border-[#E3EAE4] rounded-2xl p-6 space-y-4 shadow-xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[#17231C]">
                  {editing ? 'Edit Sustainability Tip' : 'New Sustainability Tip'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-lg text-[#526059] hover:bg-[#F3F6F3] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#17231C]">Title</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-10 px-3 text-sm border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#17231C]">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TipCategoryName)}
                  className="w-full h-10 px-3 text-sm border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                >
                  {TIP_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#17231C]">Description</label>
                <textarea
                  required
                  minLength={10}
                  maxLength={600}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-3 text-sm border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#17231C]">Impact Note (optional)</label>
                <input
                  type="text"
                  maxLength={160}
                  value={impactNote}
                  onChange={(e) => setImpactNote(e.target.value)}
                  placeholder="Short qualitative note (no fabricated statistics)"
                  className="w-full h-10 px-3 text-sm border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#526059] border border-[#E3EAE4] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Tip
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {toast && <ToastBanner {...toast} onDismiss={() => setToast(null)} />}
    </div>
  );
};
