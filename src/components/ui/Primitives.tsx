import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Droplets,
  Leaf,
  Loader2,
  Sprout,
  Trash2,
  Wind,
  Zap,
} from 'lucide-react';
import type { IssueCategoryName, IssuePriority, IssueStatus } from '../../types';

export const BrandMark: React.FC<{ className?: string }> = ({ className = 'text-xl' }) => (
  <span className={`inline-flex items-center gap-2.5 font-extrabold tracking-[-0.03em] text-[#17231C] whitespace-nowrap shrink-0 leading-none ${className}`}>
    <span className="w-9 h-9 rounded-lg bg-[#14532D] text-white flex items-center justify-center shrink-0">
      <Leaf className="w-5 h-5" strokeWidth={2.4} />
    </span>
    <span>Green Campus</span>
  </span>
);

export const CategoryIcon: React.FC<{ category: IssueCategoryName; className?: string }> = ({
  category,
  className = 'w-4 h-4',
}) => {
  switch (category) {
    case 'Water Leakage':
      return <Droplets className={className} />;
    case 'Electricity Wastage':
      return <Zap className={className} />;
    case 'Waste Management':
      return <Trash2 className={className} />;
    case 'Poor Green Space Maintenance':
      return <Sprout className={className} />;
    case 'Environmental Pollution':
      return <Wind className={className} />;
    default:
      return <AlertCircle className={className} />;
  }
};

export const StatusLabel: React.FC<{ status: IssueStatus }> = ({ status }) => {
  if (status === 'Resolved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14532D] whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
        Resolved
      </span>
    );
  }
  if (status === 'In Progress') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5132] whitespace-nowrap shrink-0">
        <Loader2 className="w-3.5 h-3.5 text-[#0D9488]" />
        In Progress
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#92400E] whitespace-nowrap shrink-0">
      <Clock className="w-3.5 h-3.5 text-[#D97706]" />
      Pending
    </span>
  );
};

export const PriorityLabel: React.FC<{ priority: IssuePriority }> = ({ priority }) => {
  const colorMap: Record<IssuePriority, string> = {
    Low: 'text-[#526059]',
    Medium: 'text-[#14532D]',
    High: 'text-[#B45309]',
    Urgent: 'text-[#B91C1C]',
  };
  return (
    <span className={`text-xs font-semibold whitespace-nowrap shrink-0 ${colorMap[priority]}`}>
      {priority}
    </span>
  );
};

export const AnimatedCounter: React.FC<{ value: number; durationMs?: number; suffix?: string }> = ({
  value,
  durationMs = 550,
  suffix = '',
}) => {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const from = 0;
    const to = value;
    let rafId = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (progress < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return (
    <span className="tabular-nums">
      {display.toLocaleString()}
      {suffix}
    </span>
  );
};

export const ResilientImage: React.FC<{
  src: string | null;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fallbackIcon?: React.ReactNode;
}> = ({ src, alt, className = '', fallbackTitle, fallbackIcon }) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EEF4EF] via-[#F4F8F4] to-[#E2ECE4] text-[#14532D] p-6 ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="w-12 h-12 rounded-xl bg-white/90 border border-[#CBD7CE] flex items-center justify-center mb-2">
          {fallbackIcon || <Leaf className="w-6 h-6" />}
        </div>
        {fallbackTitle && (
          <span className="text-xs font-semibold text-[#14532D] text-center">{fallbackTitle}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const ToastBanner: React.FC<{
  type: 'success' | 'error';
  message: string;
  onDismiss: () => void;
}> = ({ type, message, onDismiss }) => (
  <div
    role="status"
    className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl px-4 py-3 border shadow-lg flex items-start gap-3 text-sm ${
      type === 'success'
        ? 'bg-[#FFFFFF] border-[#10B981]/40 text-[#17231C]'
        : 'bg-[#FFFFFF] border-[#DC2626]/30 text-[#991B1B]'
    }`}
  >
    {type === 'success' ? (
      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
    ) : (
      <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
    )}
    <span className="flex-1 leading-snug">{message}</span>
    <button
      type="button"
      onClick={onDismiss}
      className="text-xs font-medium text-[#526059] hover:text-[#17231C] cursor-pointer"
    >
      Close
    </button>
  </div>
);

export const formatDateShort = (value: unknown): string => {
  if (!value) return 'Just now';
  try {
    if (typeof value === 'string') {
      return new Date(value).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
    if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
      return (value as { toDate: () => Date }).toDate().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
    return '—';
  } catch {
    return '—';
  }
};

export const formatDateTime = (value: unknown): string => {
  if (!value) return 'Pending timestamp';
  try {
    const d =
      typeof value === 'string'
        ? new Date(value)
        : typeof value === 'object' && value !== null && 'toDate' in value
          ? (value as { toDate: () => Date }).toDate()
          : null;
    if (!d) return '—';
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
};
