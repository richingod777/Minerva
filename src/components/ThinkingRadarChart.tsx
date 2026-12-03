import React, { useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

export interface RadarHCDataPoint {
  hcName: string;
  tag: string;
  pre: number;
  post: number;
  delta: number;
}

interface ThinkingRadarChartProps {
  data: RadarHCDataPoint[];
  title?: string;
  subtitle?: string;
  contextNote?: string;
}

type RadarViewMode = 'overlay' | 'pre' | 'post';

export const ThinkingRadarChart: React.FC<ThinkingRadarChartProps> = ({
  data,
  title = '七大思考習慣（HCs）前後測對比雷達圖',
  subtitle = '1 分缺乏知識 · 3 分提示下應用 · 5 分創新遷移',
  contextNote,
}) => {
  const [viewMode, setViewMode] = useState<RadarViewMode>('overlay');

  const summary = useMemo(() => {
    if (data.length === 0) {
      return {
        avgPre: 1,
        avgPost: 1,
        avgDelta: 0,
        growthPct: 0,
        topImproved: [] as RadarHCDataPoint[],
        nextFocus: null as RadarHCDataPoint | null,
      };
    }

    const avgPre = data.reduce((acc, r) => acc + r.pre, 0) / data.length;
    const avgPost = data.reduce((acc, r) => acc + r.post, 0) / data.length;
    const avgDelta = avgPost - avgPre;
    const growthPct = avgPre > 0 ? Math.round((avgDelta / avgPre) * 100) : 0;

    const sortedByDelta = [...data].sort((a, b) => b.delta - a.delta);
    const topImproved = sortedByDelta.filter((d) => d.delta > 0).slice(0, 2);
    const sortedByPostAsc = [...data].sort((a, b) => a.post - b.post);
    const nextFocus = sortedByPostAsc[0] || null;

    return {
      avgPre,
      avgPost,
      avgDelta,
      growthPct,
      topImproved,
      nextFocus,
    };
  }, [data]);

  const growthNarrative = useMemo(() => {
    if (summary.avgDelta > 0.05) {
      const topText =
        summary.topImproved.length > 0
          ? `進步最顯著為「${summary.topImproved
              .map((item) => `${item.hcName} (+${item.delta.toFixed(1)} 分)`)
              .join('、')}」。`
          : '';
      const focusText =
        summary.nextFocus && summary.nextFocus.post < 4
          ? `接下來可多練習「${summary.nextFocus.hcName} (${summary.nextFocus.tag})」讓能力更均衡。`
          : '七項思考習慣整體均衡發展，建議挑戰高難度跨域遷移任務。';
      return `整體思考力較前測提升 +${summary.avgDelta.toFixed(1)} 分（成長幅度 ${
        summary.growthPct > 0 ? `+${summary.growthPct}%` : `${summary.growthPct}%`
      }），${topText}${focusText}`;
    }

    if (summary.avgDelta < -0.05) {
      return `目前後測平均為 ${summary.avgPost.toFixed(1)} 分（前測 ${summary.avgPre.toFixed(
        1
      )} 分），顯示在嚴謹 Rubric 檢核下仍有調整空間；可優先檢視「${
        summary.nextFocus?.hcName || '核心思考習慣'
      }」的證據引用是否完整。`;
    }

    return `目前前測基準與目前精通度重疊（平均 ${summary.avgPre.toFixed(
      1
    )} / 5.0 分）；完成任務精靈 AI 評量、M3 口語答辯或後測挑戰後，金色後測多邊形將即時擴張以呈現思考力進步幅度。`;
  }, [summary]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-xl font-bold text-[#0D1B2A]">{title}</h3>
          <p className="mt-0.5 text-xs text-[#526071]">{subtitle}</p>
        </div>

        {/* Overlay Mode Controls */}
        <div
          className="inline-flex items-center gap-1 rounded-lg bg-[#ECE8DD] p-1"
          role="group"
          aria-label="雷達圖顯示模式切換"
        >
          {(
            [
              { id: 'overlay', label: '疊加對比' },
              { id: 'pre', label: '僅前測' },
              { id: 'post', label: '僅後測' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setViewMode(item.id)}
              className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                viewMode === item.id
                  ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                  : 'text-[#3B4A5A] hover:text-[#0D1B2A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="50%" outerRadius="72%" data={data}>
            <PolarGrid stroke="#D8D2C3" />
            <PolarAngleAxis
              dataKey="hcName"
              tick={{ fill: '#162230', fontSize: 13, fontWeight: 500 }}
            />
            <PolarRadiusAxis
              angle={90}
              domain={[0, 5]}
              tickCount={6}
              tick={{ fill: '#526071', fontSize: 11 }}
            />
            {(viewMode === 'overlay' || viewMode === 'pre') && (
              <Radar
                name="前測基準"
                dataKey="pre"
                stroke="#4B6584"
                strokeWidth={2}
                strokeDasharray="5 4"
                fill="#4B6584"
                fillOpacity={viewMode === 'pre' ? 0.28 : 0.14}
              />
            )}
            {(viewMode === 'overlay' || viewMode === 'post') && (
              <Radar
                name="後測／目前精通度"
                dataKey="post"
                stroke="#C49A3D"
                strokeWidth={2.5}
                fill="#C49A3D"
                fillOpacity={0.28}
              />
            )}
            <Tooltip
              formatter={(value, name) => [`${Number(value ?? 0).toFixed(1)} / 5.0 分`, String(name ?? '')]}
              labelFormatter={(label) => {
                const hit = data.find((d) => d.hcName === label);
                if (!hit) return String(label);
                const sign = hit.delta > 0 ? `+${hit.delta.toFixed(1)}` : hit.delta.toFixed(1);
                return `${hit.hcName} (${hit.tag}) · 成長 ${sign} 分`;
              }}
              contentStyle={{
                backgroundColor: '#0D1B2A',
                borderColor: '#C49A3D',
                color: '#F7F5EE',
                borderRadius: '8px',
                fontSize: '12px',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '13px', paddingTop: '8px' }} />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Growth Magnitude Narrative Summary */}
      <div className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-[#0D1B2A]">
            <TrendingUp className="h-4 w-4 text-[#C49A3D]" />
            <span>思考力成長幅度摘要</span>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
            <span className="text-[#4B6584]">前測 {summary.avgPre.toFixed(1)}</span>
            <span aria-hidden="true" className="text-[#94A3B8]">
              →
            </span>
            <span className="font-bold text-[#0D1B2A]">後測 {summary.avgPost.toFixed(1)}</span>
            <span
              className={`font-bold ${
                summary.avgDelta > 0
                  ? 'text-[#1E6B4B]'
                  : summary.avgDelta < 0
                  ? 'text-[#A63A3A]'
                  : 'text-[#526071]'
              }`}
            >
              ({summary.avgDelta > 0 ? `+${summary.avgDelta.toFixed(1)}` : summary.avgDelta.toFixed(1)} 分)
            </span>
          </div>
        </div>
        <p className="text-sm leading-relaxed text-[#3B4A5A]">{growthNarrative}</p>
        {contextNote && <p className="text-xs text-[#526071]">{contextNote}</p>}
      </div>
    </div>
  );
};
