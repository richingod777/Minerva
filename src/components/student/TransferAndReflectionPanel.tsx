import React, { useState } from 'react';
import { CheckCircle2, Compass, Sparkles } from 'lucide-react';
import { evaluateTransferChallenge } from '../../services/geminiService';
import type {
  HCConfig,
  HCId,
  QuizSubmission,
  ScenarioConfig,
  StudentRecord,
  TaskReflection,
} from '../../types/minerva';

interface TransferAndReflectionPanelProps {
  scenario: ScenarioConfig;
  hcs: HCConfig[];
  student: StudentRecord;
  onSaveTransfer: (scenarioId: string, data: { chosenHCs: HCId[]; response: string; feedback?: string }) => void;
  onSaveReflection: (reflection: TaskReflection) => void;
  onSaveQuiz: (submission: QuizSubmission) => void;
}

export const TransferAndReflectionPanel: React.FC<TransferAndReflectionPanelProps> = ({
  scenario,
  hcs,
  student,
  onSaveTransfer,
  onSaveReflection,
  onSaveQuiz,
}) => {
  const existingTransfer = student.transferResponses[scenario.id];
  const [chosenHCs, setChosenHCs] = useState<HCId[]>(existingTransfer?.chosenHCs || []);
  const [transferText, setTransferText] = useState(existingTransfer?.response || '');
  const [loadingTransfer, setLoadingTransfer] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);

  // Quiz state
  const [quizPhase, setQuizPhase] = useState<'pre' | 'post'>('pre');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmittedMsg, setQuizSubmittedMsg] = useState<string | null>(null);

  // Reflection state
  const [reliedOnSelf, setReliedOnSelf] = useState('');
  const [reliedOnAI, setReliedOnAI] = useState('');
  const [disagreedWithAI, setDisagreedWithAI] = useState('');
  const [selfRatings, setSelfRatings] = useState<Record<HCId, number>>({ ...student.currentScores });
  const [reflectionSaved, setReflectionSaved] = useState(false);

  const toggleHC = (id: HCId) => {
    setChosenHCs((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleSubmitTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (chosenHCs.length !== 2 || !transferText.trim()) return;
    setLoadingTransfer(true);
    setTransferError(null);
    try {
      const res = await evaluateTransferChallenge({
        promptText: scenario.transferChallengePrompt,
        chosenHCs,
        studentResponse: transferText.trim(),
      });
      onSaveTransfer(scenario.id, {
        chosenHCs,
        response: transferText.trim(),
        feedback: res.feedback,
      });
    } catch (err) {
      setTransferError(err instanceof Error ? err.message : '遷移挑戰回饋失敗');
    } finally {
      setLoadingTransfer(false);
    }
  };

  const handleSubmitQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    const questions = scenario.quizQuestions;
    if (questions.length === 0) return;

    let correctCount = 0;
    const hcBuckets: Partial<Record<HCId, { right: number; total: number }>> = {};

    questions.forEach((q) => {
      const isRight = quizAnswers[q.id] === q.correctIndex;
      if (isRight) correctCount++;
      const prev = hcBuckets[q.relatedHC] || { right: 0, total: 0 };
      hcBuckets[q.relatedHC] = {
        right: prev.right + (isRight ? 1 : 0),
        total: prev.total + 1,
      };
    });

    const hcScores: Partial<Record<HCId, number>> = {};
    Object.entries(hcBuckets).forEach(([hc, stat]) => {
      if (stat && stat.total > 0) {
        // Map accuracy to 1–5 scale cleanly
        hcScores[hc as HCId] = Math.round(1 + (stat.right / stat.total) * 4);
      }
    });

    onSaveQuiz({
      phase: quizPhase,
      scenarioId: scenario.id,
      answers: quizAnswers,
      hcScores,
      correctCount,
      totalCount: questions.length,
      timestamp: Date.now(),
    });
    setQuizSubmittedMsg(
      `${quizPhase === 'pre' ? '前測' : '後測'}已儲存：答對 ${correctCount} / ${questions.length} 題，已同步更新「思考護照」雷達圖！`
    );
  };

  const handleSaveReflection = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveReflection({
      id: `ref-${Date.now()}`,
      scenarioId: scenario.id,
      subtaskId: scenario.subtasks[0]?.id || 'general',
      reliedOnSelf: reliedOnSelf.trim(),
      reliedOnAI: reliedOnAI.trim(),
      disagreedWithAI: disagreedWithAI.trim(),
      selfRatings,
      timestamp: Date.now(),
    });
    setReflectionSaved(true);
    setTimeout(() => setReflectionSaved(false), 4000);
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Pre/Post Quiz */}
      <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#967121]">前測與後測 · 追蹤雷達圖成長曲線</div>
            <h2 className="mt-1 font-serif text-2xl font-bold text-[#0D1B2A]">
              HCs 情境與地球科學迷思測驗
            </h2>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-[#ECE8DD] p-1">
            <button
              type="button"
              onClick={() => {
                setQuizPhase('pre');
                setQuizSubmittedMsg(null);
              }}
              className={`rounded-md px-3.5 py-1.5 text-sm font-medium cursor-pointer ${
                quizPhase === 'pre' ? 'bg-[#0D1B2A] text-[#F7F5EE]' : 'text-[#3B4A5A]'
              }`}
            >
              課前前測
            </button>
            <button
              type="button"
              onClick={() => {
                setQuizPhase('post');
                setQuizSubmittedMsg(null);
              }}
              className={`rounded-md px-3.5 py-1.5 text-sm font-medium cursor-pointer ${
                quizPhase === 'post' ? 'bg-[#0D1B2A] text-[#F7F5EE]' : 'text-[#3B4A5A]'
              }`}
            >
              課後後測
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmitQuiz} className="space-y-5">
          {scenario.quizQuestions.map((q, idx) => (
            <div key={q.id} className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-5 space-y-3">
              <div className="text-xs font-mono text-[#967121]">
                第 {idx + 1} 題 · {q.type === 'misconception' ? '科學迷思概念題' : 'HC 情境題'} · #{q.relatedHC}
              </div>
              <p className="font-serif text-base font-bold text-[#0D1B2A]">{q.question}</p>
              <div className="space-y-2">
                {q.options.map((opt, optIdx) => (
                  <label
                    key={optIdx}
                    className={`flex items-start gap-3 rounded-lg border p-3 text-sm cursor-pointer transition-colors ${
                      quizAnswers[q.id] === optIdx
                        ? 'border-[#C49A3D] bg-[#FFFFFF] font-medium text-[#0D1B2A]'
                        : 'border-[#D8D2C3] bg-[#FFFFFF]/60 text-[#3B4A5A]'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`quiz-${q.id}`}
                      checked={quizAnswers[q.id] === optIdx}
                      onChange={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                      className="mt-1"
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}

          <button
            type="submit"
            disabled={Object.keys(quizAnswers).length < scenario.quizQuestions.length}
            className="rounded-lg bg-[#0D1B2A] px-6 py-3 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] disabled:opacity-45 cursor-pointer"
          >
            提交{quizPhase === 'pre' ? '前測' : '後測'}並更新雷達圖
          </button>

          {quizSubmittedMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-[#1E6B4B]/40 bg-[#F0FDF4] p-3.5 text-sm text-[#1E6B4B]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{quizSubmittedMsg}</span>
            </div>
          )}
        </form>
      </section>

      {/* Section 2: Big Question Transfer Challenge */}
      <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2">
          <Compass className="h-5 w-5 text-[#C49A3D]" />
          <h2 className="font-serif text-2xl font-bold text-[#0D1B2A]">大題目遷移挑戰</h2>
        </div>
        <p className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-4 text-base leading-relaxed text-[#162230]">
          {scenario.transferChallengePrompt}
        </p>

        <form onSubmit={handleSubmitTransfer} className="space-y-4">
          <div>
            <span className="block text-sm font-semibold text-[#0D1B2A]">
              請自選剛好 2 項 HCs 來拆解與回應這個新情境（已選 {chosenHCs.length}/2）：
            </span>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {hcs.map((hc) => {
                const selected = chosenHCs.includes(hc.id);
                return (
                  <button
                    key={hc.id}
                    type="button"
                    onClick={() => toggleHC(hc.id)}
                    className={`rounded-lg px-3.5 py-2 text-sm font-medium cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#0D1B2A] text-[#F7F5EE] ring-2 ring-[#C49A3D]'
                        : 'border border-[#D8D2C3] bg-[#F7F5EE] text-[#3B4A5A]'
                    }`}
                  >
                    {hc.tag} {hc.name}
                  </button>
                );
              })}
            </div>
          </div>

          <textarea
            rows={4}
            value={transferText}
            onChange={(e) => setTransferText(e.target.value)}
            placeholder="說明你如何把前面學到的思考習慣遷移到這個全新大題目..."
            className="w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-4 text-sm leading-relaxed text-[#162230]"
          />

          {transferError && (
            <div className="rounded-lg border border-[#A63A3A]/40 bg-[#FFF5F5] p-3 text-sm text-[#A63A3A]">
              {transferError}
            </div>
          )}

          <button
            type="submit"
            disabled={loadingTransfer || chosenHCs.length !== 2 || !transferText.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0D1B2A] px-5 py-2.5 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] disabled:opacity-45 cursor-pointer"
          >
            <Sparkles className="h-4 w-4 text-[#C49A3D]" />
            {loadingTransfer ? 'AI 評估遷移思考中...' : '送出遷移挑戰並取得回饋'}
          </button>

          {existingTransfer?.feedback && (
            <div className="rounded-xl border border-[#C49A3D]/60 bg-[#0D1B2A] p-5 text-sm leading-relaxed text-[#F7F5EE]">
              <div className="text-xs font-semibold text-[#C49A3D]">遷移挑戰導師回饋</div>
              <p className="mt-2 whitespace-pre-wrap">{existingTransfer.feedback}</p>
            </div>
          )}
        </form>
      </section>

      {/* Section 3: Reflection & Self-Rating */}
      <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 sm:p-8 space-y-5">
        <h2 className="font-serif text-2xl font-bold text-[#0D1B2A]">任務結束學習反思與自評</h2>
        <form onSubmit={handleSaveReflection} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="block text-sm font-semibold text-[#0D1B2A]">1. 這次我哪裡靠自己？</label>
              <textarea
                rows={3}
                required
                value={reliedOnSelf}
                onChange={(e) => setReliedOnSelf(e.target.value)}
                placeholder="例如：我自己從資料第 6 列算出預算根本不夠..."
                className="mt-1.5 w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-3 text-sm text-[#162230]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#0D1B2A]">2. 這次我哪裡靠 AI？</label>
              <textarea
                rows={3}
                required
                value={reliedOnAI}
                onChange={(e) => setReliedOnAI(e.target.value)}
                placeholder="例如：石博士追問我地下水壓，讓我想到要補查排水..."
                className="mt-1.5 w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-3 text-sm text-[#162230]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#0D1B2A]">3. 哪裡我不同意 AI？</label>
              <textarea
                rows={3}
                required
                value={disagreedWithAI}
                onChange={(e) => setDisagreedWithAI(e.target.value)}
                placeholder="例如：阿爆說水泥封死就不會滑動，但我發現資料第 7 列打臉他..."
                className="mt-1.5 w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-3 text-sm text-[#162230]"
              />
            </div>
          </div>

          <div className="border-t border-[#ECE8DD] pt-4">
            <h3 className="text-sm font-bold text-[#0D1B2A]">各項思考習慣自評（1–5 分）</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {hcs.map((hc) => (
                <div key={hc.id} className="flex items-center justify-between rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-3 py-2 text-sm">
                  <span className="font-medium text-[#162230]">{hc.name}</span>
                  <select
                    value={selfRatings[hc.id] || 3}
                    onChange={(e) =>
                      setSelfRatings((prev) => ({ ...prev, [hc.id]: Number(e.target.value) }))
                    }
                    className="rounded border border-[#D8D2C3] bg-[#FFFFFF] px-2 py-1 font-mono text-sm"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} 分
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="rounded-lg bg-[#0D1B2A] px-6 py-3 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] cursor-pointer"
          >
            儲存學習反思與自評
          </button>

          {reflectionSaved && (
            <div className="text-sm font-medium text-[#1E6B4B]">
              已儲存學習反思並更新思考護照與結案報告！
            </div>
          )}
        </form>
      </section>
    </div>
  );
};
