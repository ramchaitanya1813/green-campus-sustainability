import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { parseFriendlyError } from '../../firebase';
import {
  deleteIssueCategory,
  fetchIssueCategories,
  saveIssueCategory,
} from '../../services/firestoreService';
import type { IssueCategoryDoc } from '../../types';
import { ToastBanner } from '../../components/ui/Primitives';

export const CategoriesPage: React.FC = () => {
  const [categories, setCategories] = useState<IssueCategoryDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<IssueCategoryDoc | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [hours, setHours] = useState(24);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setCategories(await fetchIssueCategories());
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setHours(24);
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (cat: IssueCategoryDoc) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description);
    setHours(cat.targetResolutionHours);
    setActive(cat.active);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveIssueCategory({
        categoryId: editing?.categoryId,
        name,
        description,
        targetResolutionHours: hours,
        active,
      });
      setModalOpen(false);
      setToast({
        type: 'success',
        message: editing ? 'Category updated.' : 'Category created.',
      });
      await load();
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteIssueCategory(id);
      setToast({ type: 'success', message: 'Category deleted.' });
      await load();
    } catch (err) {
      setToast({ type: 'error', message: parseFriendlyError(err) });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#17231C]">Issue Categories</h2>
          <p className="text-sm text-[#526059]">
            Configure target response times and descriptions for sustainability complaint categories.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer whitespace-nowrap self-start"
        >
          <Plus className="w-4 h-4" />
          Add Category
        </button>
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 bg-white border border-[#E3EAE4] rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="bg-white border border-[#E3EAE4] rounded-2xl p-12 text-center space-y-2">
          <p className="text-sm text-[#526059]">
            No categories configured yet. Use "Initialize Default Catalog" on Overview or create one now.
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat) => (
            <div
              key={cat.categoryId}
              className="bg-white border border-[#E3EAE4] rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-semibold text-[#17231C]">{cat.name}</h3>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(cat)}
                      aria-label="Edit category"
                      className="p-1.5 rounded-md text-[#526059] hover:text-[#14532D] hover:bg-[#EEF4EF] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(cat.categoryId)}
                      aria-label="Delete category"
                      className="p-1.5 rounded-md text-[#526059] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-sm text-[#526059] leading-relaxed">{cat.description}</p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#E3EAE4] text-xs text-[#526059]">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  Target: {cat.targetResolutionHours} hrs
                </span>
                <span className={cat.active ? 'font-semibold text-[#14532D]' : 'text-[#718078]'}>
                  {cat.active ? 'Active' : 'Inactive'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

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
              className="w-full max-w-md bg-white border border-[#E3EAE4] rounded-2xl p-6 space-y-4 shadow-xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[#17231C]">
                  {editing ? 'Edit Category' : 'Add Category'}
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
                <label className="block text-xs font-semibold text-[#17231C]">Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 px-3 text-sm border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#17231C]">Description</label>
                <textarea
                  required
                  minLength={5}
                  maxLength={400}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-3 text-sm border border-[#CBD7CE] rounded-lg focus:border-[#14532D] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#17231C]">Target Hours</label>
                  <input
                    type="number"
                    min={1}
                    max={720}
                    required
                    value={hours}
                    onChange={(e) => setHours(Number(e.target.value))}
                    className="w-full h-10 px-3 text-sm border border-[#CBD7CE] rounded-lg tabular-nums focus:border-[#14532D] focus:outline-none"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-sm text-[#17231C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={(e) => setActive(e.target.checked)}
                      className="rounded border-[#CBD7CE] text-[#14532D]"
                    />
                    Active category
                  </label>
                </div>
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
                  Save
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
