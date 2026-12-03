import React, { useState } from 'react';
import { Award, RotateCcw, Send } from 'lucide-react';
import { evaluateRubric, requestOralDefenseTurn } from '../../services/geminiService';
import type { OralDefenseRecord, RubricEvaluation, ScenarioConfig } from '../../types/minerva';
import { VoiceInputHelper } from './VoiceInputHelper';

interface OralDefensePanelProps {
  scenario: ScenarioConfig;
  drShiAvatar: string;
  records: OralDefenseRecord[];
  onSaveRecord: (record: OralDefenseRecord) => void;
}

interface DefenseTurn {
  role: 'student' | 'agent';
  text: string;
}

export const OralDefensePanel: React.FC<OralDefensePanelProps> = ({
  scenario,
  drShiAvatar,
  records,
  onSaveRecord,
}) => {
  const [transcript, setTranscript] = useState('');
  const [defenseStarted, setDefenseStarted] = useState(false);
  const [defenseTurns, setDefenseTurns] = useState<DefenseTurn[]>([]);
  const [answerDraft, setAnswerDraft] = useState('');
  const [isFinished, setIsFinished] = useState(false);
  const [evaluation, setEvaluation] = useState<RubricEvaluation | null>(null);
  const [loadingStep, setLoadingStep] = useState<'idle' | 'turn' | 'evaluating'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleStartDefense = async () => {
    if (transcript.trim().length < 10) {
      setErrorMsg('請先透過語音輸入或文字輸入至少 10 字的答辯結論。');
      return;
    }
    setLoadingStep('turn');
    setErrorMsg(null);
    try {
      const res = await requestOralDefenseTurn({
        scenarioId: scenario.id,
        transcript: transcript.trim(),
        dialogueTurns: [],
        scenarioBriefing: scenario.briefing,
        referenceData: scenario.referenceData,
        knowledgeCards: scenario.knowledgeCards,
        dataTables: scenario.dataTables,
      });
      setDefenseStarted(true);
      setDefenseTurns([{ role: 'agent', text: res.reply }]);
      setIsFinished(res.isFinished);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '無法連線石博士');
    } finally {
      setLoadingStep('idle');
    }
  };

  const handleReplyFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answerDraft.trim() || loadingStep !== 'idle') return;

    const nextTurns: DefenseTurn[] = [...defenseTurns, { role: 'student', text: answerDraft.trim() }];
    setDefenseTurns(nextTurns);
    setAnswerDraft('');
    setLoadingStep('turn');
    setErrorMsg(null);

    try {
      const res = await requestOralDefenseTurn({
        scenarioId: scenario.id,
        transcript: transcript.trim(),
        dialogueTurns: nextTurns,
        scenarioBriefing: scenario.briefing,
        referenceData: scenario.referenceData,
        knowledgeCards: scenario.knowledgeCards,
        dataTables: scenario.dataTables,
      });

      const updatedTurns: DefenseTurn[] = [...nextTurns, { role: 'agent', text: res.reply }];
      setDefenseTurns(updatedTurns);

      const agentTurnCount = updatedTurns.filter((t) => t.role === 'agent').length;
      const done = res.isFinished || agentTurnCount >= 3;
      setIsFinished(done);

      if (done) {
        setLoadingStep('evaluating');
        const fullText = [
          `主答辯陳述：${transcript.trim()}`,
          ...updatedTurns.map((t) => `${t.role === 'agent' ? '石博士' : '學生'}：${t.text}`),
        ].join('\n');

        const evalRes = await evaluateRubric({
          hcId: 'plausibility',
          scenarioTitle: `${scenario.title}（M3 口語答辯）`,
          studentArtifacts: {
            oralDefenseTranscript: fullText,
          },
        });
        setEvaluation(evalRes);

        const followUpQuestions = updatedTurns
          .filter((t) => t.role === 'agent')
          .slice(0, 2)
          .map((t) => t.text);
        const followUpAnswers = updatedTurns
          .filter((t) => t.role === 'student')
          .map((t) => t.text);

        onSaveRecord({
          id: `oral-${Date.now()}`,
          scenarioId: scenario.id,
          transcript: transcript.trim(),
          followUpQuestions,
          followUpAnswers,
          closingSummary: res.reply,
          evaluation: evalRes,
          timestamp: Date.now(),
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '口語答辯過程發生錯誤');
    } finally {
      setLoadingStep('idle');
    }
  };

  const handleResetDefense = () => {
    setDefenseStarted(false);
    setDefenseTurns([]);
    setAnswerDraft('');
    setIsFinished(false);
    setEvaluation(null);
    setErrorMsg(null);
  };

  const studentAnswerCount = defenseTurns.filter((t) => t.role === 'student').length;

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <img
              src={drShiAvatar}
              alt="老地質學家石博士"
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-lg border border-[#C49A3D] object-cover"
            />
            <div>
              <div className="text-xs font-mono text-[#967121]">M3 多元模式溝通 · 口語答辯考場</div>
              <h2 className="font-serif text-2xl font-bold text-[#0D1B2A]">
                向「石博士」口頭陳述你的核心結論
              </h2>
              <p className="mt-1 text-sm text-[#526071]">
                可使用下方語音輸入助手即時語音轉文字或直接打字；提交主陳述後，石博士會依序提出 2 題現場追問（一次一題）。
              </p>
            </div>
          </div>

          {defenseStarted && (
            <button
              type="button"
              onClick={handleResetDefense}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C3] px-3 py-1.5 text-xs font-medium text-[#3B4A5A] hover:bg-[#F7F5EE] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重新進行答辯
            </button>
          )}
        </div>

        <div className="mt-6 space-y-4">
          {!defenseStarted && (
            <VoiceInputHelper
              value={transcript}
              onChange={setTranscript}
              disabled={defenseStarted || loadingStep !== 'idle'}
              defaultDurationSeconds={120}
              durationOptions={[60, 120, 180]}
              label="語音輸入助手（口頭主陳述）"
            />
          )}

          <div className="text-xs text-[#526071]">
            建議包含：核心主張、引用的資料編號（如 [K2]、[D03]、[P1]），以及你考量的限制或缺口。
          </div>

          <textarea
            rows={4}
            disabled={defenseStarted}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="語音辨識文字會即時顯示於此，您也可以直接打字撰寫口頭答辯講稿..."
            className="w-full rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-4 text-base leading-relaxed text-[#162230] disabled:opacity-75 focus:border-[#C49A3D] focus:outline-none"
          />

          {!defenseStarted && (
            <button
              type="button"
              disabled={loadingStep !== 'idle' || transcript.trim().length < 10}
              onClick={handleStartDefense}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0D1B2A] px-5 py-2.5 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] disabled:opacity-45 cursor-pointer"
            >
              <Send className="h-4 w-4 text-[#C49A3D]" />
              {loadingStep === 'turn' ? '石博士準備第 1 題追問中...' : '送出陳述並開始答辯'}
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-lg border border-[#A63A3A]/40 bg-[#FFF5F5] p-3 text-sm text-[#A63A3A]">
            {errorMsg}
          </div>
        )}
      </section>

      {/* Sequential 1-question-at-a-time Defense Dialogue */}
      {defenseStarted && (
        <section className="rounded-xl border border-[#C49A3D] bg-[#FFFFFF] p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between text-xs font-mono text-[#967121]">
            <span>石博士現場追問紀錄</span>
            <span className="tabular-nums">已完成追問 {Math.min(2, studentAnswerCount)} / 2 題</span>
          </div>

          <div className="space-y-3">
            {defenseTurns.map((t, idx) => (
              <div
                key={idx}
                className={`rounded-xl p-4 text-sm leading-relaxed whitespace-pre-wrap ${
                  t.role === 'agent'
                    ? 'border border-[#C49A3D]/50 bg-[#0D1B2A] text-[#F7F5EE]'
                    : 'ml-6 border border-[#D8D2C3] bg-[#F7F5EE] text-[#162230]'
                }`}
              >
                <div className={`mb-1 text-xs font-semibold ${t.role === 'agent' ? 'text-[#C49A3D]' : 'text-[#0D1B2A]'}`}>
                  {t.role === 'agent' ? '石博士' : '你的現場回應'}
                </div>
                {t.text}
              </div>
            ))}
          </div>

          {!isFinished && (
            <form onSubmit={handleReplyFollowUp} className="space-y-3 border-t border-[#ECE8DD] pt-4">
              <label className="block text-sm font-semibold text-[#0D1B2A]">
                回應石博士的第 {studentAnswerCount + 1} 題追問：
              </label>

              <VoiceInputHelper
                value={answerDraft}
                onChange={setAnswerDraft}
                disabled={loadingStep !== 'idle'}
                defaultDurationSeconds={90}
                durationOptions={[60, 90, 120]}
                label={`語音輸入助手（第 ${studentAnswerCount + 1} 題追問）`}
                compact
              />

              <textarea
                rows={3}
                required
                value={answerDraft}
                onChange={(e) => setAnswerDraft(e.target.value)}
                placeholder="請引用資料編號與邏輯回應石博士的追問（可使用語音輸入或打字）..."
                className="w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-3.5 text-sm text-[#162230]"
              />
              <button
                type="submit"
                disabled={loadingStep !== 'idle' || !answerDraft.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0D1B2A] px-5 py-2.5 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] disabled:opacity-45 cursor-pointer"
              >
                <Send className="h-4 w-4 text-[#C49A3D]" />
                {loadingStep === 'turn'
                  ? '石博士聽取回應中...'
                  : loadingStep === 'evaluating'
                  ? 'HCs 評分器計算中...'
                  : '送出回答'}
              </button>
            </form>
          )}
        </section>
      )}

      {evaluation && (
        <section className="rounded-xl border border-[#C49A3D] bg-[#0D1B2A] p-6 text-[#F7F5EE] space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-bold text-[#C49A3D]">
              <Award className="h-4 w-4" />
              M3 口語答辯評量結果
            </span>
            <span className="font-mono text-xl font-bold tabular-nums">
              {evaluation.score !== null ? `${evaluation.score} / 5 分` : '證據不足（尚未給分）'}
            </span>
          </div>
          <p className="text-xs text-[#CBD5E1]">引用證據：「{evaluation.evidence}」</p>
          <p className="text-sm leading-relaxed">{evaluation.feedback}</p>
          <p className="text-xs text-[#C49A3D]">精進建議：{evaluation.nextStep}</p>
        </section>
      )}

      {records.length > 0 && (
        <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-5 text-sm text-[#3B4A5A]">
          <div className="font-bold text-[#0D1B2A]">歷史答辯紀錄（{records.length} 次）</div>
        </section>
      )}
    </div>
  );
};
