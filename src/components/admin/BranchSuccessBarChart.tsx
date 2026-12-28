import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { BranchReportStatRow } from '../../utils/reportRankings';

interface BranchSuccessBarChartProps {
  data: BranchReportStatRow[];
  title?: string;
  subtitle?: string;
  heightClass?: string;
  showOpenSeries?: boolean;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: BranchReportStatRow }>;
}

const BranchTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  return (
    <div className="bg-white border border-[#CBD7CE] rounded-xl shadow-md px-3.5 py-2.5 text-xs space-y-1 min-w-[175px]">
      <div className="flex items-center justify-between gap-3 pb-1 border-b border-[#E3EAE4]">
        <span className="font-bold text-[#17231C]">{row.branch}</span>
        <span className="font-mono font-semibold text-[#14532D]">Rank #{row.rank}</span>
      </div>
      <div className="flex justify-between gap-3">
        <span className="text-[#526059]">Successful (Solved)</span>
        <span className="font-mono font-bold text-[#14532D] tabular-nums">{row.validSolved}</span>
      </div>
      <div className="flex justify-between gap-3">
        <span className="text-[#526059]">Valid Open</span>
        <span className="font-mono text-[#0F766E] tabular-nums">{row.validOpen}</span>
      </div>
      <div className="flex justify-between gap-3">
        <span className="text-[#526059]">Total Valid Reports</span>
        <span className="font-mono text-[#17231C] tabular-nums">{row.validTotal}</span>
      </div>
      <div className="flex justify-between gap-3">
        <span className="text-[#526059]">Success Rate</span>
        <span className="font-mono font-semibold text-[#10B981] tabular-nums">{row.successRate}%</span>
      </div>
      {row.fakeCount > 0 && (
        <div className="flex justify-between gap-3 pt-1 border-t border-[#F3F6F3] text-[#B91C1C]">
          <span>Fake Excluded</span>
          <span className="font-mono tabular-nums">{row.fakeCount}</span>
        </div>
      )}
    </div>
  );
};

export const BranchSuccessBarChart: React.FC<BranchSuccessBarChartProps> = ({
  data,
  title = 'Successful Reports by Branch',
  subtitle = 'Confirmed fake reports are excluded. Sorted by valid solved reports.',
  heightClass = 'h-72',
  showOpenSeries = true,
}) => {
  const hasAny = data.some((d) => d.validTotal > 0 || d.fakeCount > 0);

  return (
    <div className="bg-white border border-[#E3EAE4] rounded-2xl p-6">
      <div className="mb-4">
        <h3 className="text-base font-semibold text-[#17231C]">{title}</h3>
        <p className="text-xs text-[#526059]">{subtitle}</p>
      </div>
      {!hasAny ? (
        <div className={`${heightClass} flex items-center justify-center text-sm text-[#526059]`}>
          No branch reports recorded yet.
        </div>
      ) : (
        <div className={heightClass}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE4" vertical={false} />
              <XAxis
                dataKey="branch"
                tick={{ fontSize: 11, fill: '#526059' }}
                axisLine={false}
                tickLine={false}
                interval={0}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 12, fill: '#526059' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<BranchTooltip />} cursor={{ fill: '#F3F6F3' }} />
              {showOpenSeries && (
                <Legend
                  wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
                  iconType="circle"
                  iconSize={8}
                />
              )}
              <Bar
                dataKey="validSolved"
                name="Successful (Valid & Solved)"
                fill="#14532D"
                radius={[6, 6, 0, 0]}
                maxBarSize={showOpenSeries ? 28 : 44}
              />
              {showOpenSeries && (
                <Bar
                  dataKey="validOpen"
                  name="Valid Open (Pending / In Progress)"
                  fill="#6EE7B7"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
