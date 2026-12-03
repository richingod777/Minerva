import React from 'react';
import { Award, Download, Trash2 } from 'lucide-react';
import { ThinkingRadarChart } from '../ThinkingRadarChart';
import { ModuleProgressTrajectory } from './ModuleProgressTrajectory';
import type { FontScale, HCConfig, ModuleId, StudentRecord } from '../../types/minerva';

interface StudentPassportProps {
  student: StudentRecord;
  hcs: HCConfig[];
  fontScale: FontScale;
  onChangeFontScale: (scale: FontScale) => void;
  onExportPersonalJSON: () => void;
  onClearPersonalData: () => void;
  onSelectModuleShortcut: (mod: ModuleId) => void;
}

export const StudentPassport: React.FC<StudentPassportProps> = ({
  student,
  hcs,
  fontScale,
  onChangeFontScale,
  onExportPersonalJSON,
  onClearPersonalData,
  onSelectModuleShortcut,
}) => {
  const radarData = hcs.map((hc) => {
    // Use teacher override if present, else AI eval score or currentScores
    const evalEntries = Object.values(student.evaluations).filter((e) => e.hc === hc.id);
    const latestEval = evalEntries.length > 0 ? evalEntries[evalEntries.length - 1] : null;
    const postScore =
      latestEval?.teacherScore ?? latestEval?.score ?? student.currentScores[hc.id] ?? 1;
    const preScore = student.preTestScores[hc.id] ?? 1;
    return {
      hcName: hc.name,
      tag: hc.tag,
      pre: Number(preScore.toFixed(1)),
      post: Number(postScore.toFixed(1)),
      delta: Number((postScore - preScore).toFixed(1)),
    };
  });

  const avgPost =
    radarData.reduce((acc, r) => acc + r.post, 0) / Math.max(1, radarData.length);
  const avgPre =
    radarData.reduce((acc, r) => acc + r.pre, 0) / Math.max(1, radarData.length);

  return (
    <div className="space-y-8">
      {/* Identity & Summary Header */}
      <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="text-sm font-medium text-[#967121]">
              班級代碼 {student.classCode} · 數位思考護照
            </p>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-[#0D1B2A]">
              代號：{student.codename}
            </h2>
            <p className="mt-2 text-sm text-[#526071]">
              #selflearning 自主學習貫穿 M1–M4 全部模組 · 僅記錄代號，不儲存個人隱私資料
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-4 py-2.5 text-right">
              <div className="text-xs text-[#526071]">前測平均</div>
              <div className="font-mono text-xl font-bold text-[#3B4A5A] tabular-nums">
                {avgPre.toFixed(1)} / 5.0
              </div>
            </div>
            <div className="rounded-lg border border-[#C49A3D]/60 bg-[#0D1B2A] px-4 py-2.5 text-right text-[#F7F5EE]">
              <div className="text-xs text-[#C49A3D]">目前／後測平均</div>
              <div className="font-mono text-xl font-bold tabular-nums">
                {avgPost.toFixed(1)} / 5.0
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dual-line Radar Chart + Growth Narrative + Growth Table */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6">
          <ThinkingRadarChart
            data={radarData}
            title="七大思考習慣（HCs）成長雷達圖"
            subtitle="1 分缺乏知識 · 3 分提示下應用 · 5 分創新遷移"
          />
        </div>

        {/* Numeric Growth Breakdown + Badges */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6">
            <h3 className="font-serif text-lg font-bold text-[#0D1B2A]">前後測數值對照</h3>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#D8D2C3] text-left text-xs text-[#526071]">
                    <th className="py-2 pr-2 font-medium">思考習慣</th>
                    <th className="py-2 px-2 text-right font-medium">前測</th>
                    <th className="py-2 px-2 text-right font-medium">目前</th>
                    <th className="py-2 pl-2 text-right font-medium">成長</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE8DD]">
                  {radarData.map((row) => (
                    <tr key={row.tag}>
                      <td className="py-2.5 pr-2 font-medium text-[#162230]">
                        {row.hcName}
                        <span className="ml-1.5 text-xs font-mono text-[#526071]">{row.tag}</span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#526071]">
                        {row.pre.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-[#0D1B2A]">
                        {row.post.toFixed(1)}
                      </td>
                      <td
                        className={`py-2.5 pl-2 text-right font-mono font-semibold tabular-nums ${
                          row.delta > 0
                            ? 'text-[#1E6B4B]'
                            : row.delta < 0
                            ? 'text-[#A63A3A]'
                            : 'text-[#526071]'
                        }`}
                      >
                        {row.delta > 0 ? `+${row.delta.toFixed(1)}` : row.delta.toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-[#C49A3D]" />
              <h3 className="font-serif text-lg font-bold text-[#0D1B2A]">已獲得思考徽章</h3>
            </div>
            {student.badges.length === 0 ? (
              <p className="mt-3 text-sm text-[#526071]">
                完成任務精靈、在「抓包挑戰」揪出臥底記者阿爆的錯誤，或完成 M3 口語答辯即可解鎖徽章。
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {student.badges.map((badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#C49A3D] bg-[#F7F5EE] px-3 py-1.5 text-sm font-medium text-[#0D1B2A]"
                  >
                    <Award className="h-4 w-4 text-[#C49A3D]" />
                    {badge}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Interactive SVG M1-M4 Trajectory Map */}
      <ModuleProgressTrajectory
        student={student}
        onSelectModuleShortcut={onSelectModuleShortcut}
      />

      {/* Accessibility & LocalStorage Data Management */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium text-[#0D1B2A]">字級調整：</span>
          {([
            { id: 'standard', label: '標準' },
            { id: 'large', label: '較大' },
            { id: 'xlarge', label: '特大' },
          ] as const).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onChangeFontScale(s.id)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                fontScale === s.id
                  ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                  : 'border border-[#D8D2C3] text-[#3B4A5A] hover:bg-[#F7F5EE]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExportPersonalJSON}
            className="inline-flex items-center gap-2 rounded-lg border border-[#0D1B2A] px-4 py-2 text-sm font-medium text-[#0D1B2A] hover:bg-[#F7F5EE] cursor-pointer"
          >
            <Download className="h-4 w-4" />
            匯出個人紀錄（JSON）
          </button>
          <button
            type="button"
            onClick={onClearPersonalData}
            className="inline-flex items-center gap-2 rounded-lg border border-[#A63A3A]/50 px-4 py-2 text-sm font-medium text-[#A63A3A] hover:bg-[#A63A3A]/10 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
            清除本機學習紀錄
          </button>
        </div>
      </section>
    </div>
  );
};
