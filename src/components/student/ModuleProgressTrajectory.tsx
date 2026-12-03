import React, { useMemo, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type { ModuleId, StudentRecord } from '../../types/minerva';

interface ModuleProgressTrajectoryProps {
  student: StudentRecord;
  onSelectModuleShortcut: (mod: ModuleId) => void;
}

interface ModuleNodeMeta {
  id: ModuleId;
  stepNumber: string;
  name: string;
  shortTitle: string;
  hcsLabel: string;
  focusDesc: string;
  cx: number;
  cy: number;
}

const MODULE_NODES: ModuleNodeMeta[] = [
  {
    id: 'M1',
    stepNumber: '01',
    name: 'M1 實證分析',
    shortTitle: '實證分析',
    hcsLabel: '#rightproblem · #plausibility',
    focusDesc: '區辨表面問題與根源假設，並依據知識卡與資料表檢驗主張合理性。',
    cx: 120,
    cy: 128,
  },
  {
    id: 'M2',
    stepNumber: '02',
    name: 'M2 複雜系統',
    shortTitle: '複雜系統',
    hcsLabel: '#breakitdown · #powerdynamics',
    focusDesc: '依 MECE 原則拆解系統結構，並剖析多方利害關係人的權力互動與抓包思辨。',
    cx: 335,
    cy: 84,
  },
  {
    id: 'M3',
    stepNumber: '03',
    name: 'M3 多元模式溝通',
    shortTitle: '多元溝通',
    hcsLabel: '口語答辯 · 邏輯說服與圖文呈現',
    focusDesc: '向石博士進行口語答辯與兩輪深度追問，將地科證據轉化為清晰論證。',
    cx: 550,
    cy: 128,
  },
  {
    id: 'M4',
    stepNumber: '04',
    name: 'M4 理論分析／解決',
    shortTitle: '問題解決',
    hcsLabel: '#gapanalysis · #constraints',
    focusDesc: '盤點資料缺口與實體／法規邊界限制，提出負責任的跨域解方與遷移反思。',
    cx: 760,
    cy: 84,
  },
];

type NodeStatus = 'completed' | 'in_progress' | 'pending';

interface ComputedModuleState extends ModuleNodeMeta {
  status: NodeStatus;
  artifactCount: number;
  evidenceSummary: string;
}

export const ModuleProgressTrajectory: React.FC<ModuleProgressTrajectoryProps> = ({
  student,
  onSelectModuleShortcut,
}) => {
  const computedModules = useMemo<ComputedModuleState[]>(() => {
    const taskKeys = Object.keys(student.taskCardAnswers);
    const evalKeys = Object.keys(student.evaluations);

    return MODULE_NODES.map((node) => {
      let artifactCount = 0;
      let evidenceSummary = '';

      if (node.id === 'M1') {
        const cards = taskKeys.filter(
          (k) =>
            (k.includes(':rightproblem') || k.includes(':plausibility') || k.includes('-m1:')) &&
            Object.values(student.taskCardAnswers[k] || {}).some((v) => v.trim().length > 0)
        ).length;
        const evals = evalKeys.filter((k) => k.endsWith(':rightproblem') || k.endsWith(':plausibility')).length;
        artifactCount = cards + evals;
        evidenceSummary = `已填寫 ${cards} 張核心任務卡 · 已完成 ${evals} 次 Rubric 評量`;
      } else if (node.id === 'M2') {
        const cards = taskKeys.filter(
          (k) =>
            (k.includes(':breakitdown') || k.includes(':powerdynamics') || k.includes('-m2:')) &&
            Object.values(student.taskCardAnswers[k] || {}).some((v) => v.trim().length > 0)
        ).length;
        const havrutaCount = Object.values(student.havrutaTurns).reduce((acc, arr) => acc + arr.length, 0);
        const catchCount = student.catchAttempts.length;
        artifactCount = cards + (havrutaCount > 0 ? 1 : 0) + catchCount;
        evidenceSummary = `任務卡 ${cards} 張 · 哈柏露塔對話 ${havrutaCount} 則 · 抓包挑戰 ${catchCount} 次`;
      } else if (node.id === 'M3') {
        const oralCount = student.oralDefenses.length;
        artifactCount = oralCount;
        evidenceSummary =
          oralCount > 0
            ? `已完成 ${oralCount} 場石博士口語答辯演練`
            : '尚未提交 M3 口語答辯紀錄（支援語音轉文字）';
      } else {
        const cards = taskKeys.filter(
          (k) =>
            (k.includes(':gapanalysis') || k.includes(':constraints') || k.includes('-m4:')) &&
            Object.values(student.taskCardAnswers[k] || {}).some((v) => v.trim().length > 0)
        ).length;
        const transferCount = Object.keys(student.transferResponses).length;
        const reflectionCount = student.reflections.length;
        artifactCount = cards + transferCount + reflectionCount;
        evidenceSummary = `任務卡 ${cards} 張 · 遷移挑戰 ${transferCount} 份 · 人機反思 ${reflectionCount} 則`;
      }

      const isDone = student.completedModules.includes(node.id);
      const status: NodeStatus = isDone
        ? 'completed'
        : artifactCount > 0
        ? 'in_progress'
        : 'pending';

      return {
        ...node,
        status,
        artifactCount,
        evidenceSummary,
      };
    });
  }, [student]);

  const completedCount = computedModules.filter((m) => m.status === 'completed').length;

  const defaultSelectedId: ModuleId = useMemo(() => {
    const firstActive = computedModules.find((m) => m.status !== 'completed');
    return firstActive ? firstActive.id : 'M4';
  }, [computedModules]);

  const [selectedId, setSelectedId] = useState<ModuleId>(defaultSelectedId);
  const selectedModule =
    computedModules.find((m) => m.id === selectedId) || computedModules[0];

  // Determine furthest reached index (for gold progress segment)
  const furthestReachedIdx = useMemo(() => {
    let idx = 0;
    computedModules.forEach((m, i) => {
      if (m.status === 'completed' || m.status === 'in_progress') {
        idx = Math.max(idx, i);
      }
    });
    return idx;
  }, [computedModules]);

  const segmentPaths = useMemo(
    () =>
      computedModules.slice(0, -1).map((from, i) => {
        const to = computedModules[i + 1];
        const midX = (from.cx + to.cx) / 2;
        const d = `M ${from.cx} ${from.cy} C ${midX} ${from.cy}, ${midX} ${to.cy}, ${to.cx} ${to.cy}`;
        const reached =
          from.status === 'completed' ||
          (i < furthestReachedIdx && (from.status === 'in_progress' || to.status !== 'pending'));
        return { id: `${from.id}-${to.id}`, d, reached };
      }),
    [computedModules, furthestReachedIdx]
  );

  return (
    <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h3 className="font-serif text-xl font-bold text-[#0D1B2A]">
            跨領域思考訓練 · 模組進度軌跡圖（M1–M4）
          </h3>
          <p className="mt-1 text-sm text-[#526071]">
            點擊軌跡節點查看各階段練習紀錄，並可直接跳轉至對應任務實作區
          </p>
        </div>
        <div className="text-sm font-mono font-semibold text-[#967121] tabular-nums">
          已完成 {completedCount} / {computedModules.length} 模組
        </div>
      </div>

      {/* Interactive SVG Node Trajectory Map */}
      <div className="overflow-x-auto rounded-xl border border-[#ECE8DD] bg-[#F7F5EE] p-3 sm:p-5">
        <svg
          viewBox="0 0 880 215"
          className="w-full min-w-[600px] h-auto select-none"
          role="img"
          aria-label="M1 至 M4 跨領域思考訓練模組進度軌跡圖"
        >
          {/* #selflearning Continuous Cross-Module Arc */}
          <path
            d="M 120 52 Q 440 10 760 52"
            fill="none"
            stroke="#C49A3D"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            opacity="0.7"
          />
          <rect x="330" y="14" width="220" height="22" rx="4" fill="#F7F5EE" />
          <text
            x="440"
            y="29"
            textAnchor="middle"
            fill="#967121"
            fontSize="11.5"
            fontWeight="600"
            fontFamily="ui-monospace, SFMono-Regular, monospace"
          >
            #selflearning 自主學習貫穿全程
          </text>

          {/* Connecting Bezier Tracks */}
          {segmentPaths.map((seg) => (
            <g key={seg.id}>
              <path
                d={seg.d}
                fill="none"
                stroke="#D8D2C3"
                strokeWidth="5"
                strokeLinecap="round"
              />
              {seg.reached && (
                <path
                  d={seg.d}
                  fill="none"
                  stroke="#C49A3D"
                  strokeWidth="5"
                  strokeLinecap="round"
                  className="transition-all duration-300"
                />
              )}
            </g>
          ))}

          {/* Interactive Module Nodes */}
          {computedModules.map((node) => {
            const isSelected = selectedModule.id === node.id;
            const isCompleted = node.status === 'completed';
            const isInProgress = node.status === 'in_progress';

            const circleFill = isCompleted
              ? '#0D1B2A'
              : isInProgress
              ? '#FFFFFF'
              : '#F7F5EE';
            const circleStroke = isSelected
              ? '#C49A3D'
              : isCompleted
              ? '#C49A3D'
              : isInProgress
              ? '#0D1B2A'
              : '#94A3B8';

            return (
              <g
                key={node.id}
                transform={`translate(${node.cx}, ${node.cy})`}
                role="button"
                tabIndex={0}
                aria-label={`${node.name}，狀態：${
                  isCompleted ? '已完成' : isInProgress ? '進行中' : '尚未開始'
                }`}
                aria-pressed={isSelected}
                onClick={() => setSelectedId(node.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedId(node.id);
                  }
                }}
                className="cursor-pointer focus:outline-none"
              >
                {/* Selection Outer Halo */}
                {isSelected && (
                  <circle
                    r="35"
                    fill="none"
                    stroke="#C49A3D"
                    strokeWidth="2"
                    strokeDasharray="3 3"
                  />
                )}

                {/* Main Node Circle */}
                <circle
                  r="27"
                  fill={circleFill}
                  stroke={circleStroke}
                  strokeWidth={isSelected ? 3.5 : 2.5}
                />

                {/* Node Center Label / Check */}
                {isCompleted ? (
                  <>
                    <text
                      y="-2"
                      textAnchor="middle"
                      fill="#C49A3D"
                      fontSize="12"
                      fontWeight="700"
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                    >
                      {node.id}
                    </text>
                    <text
                      y="13"
                      textAnchor="middle"
                      fill="#F7F5EE"
                      fontSize="11"
                      fontWeight="600"
                    >
                      完成
                    </text>
                  </>
                ) : (
                  <>
                    <text
                      y="4"
                      textAnchor="middle"
                      fill={isInProgress ? '#0D1B2A' : '#526071'}
                      fontSize="14"
                      fontWeight="700"
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                    >
                      {node.id}
                    </text>
                  </>
                )}

                {/* Title & Status Below Node */}
                <text
                  y="48"
                  textAnchor="middle"
                  fill="#0D1B2A"
                  fontSize="13.5"
                  fontWeight="700"
                >
                  {node.shortTitle}
                </text>
                <text
                  y="66"
                  textAnchor="middle"
                  fill={
                    isCompleted
                      ? '#1E6B4B'
                      : isInProgress
                      ? '#967121'
                      : '#64748B'
                  }
                  fontSize="11.5"
                  fontWeight="600"
                >
                  {isCompleted ? '● 已完成' : isInProgress ? '◐ 進行中' : '○ 待展開'}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Node Detail Deck */}
      <div className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#967121]">
            <span>步驟 {selectedModule.stepNumber}</span>
            <span aria-hidden="true">·</span>
            <span>{selectedModule.hcsLabel}</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                selectedModule.status === 'completed'
                  ? 'text-[#1E6B4B] font-semibold'
                  : selectedModule.status === 'in_progress'
                  ? 'text-[#967121] font-semibold'
                  : 'text-[#526071]'
              }
            >
              {selectedModule.status === 'completed'
                ? '已完成模組'
                : selectedModule.status === 'in_progress'
                ? '進行中'
                : '尚未展開'}
            </span>
          </div>
          <h4 className="font-serif text-lg font-bold text-[#0D1B2A]">{selectedModule.name}</h4>
          <p className="text-sm text-[#3B4A5A]">{selectedModule.focusDesc}</p>
          <p className="text-xs font-mono text-[#526071] tabular-nums">
            學習軌跡統計：{selectedModule.evidenceSummary}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSelectModuleShortcut(selectedModule.id)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0D1B2A] px-5 py-2.5 text-sm font-semibold text-[#F7F5EE] hover:bg-[#13263B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {selectedModule.status === 'completed' && <Check className="h-4 w-4 text-[#C49A3D]" />}
          <span>前往 {selectedModule.id} 任務區</span>
          <ArrowRight className="h-4 w-4 text-[#C49A3D]" />
        </button>
      </div>
    </section>
  );
};
