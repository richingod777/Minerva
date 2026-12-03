import React, { useState } from 'react';
import { Check, Copy, Download, Printer } from 'lucide-react';
import {
  exportStudentPersonalCSV,
  exportStudentPersonalJSON,
} from '../../services/storageAdapter';
import type { HCConfig, ScenarioConfig, StudentRecord } from '../../types/minerva';

interface CaseReportViewProps {
  student: StudentRecord;
  scenario: ScenarioConfig;
  hcs: HCConfig[];
}

export const CaseReportView: React.FC<CaseReportViewProps> = ({ student, scenario, hcs }) => {
  const [copied, setCopied] = useState(false);

  const latestReflection = student.reflections[student.reflections.length - 1];
  const catchList = student.catchAttempts.filter((c) => c.scenarioId === scenario.id);

  const buildPlainText = () => {
    const lines: string[] = [
      `【密涅瓦學習法思考引擎 — 結案報告】`,
      `班級代碼：${student.classCode} ｜ 學生代號：${student.codename}`,
      `任務情境：${scenario.title}`,
      `匯出日期：${new Date().toLocaleDateString('zh-TW')}`,
      '',
      '一、七大思考習慣（HCs）表現',
      ...hcs.map((hc) => {
        const ev = student.evaluations[`${scenario.id}:${hc.id}`];
        const score = ev ? ev.teacherScore ?? ev.score : student.currentScores[hc.id] ?? 1;
        const scoreText = score === null ? '證據不足' : `${score}/5 分`;
        return `- ${hc.tag} ${hc.name}：${scoreText}${ev?.evidence ? `（證據：${ev.evidence}）` : ''}`;
      }),
      '',
      '二、臥底記者抓包挑戰紀錄',
      ...(catchList.length === 0
        ? ['（尚無抓包紀錄）']
        : catchList.map(
            (c, i) => `${i + 1}. 選取「${c.quotedSentence}」｜結果：${c.isMatch ? '成功' : '未命中'} (${c.score}/8)`
          )),
      '',
      '三、人機分工學習反思',
      latestReflection
        ? [
            `- 靠自己：${latestReflection.reliedOnSelf}`,
            `- 靠 AI：${latestReflection.reliedOnAI}`,
            `- 不同意 AI：${latestReflection.disagreedWithAI}`,
          ].join('\n')
        : '（尚未填寫任務反思）',
    ];
    return lines.join('\n');
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(buildPlainText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] px-6 py-4">
        <p className="text-sm text-[#3B4A5A]">
          結案報告已自動彙整為單頁檔案，可複製純文字、匯出 PDF，或下載您的專屬思考歷程 JSON／CSV 保存於本機。
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                exportStudentPersonalJSON(student),
                `minerva-${student.classCode}-${student.codename}.json`,
                'application/json'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-3.5 py-2 text-sm font-medium text-[#0D1B2A] hover:border-[#C49A3D] cursor-pointer"
          >
            <Download className="h-4 w-4 text-[#967121]" />
            下載歷程 (JSON)
          </button>
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                exportStudentPersonalCSV(student, hcs),
                `minerva-${student.classCode}-${student.codename}.csv`,
                'text/csv;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-3.5 py-2 text-sm font-medium text-[#0D1B2A] hover:border-[#C49A3D] cursor-pointer"
          >
            <Download className="h-4 w-4 text-[#967121]" />
            下載歷程 (CSV)
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 rounded-lg border border-[#0D1B2A] px-4 py-2 text-sm font-medium text-[#0D1B2A] hover:bg-[#F7F5EE] cursor-pointer"
          >
            {copied ? <Check className="h-4 w-4 text-[#1E6B4B]" /> : <Copy className="h-4 w-4" />}
            {copied ? '已複製文字' : '複製結案文字'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0D1B2A] px-5 py-2 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] cursor-pointer"
          >
            <Printer className="h-4 w-4 text-[#C49A3D]" />
            匯出 PDF / 列印報告
          </button>
        </div>
      </div>

      {/* Printable Single-Page Dossier */}
      <article className="print-only-page rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-8 sm:p-10 space-y-8 text-[#162230]">
        <header className="border-b-2 border-[#0D1B2A] pb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#967121]">密涅瓦學習法思考引擎 · 結案檔案</div>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-[#0D1B2A]">
              {scenario.title}
            </h2>
          </div>
          <div className="text-right text-sm">
            <div className="font-semibold text-[#0D1B2A]">
              班級 {student.classCode} · 代號 {student.codename}
            </div>
            <div className="font-mono text-xs text-[#526071]">
              報告產出日：{new Date().toLocaleDateString('zh-TW')}
            </div>
          </div>
        </header>

        <section>
          <h3 className="font-serif text-lg font-bold text-[#0D1B2A]">一、七大思考習慣（HCs）評量總結</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#D8D2C3] text-left text-xs text-[#526071]">
                  <th className="py-2 pr-3">思考習慣</th>
                  <th className="py-2 px-3 text-right">前測</th>
                  <th className="py-2 px-3 text-right">目前分數</th>
                  <th className="py-2 pl-3">引述證據與導師回饋</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8DD]">
                {hcs.map((hc) => {
                  const ev = student.evaluations[`${scenario.id}:${hc.id}`];
                  const score = ev ? ev.teacherScore ?? ev.score : student.currentScores[hc.id] ?? 1;
                  return (
                    <tr key={hc.id}>
                      <td className="py-3 pr-3 font-medium text-[#0D1B2A] whitespace-nowrap">
                        {hc.name}
                        <span className="ml-1.5 text-xs font-mono text-[#967121]">{hc.tag}</span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#526071]">
                        {student.preTestScores[hc.id] ?? 1}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-[#0D1B2A]">
                        {score === null ? '證據不足' : `${score} / 5`}
                      </td>
                      <td className="py-3 pl-3 text-xs leading-relaxed text-[#3B4A5A]">
                        {ev ? (
                          <>
                            <div>證據：「{ev.evidence}」</div>
                            <div className="mt-0.5 text-[#526071]">回饋：{ev.teacherNote || ev.feedback}</div>
                          </>
                        ) : (
                          '尚未執行 AI 或教師 Rubric 評量'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-5">
            <h3 className="font-serif text-lg font-bold text-[#0D1B2A]">二、抓包挑戰紀錄</h3>
            {catchList.length === 0 ? (
              <p className="mt-2 text-sm text-[#526071]">本情境尚未提交抓包挑戰。</p>
            ) : (
              <ul className="mt-3 space-y-2.5 text-sm">
                {catchList.map((c) => (
                  <li key={c.id} className="border-b border-[#D8D2C3] pb-2 last:border-none">
                    <div className="font-medium text-[#0D1B2A]">「{c.quotedSentence}」</div>
                    <div className="mt-1 text-xs text-[#3B4A5A]">
                      判定：{c.isMatch ? '抓包成功' : '尚待修正'}（{c.score}/5 分）· 證據：{c.evidence}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-5">
            <h3 className="font-serif text-lg font-bold text-[#0D1B2A]">三、人機分工反思</h3>
            {!latestReflection ? (
              <p className="mt-2 text-sm text-[#526071]">尚未填寫任務結束學習反思。</p>
            ) : (
              <dl className="mt-3 space-y-2.5 text-sm">
                <div>
                  <dt className="text-xs font-semibold text-[#967121]">靠自己完成</dt>
                  <dd className="text-[#162230]">{latestReflection.reliedOnSelf}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-[#967121]">藉助 AI 協助</dt>
                  <dd className="text-[#162230]">{latestReflection.reliedOnAI}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-[#967121]">不同意 AI 之處</dt>
                  <dd className="text-[#162230]">{latestReflection.disagreedWithAI}</dd>
                </div>
              </dl>
            )}
          </div>
        </section>
      </article>
    </div>
  );
};
