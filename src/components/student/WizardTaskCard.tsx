import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Lock,
  Sparkles,
} from 'lucide-react';
import { evaluateRubric, reviewTaskCard } from '../../services/geminiService';
import type { HCConfig, RubricEvaluation, ScenarioConfig, SubtaskConfig, TaskMode } from '../../types/minerva';
import { detectPotentialPII } from '../../utils/privacy';

interface WizardTaskCardProps {
  scenario: ScenarioConfig;
  subtask: SubtaskConfig;
  hcs: HCConfig[];
  mode: TaskMode;
  answersByHc: Record<string, Record<string, string>>;
  reviewsByHc: Record<string, string>;
  evaluationsByHc: Record<string, RubricEvaluation | undefined>;
  onUpdateField: (hcId: string, fieldKey: string, value: string) => void;
  onSaveReview: (hcId: string, feedback: string) => void;
  onSaveEvaluation: (hcId: string, evalResult: RubricEvaluation) => void;
}

export const WizardTaskCard: React.FC<WizardTaskCardProps> = ({
  scenario,
  subtask,
  hcs,
  mode,
  answersByHc,
  reviewsByHc,
  evaluationsByHc,
  onUpdateField,
  onSaveReview,
  onSaveEvaluation,
}) => {
  const subtaskHCs = hcs.filter((h) => subtask.hcs.includes(h.id));
  const [activeHcIndex, setActiveHcIndex] = useState(0);
  const [stepByKey, setStepByKey] = useState<Record<string, number>>({});
  const [showQuestions, setShowQuestions] = useState(false);
  const [loadingReview, setLoadingReview] = useState(false);
  const [loadingEval, setLoadingEval] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [piiWarning, setPiiWarning] = useState<string | null>(null);

  useEffect(() => {
    setActiveHcIndex(0);
    setErrorMsg(null);
    setPiiWarning(null);
  }, [scenario.id, subtask.id]);

  const safeHcIndex = Math.min(activeHcIndex, Math.max(0, subtaskHCs.length - 1));
  const activeHC = subtaskHCs[safeHcIndex];

  if (!activeHC) {
    return (
      <div className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 text-sm text-[#526071]">
        此子任務尚未指定思考習慣（HCs）。
      </div>
    );
  }

  const scenarioCard = scenario.taskCards?.[activeHC.id];
  const fields =
    scenarioCard && Array.isArray(scenarioCard.fields) && scenarioCard.fields.length > 0
      ? scenarioCard.fields
      : activeHC.wizardFields;

  const wizardStateKey = `${scenario.id}:${subtask.id}:${activeHC.id}`;
  const currentStep = Math.min(stepByKey[wizardStateKey] ?? 0, fields.length - 1);
  const currentField = fields[currentStep];
  const currentAnswers = answersByHc[activeHC.id] || {};
  const currentValue = currentAnswers[currentField.key] || '';
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === fields.length - 1;

  const filledRequiredCount = fields.filter(
    (f) => !f.required || (currentAnswers[f.key] || '').trim().length > 0
  ).length;
  const allRequiredFilled = filledRequiredCount === fields.length;

  const setStep = (idx: number) => {
    setStepByKey((prev) => ({
      ...prev,
      [wizardStateKey]: Math.max(0, Math.min(fields.length - 1, idx)),
    }));
  };

  const handleFieldChange = (val: string) => {
    setPiiWarning(detectPotentialPII(val));
    onUpdateField(activeHC.id, currentField.key, val);
  };

  const handleAskAiReview = async () => {
    if (mode === 'independent') return;
    const pii = Object.values(currentAnswers).map(detectPotentialPII).find(Boolean);
    if (pii) {
      setPiiWarning(pii);
      return;
    }
    setLoadingReview(true);
    setErrorMsg(null);
    try {
      const res = await reviewTaskCard({
        scenarioId: scenario.id,
        hcName: `${activeHC.tag} ${activeHC.name}`,
        hcDefinition: activeHC.definition,
        fieldAnswers: currentAnswers,
        scenarioBriefing: scenario.briefing,
        referenceData: scenario.referenceData,
        knowledgeCards: scenario.knowledgeCards,
        dataTables: scenario.dataTables,
      });
      onSaveReview(activeHC.id, res.feedback);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI 檢視失敗，請稍後再試。');
    } finally {
      setLoadingReview(false);
    }
  };

  const handleRubricEvaluate = async () => {
    setLoadingEval(true);
    setErrorMsg(null);
    try {
      const result = await evaluateRubric({
        hcId: activeHC.id,
        scenarioTitle: scenario.title,
        studentArtifacts: {
          taskCardAnswers: currentAnswers,
        },
      });
      onSaveEvaluation(activeHC.id, result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Rubric 評量失敗，請稍後再試。');
    } finally {
      setLoadingEval(false);
    }
  };

  const currentReview = reviewsByHc[activeHC.id];
  const currentEval = evaluationsByHc[activeHC.id];

  return (
    <div className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 sm:p-7">
      {subtaskHCs.length > 1 && (
        <div className="mb-5 flex flex-wrap gap-2 border-b border-[#ECE8DD] pb-4">
          {subtaskHCs.map((hc, idx) => (
            <button
              key={hc.id}
              type="button"
              onClick={() => {
                setActiveHcIndex(idx);
                setErrorMsg(null);
              }}
              className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                idx === safeHcIndex
                  ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                  : 'bg-[#F7F5EE] text-[#3B4A5A] hover:bg-[#ECE8DD]'
              }`}
            >
              <span className="font-mono text-xs text-[#C49A3D] mr-1.5">{hc.tag}</span>
              {hc.name}
            </button>
          ))}
        </div>
      )}

      {/* HC Definition Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-[#967121]">
            <span>{activeHC.tag}</span>
            <span aria-hidden="true">·</span>
            <span>逐步引導模式</span>
          </div>
          <h3 className="mt-1 font-serif text-xl font-bold text-[#0D1B2A]">{activeHC.name}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[#3B4A5A]">
            {scenarioCard?.prompt || activeHC.definition}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowQuestions((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C3] px-3 py-1.5 text-xs font-medium text-[#0D1B2A] hover:bg-[#F7F5EE] cursor-pointer whitespace-nowrap"
        >
          <HelpCircle className="h-4 w-4 text-[#C49A3D]" />
          {showQuestions ? '收合核心問句' : '查看核心檢視問句'}
        </button>
      </div>

      {showQuestions && (
        <div className="mt-4 rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-4">
          <div className="text-xs font-semibold text-[#967121]">自我檢視問句</div>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-[#243447]">
            {activeHC.coreQuestions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Wizard Step Indicator & Quick Stepper */}
      <div className="mt-6 space-y-2.5">
        <div className="flex items-center justify-between text-xs font-medium text-[#526071]">
          <span className="tabular-nums">
            目前引導進度：第 {currentStep + 1} 步 / 共 {fields.length} 步
          </span>
          <span className="font-mono tabular-nums">
            已填寫 {fields.filter((f) => (currentAnswers[f.key] || '').trim()).length}/{fields.length} 欄
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap" role="tablist" aria-label="任務卡填寫步驟">
          {fields.map((f, idx) => {
            const hasContent = (currentAnswers[f.key] || '').trim().length > 0;
            const active = idx === currentStep;
            return (
              <button
                key={f.key}
                id={`wizard-tab-${activeHC.id}-${idx}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`wizard-panel-${activeHC.id}`}
                onClick={() => setStep(idx)}
                className={`inline-flex flex-1 min-h-[38px] items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'border-[#C49A3D] bg-[#0D1B2A] text-[#F7F5EE]'
                    : hasContent
                    ? 'border-[#0D1B2A]/30 bg-[#ECE8DD] text-[#0D1B2A] hover:bg-[#E2DDD0]'
                    : 'border-[#D8D2C3] bg-[#F7F5EE] text-[#526071] hover:bg-[#ECE8DD]'
                }`}
              >
                {hasContent && !active ? (
                  <Check className="h-3.5 w-3.5 text-[#1E6B4B] shrink-0" />
                ) : (
                  <span className="font-mono tabular-nums">{idx + 1}.</span>
                )}
                <span>第 {idx + 1} 步</span>
              </button>
            );
          })}
        </div>

        <div
          role="progressbar"
          aria-label="任務卡引導進度"
          aria-valuemin={1}
          aria-valuemax={fields.length}
          aria-valuenow={currentStep + 1}
          className="h-1.5 w-full overflow-hidden rounded-full bg-[#ECE8DD]"
        >
          <div
            className="h-full bg-[#C49A3D] transition-all duration-200"
            style={{ width: `${((currentStep + 1) / fields.length) * 100}%` }}
          />
        </div>
      </div>

      {/* SINGLE FIELD WIZARD VIEW */}
      <div
        id={`wizard-panel-${activeHC.id}`}
        role="tabpanel"
        aria-labelledby={`wizard-tab-${activeHC.id}-${currentStep}`}
        className="mt-5 rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor={`wizard-${activeHC.id}-${currentField.key}`}
            className="block font-serif text-lg font-bold text-[#0D1B2A]"
          >
            {currentField.label}
            {!currentField.required && (
              <span className="ml-2 text-xs font-sans font-normal text-[#526071]">（選填）</span>
            )}
          </label>
          <span className="font-mono text-xs text-[#967121] tabular-nums">
            STEP {currentStep + 1} / {fields.length}
          </span>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-[#526071]">{currentField.helperText}</p>

        {currentField.inputType === 'textarea' ? (
          <textarea
            id={`wizard-${activeHC.id}-${currentField.key}`}
            rows={5}
            value={currentValue}
            onChange={(e) => handleFieldChange(e.target.value)}
            placeholder={currentField.placeholder}
            className="mt-4 w-full rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] p-4 text-base leading-relaxed text-[#162230] placeholder:text-[#82909E] focus:border-[#C49A3D] focus:outline-none"
          />
        ) : (
          <input
            id={`wizard-${activeHC.id}-${currentField.key}`}
            type="text"
            value={currentValue}
            onChange={(e) => handleFieldChange(e.target.value)}
            placeholder={currentField.placeholder}
            className="mt-4 w-full rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] px-4 py-3 text-base text-[#162230] placeholder:text-[#82909E] focus:border-[#C49A3D] focus:outline-none"
          />
        )}

        {piiWarning && (
          <div role="alert" className="mt-3 flex items-center gap-2 rounded-lg border border-[#A63A3A]/40 bg-[#FFF5F5] px-3.5 py-2.5 text-sm text-[#A63A3A]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{piiWarning}</span>
          </div>
        )}

        {/* Clear Prev / Step Counter / Next Navigation Bar */}
        <nav
          aria-label="任務卡步驟導覽列"
          className="mt-5 flex items-center justify-between gap-3 border-t border-[#D8D2C3]/70 pt-4"
        >
          <button
            type="button"
            disabled={isFirstStep}
            onClick={() => setStep(currentStep - 1)}
            aria-label={isFirstStep ? '上一步（已位於第一步）' : `上一步，前往第 ${currentStep} 步`}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#0D1B2A] disabled:opacity-40 hover:bg-[#ECE8DD] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" />
            上一步
          </button>

          <span className="text-xs font-mono font-medium text-[#526071] tabular-nums">
            {currentStep + 1} / {fields.length}
          </span>

          {!isLastStep ? (
            <button
              type="button"
              onClick={() => setStep(currentStep + 1)}
              aria-label={`下一步，前往第 ${currentStep + 2} 步`}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#0D1B2A] px-5 py-2 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] cursor-pointer whitespace-nowrap"
            >
              下一步
              <ChevronRight className="h-4 w-4 shrink-0 text-[#C49A3D]" />
            </button>
          ) : (
            <div className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#1E6B4B]/30 bg-[#FFFFFF] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#1E6B4B] whitespace-nowrap">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {allRequiredFilled ? '已完成所有步驟' : '最後一步（請補齊必填）'}
            </div>
          )}
        </nav>
      </div>

      {/* Action Buttons */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECE8DD] pt-5">
        {mode === 'independent' ? (
          <div className="flex items-center gap-2 text-sm text-[#526071]">
            <Lock className="h-4 w-4 text-[#967121]" />
            <span>目前為「獨立模式」：AI 夥伴檢視已關閉，請先依自己的筆記與知識卡獨立完成。</span>
          </div>
        ) : (
          <button
            type="button"
            disabled={loadingReview || !allRequiredFilled || Boolean(piiWarning)}
            onClick={handleAskAiReview}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0D1B2A] px-5 py-2.5 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
          >
            <Sparkles className="h-4 w-4 text-[#C49A3D]" />
            {loadingReview ? 'AI 夥伴檢視中...' : '請 AI 夥伴檢視此卡'}
          </button>
        )}

        <button
          type="button"
          disabled={loadingEval || !allRequiredFilled || mode === 'independent'}
          onClick={handleRubricEvaluate}
          className="inline-flex items-center gap-2 rounded-lg border border-[#C49A3D] bg-[#FFFFFF] px-4 py-2.5 text-sm font-medium text-[#0D1B2A] hover:bg-[#F7F5EE] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
          title={mode === 'independent' ? '獨立模式完成後可切換至人機協作子任務進行評量' : ''}
        >
          <Award className="h-4 w-4 text-[#C49A3D]" />
          {loadingEval ? '評量計算中...' : '產出 Rubric 初評建議'}
        </button>
      </div>

      {errorMsg && (
        <div className="mt-4 rounded-lg border border-[#A63A3A]/40 bg-[#FFF5F5] p-3.5 text-sm text-[#A63A3A]">
          {errorMsg}
        </div>
      )}

      {currentReview && (
        <div className="mt-5 rounded-xl border border-[#C49A3D]/50 bg-[#F7F5EE] p-5">
          <div className="text-xs font-semibold text-[#967121]">AI 夥伴檢視建議</div>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#162230]">
            {currentReview}
          </p>
        </div>
      )}

      {currentEval && (
        <div className="mt-5 rounded-xl border border-[#D8D2C3] bg-[#0D1B2A] p-5 text-[#F7F5EE]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#C49A3D]">
              5 分制 Rubric 初評建議（教師可於後台覆寫）
            </span>
            <span className="font-mono text-lg font-bold text-[#C49A3D] tabular-nums">
              {currentEval.teacherScore !== undefined
                ? `${currentEval.teacherScore} / 5 分`
                : currentEval.score !== null
                ? `${currentEval.score} / 5 分`
                : '證據不足（尚未給分）'}
            </span>
          </div>
          <p className="mt-2 text-xs text-[#CBD5E1]">引用證據：「{currentEval.evidence}」</p>
          <p className="mt-2 text-sm leading-relaxed text-[#F7F5EE]">{currentEval.feedback}</p>
          <p className="mt-2 text-xs font-medium text-[#C49A3D]">下一步建議：{currentEval.nextStep}</p>
        </div>
      )}
    </div>
  );
};
