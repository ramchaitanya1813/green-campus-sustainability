import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CornerDownLeft, Search, X } from 'lucide-react';

export type QuickSearchTrailingTone = 'forest' | 'amber' | 'teal' | 'red' | 'muted';

export interface QuickSearchItem {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  keywords?: string;
  icon: React.ComponentType<{ className?: string }>;
  trailing?: string;
  trailingTone?: QuickSearchTrailingTone;
  action: () => void;
}

interface QuickSearchPaletteProps {
  open: boolean;
  onClose: () => void;
  items: QuickSearchItem[];
  placeholder?: string;
  scopeLabel?: string;
  quickFilters?: string[];
}

const TONE_CLASS: Record<QuickSearchTrailingTone, string> = {
  forest: 'text-[#14532D]',
  amber: 'text-[#92400E]',
  teal: 'text-[#0F766E]',
  red: 'text-[#991B1B]',
  muted: 'text-[#526059]',
};

export function useQuickSearchHotkey(onOpen: () => void): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpen();
        return;
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (
          tag === 'input' ||
          tag === 'textarea' ||
          tag === 'select' ||
          target?.isContentEditable
        ) {
          return;
        }
        e.preventDefault();
        onOpen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onOpen]);
}

function getShortcutLabel(): string {
  if (typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform)) {
    return '⌘K';
  }
  return 'Ctrl K';
}

export const QuickSearchTrigger: React.FC<{
  onClick: () => void;
  placeholder?: string;
  variant?: 'header' | 'hero';
  className?: string;
}> = ({
  onClick,
  placeholder = 'Search rankings, status, tips...',
  variant = 'header',
  className = '',
}) => {
  const shortcut = useMemo(() => getShortcutLabel(), []);

  if (variant === 'hero') {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label="Open campus quick search"
        className={`group w-full max-w-xl flex items-center justify-between gap-3 h-13 pl-4 pr-2 bg-white border border-[#CBD7CE] rounded-xl text-left transition-all duration-200 hover:border-[#14532D] hover:shadow-[0_6px_20px_rgba(20,83,45,0.08)] active:scale-[0.995] cursor-pointer ${className}`}
      >
        <span className="flex items-center gap-3 min-w-0 flex-1">
          <Search className="w-4 h-4 text-[#14532D] shrink-0 transition-transform duration-200 group-hover:scale-105" />
          <span className="text-sm text-[#526059] truncate">{placeholder}</span>
        </span>
        <span className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline font-mono text-[11px] font-medium text-[#718078] px-1.5 py-0.5 border border-[#E3EAE4] rounded-md bg-[#F8FAF7]">
            {shortcut}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#14532D] rounded-lg group-hover:bg-[#166534] transition-colors whitespace-nowrap">
            Search
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </span>
        </span>
      </button>
    );
  }

  return (
    <>
      {/* Desktop header search bar CTA */}
      <button
        type="button"
        onClick={onClick}
        aria-label="Open quick search"
        className={`group hidden md:flex items-center justify-between gap-3 w-64 lg:w-80 h-10 px-3.5 bg-white border border-[#CBD7CE] rounded-lg text-left transition-all duration-200 hover:border-[#14532D] hover:bg-[#FCFDFC] cursor-pointer ${className}`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Search className="w-4 h-4 text-[#718078] group-hover:text-[#14532D] transition-colors shrink-0" />
          <span className="text-xs sm:text-sm text-[#526059] truncate">{placeholder}</span>
        </span>
        <span className="font-mono text-[10px] font-medium text-[#718078] px-1.5 py-0.5 border border-[#E3EAE4] rounded bg-[#F8FAF7] shrink-0">
          {shortcut}
        </span>
      </button>

      {/* Mobile compact search trigger */}
      <button
        type="button"
        onClick={onClick}
        aria-label="Open quick search"
        className="md:hidden w-10 h-10 rounded-lg border border-[#E3EAE4] bg-white flex items-center justify-center text-[#17231C] hover:border-[#14532D] transition-colors shrink-0 cursor-pointer"
      >
        <Search className="w-4 h-4" />
      </button>
    </>
  );
};

export const QuickSearchPalette: React.FC<QuickSearchPaletteProps> = ({
  open,
  onClose,
  items,
  placeholder = 'Search rankings, problem status, suggestions, places...',
  scopeLabel = 'Green Campus',
  quickFilters = [],
}) => {
  const [query, setQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState<string>('All');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const availableGroups = useMemo(() => {
    const seen = new Set<string>();
    items.forEach((item) => seen.add(item.group));
    const ordered = Array.from(seen);
    if (quickFilters.length > 0) {
      return ['All', ...quickFilters.filter((g) => seen.has(g))];
    }
    return ['All', ...ordered];
  }, [items, quickFilters]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    return items
      .filter((item) => {
        if (activeGroup !== 'All' && item.group !== activeGroup) return false;
        if (tokens.length === 0) return true;
        const haystack = `${item.title} ${item.subtitle || ''} ${item.group} ${item.keywords || ''} ${item.trailing || ''}`.toLowerCase();
        return tokens.every((t) => haystack.includes(t));
      })
      .slice(0, q ? 40 : 28);
  }, [items, query, activeGroup]);

  const groupedEntries = useMemo(() => {
    const groups: Array<{ name: string; items: Array<{ item: QuickSearchItem; flatIndex: number }> }> = [];
    const byName = new Map<string, Array<{ item: QuickSearchItem; flatIndex: number }>>();
    filteredItems.forEach((item, flatIndex) => {
      let bucket = byName.get(item.group);
      if (!bucket) {
        bucket = [];
        byName.set(item.group, bucket);
        groups.push({ name: item.group, items: bucket });
      }
      bucket.push({ item, flatIndex });
    });
    return groups;
  }, [filteredItems]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveGroup('All');
    setActiveIndex(0);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, activeGroup]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length === 0 ? 0 : (prev + 1) % filteredItems.length,
        );
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length === 0
            ? 0
            : (prev - 1 + filteredItems.length) % filteredItems.length,
        );
        return;
      }
      if (e.key === 'Enter' && filteredItems[activeIndex]) {
        e.preventDefault();
        const chosen = filteredItems[activeIndex];
        onClose();
        chosen.action();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filteredItems, activeIndex, onClose]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector(`[data-search-idx="${activeIndex}"]`);
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, open]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[8vh] sm:pt-[12vh] px-3 sm:px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Quick search"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#17231C]/45 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.985 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-2xl bg-white border border-[#CBD7CE] rounded-2xl shadow-[0_24px_60px_rgba(23,35,28,0.18)] overflow-hidden flex flex-col max-h-[78vh]"
          >
            {/* Input row */}
            <div className="flex items-center gap-3 px-4 sm:px-5 h-14 border-b border-[#E3EAE4] shrink-0">
              <Search className="w-4 h-4 text-[#14532D] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={placeholder}
                className="flex-1 h-full bg-transparent text-sm sm:text-[15px] text-[#17231C] placeholder:text-[#718078] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search query"
                  className="text-xs font-medium text-[#526059] hover:text-[#17231C] px-2 py-1 rounded-md hover:bg-[#F3F6F3] transition-colors cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close quick search"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#526059] hover:text-[#17231C] hover:bg-[#F3F6F3] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Interactive category filter controls */}
            {availableGroups.length > 2 && (
              <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-[#E3EAE4] bg-[#F8FAF7] overflow-x-auto shrink-0">
                {availableGroups.map((group) => {
                  const isActive = activeGroup === group;
                  return (
                    <button
                      key={group}
                      type="button"
                      onClick={() => setActiveGroup(group)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-[#14532D] text-white'
                          : 'text-[#526059] hover:text-[#17231C] hover:bg-[#EEF4EF]'
                      }`}
                    >
                      {group}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Results list */}
            <div ref={listRef} className="flex-1 overflow-y-auto py-2 px-2 sm:px-3">
              {groupedEntries.length === 0 ? (
                <div className="py-12 px-4 text-center space-y-2">
                  <p className="text-sm font-medium text-[#17231C]">
                    No matches found for &ldquo;{query}&rdquo;
                  </p>
                  <p className="text-xs text-[#526059]">
                    Try searching for rankings, pending, resolved, water, canteen, or a report ID.
                  </p>
                  {activeGroup !== 'All' && (
                    <button
                      type="button"
                      onClick={() => setActiveGroup('All')}
                      className="mt-2 inline-flex items-center px-3 py-1.5 text-xs font-semibold text-[#14532D] bg-[#EEF4EF] rounded-md hover:bg-[#E3EAE4] transition-colors cursor-pointer"
                    >
                      Search all sections
                    </button>
                  )}
                </div>
              ) : (
                groupedEntries.map((section) => (
                  <div key={section.name} className="mb-3 last:mb-1">
                    <div className="px-3 pt-2 pb-1.5 text-[11px] font-semibold text-[#718078]">
                      {section.name}
                    </div>
                    <div className="space-y-0.5">
                      {section.items.map(({ item, flatIndex }) => {
                        const Icon = item.icon;
                        const isSelected = flatIndex === activeIndex;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            data-search-idx={flatIndex}
                            onMouseEnter={() => setActiveIndex(flatIndex)}
                            onClick={() => {
                              onClose();
                              item.action();
                            }}
                            className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 transition-colors duration-150 cursor-pointer ${
                              isSelected ? 'bg-[#EEF4EF] text-[#17231C]' : 'hover:bg-[#F8FAF7]'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span
                                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                  isSelected
                                    ? 'bg-[#14532D] text-white'
                                    : 'bg-[#F3F6F3] text-[#14532D]'
                                }`}
                              >
                                <Icon className="w-4 h-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-semibold text-[#17231C] truncate">
                                  {item.title}
                                </div>
                                {item.subtitle && (
                                  <div className="text-xs text-[#526059] truncate tabular-nums">
                                    {item.subtitle}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {item.trailing && (
                                <span
                                  className={`text-xs font-semibold tabular-nums whitespace-nowrap ${
                                    TONE_CLASS[item.trailingTone || 'muted']
                                  }`}
                                >
                                  {item.trailing}
                                </span>
                              )}
                              {isSelected && (
                                <CornerDownLeft className="w-3.5 h-3.5 text-[#14532D]" />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer hints */}
            <div className="px-4 sm:px-5 py-2.5 border-t border-[#E3EAE4] bg-[#F8FAF7] flex items-center justify-between gap-3 text-[11px] text-[#526059] shrink-0">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <kbd className="font-mono px-1.5 py-0.5 bg-white border border-[#E3EAE4] rounded text-[10px]">
                    ↑↓
                  </kbd>
                  Move
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="font-mono px-1.5 py-0.5 bg-white border border-[#E3EAE4] rounded text-[10px]">
                    ↵
                  </kbd>
                  Open
                </span>
                <span className="hidden sm:inline-flex items-center gap-1">
                  <kbd className="font-mono px-1.5 py-0.5 bg-white border border-[#E3EAE4] rounded text-[10px]">
                    Esc
                  </kbd>
                  Close
                </span>
              </div>
              <span className="truncate font-medium text-[#14532D]">{scopeLabel}</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
