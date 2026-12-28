import React, { useMemo, useState } from 'react';
import {
  Droplets,
  HardHat,
  Loader2,
  Plus,
  Volume2,
  Wind,
  Zap,
} from 'lucide-react';
import {
  CAMPUS_REDUCTION_SUGGESTIONS,
  type ReductionTopic,
} from '../constants';
import type { TipCategoryName } from '../types';

const topicIcon = (topic: ReductionTopic) => {
  switch (topic) {
    case 'Water Wastage':
      return <Droplets className="w-4 h-4 text-[#0F766E]" />;
    case 'Electricity Wastage':
      return <Zap className="w-4 h-4 text-[#B45309]" />;
    case 'Construction Pollution':
      return <HardHat className="w-4 h-4 text-[#9A3412]" />;
    case 'Environmental Pollution':
      return <Wind className="w-4 h-4 text-[#14532D]" />;
    case 'Other Pollutions':
      return <Volume2 className="w-4 h-4 text-[#4338CA]" />;
  }
};

interface ReductionSuggestionsSectionProps {
  id?: string;
  heading?: string;
  subheading?: string;
  isAdminMode?: boolean;
  publishingKey?: string | null;
  onPublish?: (
    key: string,
    title: string,
    detail: string,
    tipCategory: TipCategoryName,
    topic: ReductionTopic,
  ) => void;
}

export const ReductionSuggestionsSection: React.FC<ReductionSuggestionsSectionProps> = ({
  id,
  heading = 'Campus Wastage & Pollution Reduction Guide',
  subheading = 'Actionable steps to cut water wastage, electricity loss, construction dust, environmental pollution, and noise, plastic, e-waste, and light pollution.',
  isAdminMode = false,
  publishingKey = null,
  onPublish,
}) => {
  const [guideFilter, setGuideFilter] = useState<'All' | ReductionTopic>('All');

  const filteredGuides = useMemo(
    () =>
      guideFilter === 'All'
        ? CAMPUS_REDUCTION_SUGGESTIONS
        : CAMPUS_REDUCTION_SUGGESTIONS.filter((g) => g.topic === guideFilter),
    [guideFilter],
  );

  return (
    <section id={id} className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-lg sm:text-xl font-bold text-[#17231C]">{heading}</h3>
        <p className="text-sm text-[#526059] max-w-3xl">{subheading}</p>
      </div>

      <div className="flex items-center gap-1.5 p-1 bg-[#EEF4EF] rounded-xl overflow-x-auto">
        {(['All', ...CAMPUS_REDUCTION_SUGGESTIONS.map((g) => g.topic)] as const).map((topic) => (
          <button
            key={topic}
            type="button"
            onClick={() => setGuideFilter(topic)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              guideFilter === topic
                ? 'bg-white text-[#14532D] shadow-xs'
                : 'text-[#526059] hover:text-[#17231C]'
            }`}
          >
            {topic}
          </button>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {filteredGuides.map((group) => (
          <div
            key={group.topic}
            className="bg-white border border-[#E3EAE4] rounded-2xl p-5 space-y-4 flex flex-col"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-sm font-bold text-[#17231C]">
                  {topicIcon(group.topic)}
                  {group.topic}
                </div>
                <p className="text-xs text-[#526059]">{group.summary}</p>
              </div>
              <span className="text-[11px] font-semibold text-[#14532D] whitespace-nowrap shrink-0">
                {group.actions.length} actions
              </span>
            </div>

            <ul className="space-y-3 divide-y divide-[#F0F4F1]">
              {group.actions.map((act) => {
                const key = `${group.topic}-${act.title}`;
                const isPublishing = publishingKey === key;
                return (
                  <li key={key} className="pt-3 first:pt-0 space-y-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="text-sm font-semibold text-[#17231C] leading-snug">
                        {act.title}
                      </div>
                      {isAdminMode && onPublish && (
                        <button
                          type="button"
                          disabled={isPublishing}
                          onClick={() =>
                            onPublish(key, act.title, act.detail, group.tipCategory, group.topic)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#14532D] bg-[#EEF4EF] border border-[#CBD7CE] rounded-md hover:bg-[#E1ECE3] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                        >
                          {isPublishing ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Plus className="w-3 h-3" />
                          )}
                          Publish
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-[#526059] leading-relaxed">{act.detail}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
};
