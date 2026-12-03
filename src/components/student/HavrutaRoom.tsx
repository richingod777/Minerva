import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Download, Play, Pause, RotateCcw, Sparkles, Users, RefreshCw } from 'lucide-react';
import {
  fetchHavrutaRoom,
  postHavrutaUpdate,
  requestHavrutaFeedback,
} from '../../services/geminiService';
import type { HavrutaTurn, ScenarioConfig } from '../../types/minerva';
import { detectPotentialPII } from '../../utils/privacy';
import { VoiceInputHelper } from './VoiceInputHelper';

interface HavrutaRoomProps {
  scenario: ScenarioConfig;
  studentCodename: string;
  turns: HavrutaTurn[];
  onSaveTurns: (turns: HavrutaTurn[]) => void;
}

const STEPS: Array<{
  step: 1 | 2 | 3 | 4;
  title: string;
  suggestedSeconds: number;
  desc: string;
  aiActionLabel: string;
}> = [
  {
    step: 1,
    title: '步驟 1：陳述與重述',
    suggestedSeconds: 300,
    desc: '同學 A 說明觀點，同學 B（或 C）用自己的話重述一次；完成後請 AI 檢視重述是否準確。',
    aiActionLabel: '請 AI 檢視重述是否準確',
  },
  {
    step: 2,
    title: '步驟 2：追問與邏輯質疑',
    suggestedSeconds: 360,
    desc: '同學 B 針對前提與證據進行追問；可請老地質學家「石博士」提供追問句型建議。',
    aiActionLabel: '請石博士提供追問句型',
  },
  {
    step: 3,
    title: '步驟 3：觀點碰撞',
    suggestedSeconds: 300,
    desc: '小組成員互相辯證不同假說，並邀請「阿爆」以反方視角提出質疑。',
    aiActionLabel: '請阿爆提出反方視角',
  },
  {
    step: 4,
    title: '步驟 4：總結與深化',
    suggestedSeconds: 300,
    desc: '小組共同寫下結論，由 AI 協助指出尚未被證據完全檢驗的假設。',
    aiActionLabel: '請 AI 指出尚未檢驗的假設',
  },
];

export const HavrutaRoom: React.FC<HavrutaRoomProps> = ({
  scenario,
  studentCodename,
  turns,
  onSaveTurns,
}) => {
  const [collabMode, setCollabMode] = useState<'same_device' | 'cross_device'>('same_device');
  const [roomCode, setRoomCode] = useState('');
  const [joinedRoom, setJoinedRoom] = useState<string | null>(null);
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4>(1);
  const [speakerRole, setSpeakerRole] = useState('A 同學');
  const [draftText, setDraftText] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);
  const [loadingAI, setLoadingAI] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const currentStepInfo = STEPS.find((s) => s.step === activeStep) || STEPS[0];
  const logContainerRef = useRef<HTMLDivElement | null>(null);
  const onSaveTurnsRef = useRef(onSaveTurns);
  useEffect(() => {
    onSaveTurnsRef.current = onSaveTurns;
  }, [onSaveTurns]);

  // Countdown timer
  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  // Cross-device room polling
  useEffect(() => {
    if (collabMode !== 'cross_device' || !joinedRoom) return;
    let active = true;
    const sync = async () => {
      try {
        const res = await fetchHavrutaRoom(joinedRoom);
        if (active && res.room) {
          onSaveTurnsRef.current(res.room.turns);
        }
      } catch {
        // silent background poll retry
      }
    };
    sync();
    const interval = setInterval(sync, 3000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [collabMode, joinedRoom]);

  const handleSelectStep = (stepNum: 1 | 2 | 3 | 4) => {
    setActiveStep(stepNum);
    const info = STEPS.find((s) => s.step === stepNum);
    setSecondsLeft(info?.suggestedSeconds || 300);
    setTimerRunning(false);
  };

  const handleJoinRoom = async () => {
    const clean = roomCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!clean) {
      setErrorMsg('請輸入英數字組成的小組代碼（例如 H101A）。');
      return;
    }
    setErrorMsg(null);
    setJoinedRoom(clean);
    try {
      const res = await postHavrutaUpdate(clean, { scenarioId: scenario.id, step: activeStep });
      onSaveTurns(res.room.turns);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '無法加入同步室');
    }
  };

  const handleAddTurn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftText.trim()) return;
    const pii = detectPotentialPII(draftText);
    if (pii) {
      setErrorMsg(pii);
      return;
    }
    setErrorMsg(null);

    const newTurn: HavrutaTurn = {
      id: `hav-${Date.now()}`,
      step: activeStep,
      speaker: collabMode === 'same_device' ? speakerRole : `${studentCodename} (${speakerRole})`,
      role: 'student',
      text: draftText.trim(),
      timestamp: Date.now(),
    };

    const nextTurns = [...turns, newTurn];
    onSaveTurns(nextTurns);
    setDraftText('');

    if (collabMode === 'cross_device' && joinedRoom) {
      try {
        const res = await postHavrutaUpdate(joinedRoom, {
          scenarioId: scenario.id,
          step: activeStep,
          turn: newTurn,
        });
        onSaveTurns(res.room.turns);
      } catch {
        // local turn kept
      }
    }
  };

  const handleAskStepAI = async () => {
    setLoadingAI(true);
    setErrorMsg(null);
    try {
      const stepTurns = turns.filter((t) => t.step === activeStep);
      const res = await requestHavrutaFeedback({
        scenarioId: scenario.id,
        step: activeStep,
        turns: stepTurns.length > 0 ? stepTurns : turns.slice(-4),
        scenarioBriefing: scenario.briefing || scenario.brief || '',
        referenceData: scenario.referenceData,
        knowledgeCards: scenario.knowledgeCards,
        dataTables: scenario.dataTables,
      });

      const replyText = (res.reply || '').trim();
      if (!replyText) {
        setErrorMsg('AI 夥伴本次未回傳有效文字內容，請再點一次重試。');
        return;
      }

      const aiTurn: HavrutaTurn = {
        id: `hav-ai-${Date.now()}`,
        step: activeStep,
        speaker: activeStep === 2 ? '石博士（AI 追問夥伴）' : activeStep === 3 ? '阿爆（AI 反方視角）' : 'AI 夥伴',
        role: 'ai',
        text: replyText,
        timestamp: Date.now(),
      };
      onSaveTurns([...turns, aiTurn]);

      if (collabMode === 'cross_device' && joinedRoom) {
        try {
          await postHavrutaUpdate(joinedRoom, {
            scenarioId: scenario.id,
            step: activeStep,
            turn: aiTurn,
          });
        } catch {
          // local turn kept
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI 夥伴回覆失敗');
    } finally {
      setLoadingAI(false);
    }
  };

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const visibleTurns = turns.filter((t) => t.step === activeStep);

  useEffect(() => {
    const el = logContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [visibleTurns.length, activeStep]);

  const handleExportMarkdown = () => {
    const lines: string[] = [
      `# 哈柏露塔（Havruta）思辨對話紀錄`,
      '',
      `- **任務情境**：${scenario.title}`,
      `- **記錄者代號**：${studentCodename}`,
      `- **匯出時間**：${new Date().toLocaleString('zh-TW')}`,
      '',
    ];

    STEPS.forEach((s) => {
      const stepTurns = turns.filter((t) => t.step === s.step);
      lines.push(`## ${s.title}`);
      lines.push('');
      if (stepTurns.length === 0) {
        lines.push('（此步驟尚無對話紀錄）');
        lines.push('');
      } else {
        stepTurns.forEach((t) => {
          const timeStr = new Date(t.timestamp).toLocaleTimeString('zh-TW', {
            hour: '2-digit',
            minute: '2-digit',
          });
          lines.push(`### ${t.speaker} · ${timeStr}`);
          lines.push('');
          lines.push(t.text);
          lines.push('');
        });
      }
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `havruta-${scenario.id}-${studentCodename}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Mode Switch & Countdown Header */}
      <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#967121]">哈柏露塔（Havruta）四人思辨室</div>
            <h2 className="mt-1 font-serif text-2xl font-bold text-[#0D1B2A]">
              2 至 3 位夥伴 ＋ 1 位 AI 思考夥伴
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={turns.length === 0}
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-2 rounded-lg border border-[#0D1B2A] bg-[#F7F5EE] px-4 py-2.5 text-sm font-medium text-[#0D1B2A] hover:bg-[#ECE8DD] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Download className="h-4 w-4 text-[#967121]" />
              匯出對話紀錄 (.md)
            </button>

            {/* Countdown Timer */}
            <div className="flex items-center gap-3 rounded-xl border border-[#D8D2C3] bg-[#0D1B2A] px-4 py-2.5 text-[#F7F5EE]">
              <span className="text-xs text-[#C49A3D]">建議時間</span>
              <span className="font-mono text-xl font-bold tabular-nums">{formatClock(secondsLeft)}</span>
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                aria-label={timerRunning ? '暫停計時' : '開始計時'}
                className="rounded p-1 hover:bg-[#13263B] cursor-pointer"
              >
                {timerRunning ? <Pause className="h-4 w-4 text-[#C49A3D]" /> : <Play className="h-4 w-4 text-[#C49A3D]" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setSecondsLeft(currentStepInfo.suggestedSeconds);
                }}
                aria-label="重設計時"
                className="rounded p-1 hover:bg-[#13263B] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4 text-[#CBD5E1]" />
              </button>
            </div>
          </div>
        </div>

        {/* Device Mode Toggle */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#ECE8DD] pt-4">
          <div className="flex items-center gap-2 rounded-lg bg-[#ECE8DD] p-1">
            <button
              type="button"
              onClick={() => setCollabMode('same_device')}
              className={`rounded-md px-3.5 py-1.5 text-sm font-medium cursor-pointer ${
                collabMode === 'same_device' ? 'bg-[#0D1B2A] text-[#F7F5EE]' : 'text-[#3B4A5A]'
              }`}
            >
              同裝置輪流發言
            </button>
            <button
              type="button"
              onClick={() => setCollabMode('cross_device')}
              className={`rounded-md px-3.5 py-1.5 text-sm font-medium cursor-pointer ${
                collabMode === 'cross_device' ? 'bg-[#0D1B2A] text-[#F7F5EE]' : 'text-[#3B4A5A]'
              }`}
            >
              跨裝置同步小組代碼
            </button>
          </div>

          {collabMode === 'cross_device' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value)}
                placeholder="輸入小組代碼如 H101A"
                className="rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-3 py-1.5 text-sm font-mono uppercase text-[#0D1B2A]"
              />
              <button
                type="button"
                onClick={handleJoinRoom}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D1B2A] px-3.5 py-1.5 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] cursor-pointer"
              >
                <Users className="h-4 w-4 text-[#C49A3D]" />
                {joinedRoom ? `已同步：${joinedRoom}` : '加入同步室'}
              </button>
              {joinedRoom && (
                <span className="inline-flex items-center gap-1 text-xs text-[#1E6B4B]">
                  <RefreshCw className="h-3.5 w-3.5" />
                  自動同步中
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 4-Step Tabs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s) => (
          <button
            key={s.step}
            type="button"
            onClick={() => handleSelectStep(s.step)}
            className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
              activeStep === s.step
                ? 'border-[#C49A3D] bg-[#0D1B2A] text-[#F7F5EE]'
                : 'border-[#D8D2C3] bg-[#FFFFFF] text-[#162230] hover:bg-[#F7F5EE]'
            }`}
          >
            <div className={`text-xs font-mono ${activeStep === s.step ? 'text-[#C49A3D]' : 'text-[#967121]'}`}>
              STEP 0{s.step}
            </div>
            <div className="mt-1 font-serif text-base font-bold">{s.title.replace(/^步驟 \d+：/, '')}</div>
          </button>
        ))}
      </div>

      {/* Active Step Workspace */}
      <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="font-serif text-xl font-bold text-[#0D1B2A]">{currentStepInfo.title}</h3>
            <p className="mt-1 text-sm text-[#3B4A5A]">{currentStepInfo.desc}</p>
          </div>
          <button
            type="button"
            disabled={loadingAI}
            onClick={handleAskStepAI}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0D1B2A] px-4 py-2.5 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4 text-[#C49A3D]" />
            {loadingAI ? 'AI 夥伴思考中...' : currentStepInfo.aiActionLabel}
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-[#A63A3A]/40 bg-[#FFF5F5] p-3 text-sm text-[#A63A3A]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Turn Log */}
        <div
          ref={logContainerRef}
          className="max-h-80 min-h-40 overflow-y-auto space-y-3 rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-4"
        >
          {visibleTurns.length === 0 ? (
            <p className="text-sm text-[#526071]">
              本步驟尚無發言紀錄。請由「A 同學 / B 同學 / C 同學」輪流輸入觀點與重述，或直接點擊右上角按鈕呼叫 AI 夥伴。
            </p>
          ) : (
            visibleTurns.map((t) => (
              <div
                key={t.id}
                className={`rounded-lg p-3.5 text-sm leading-relaxed ${
                  t.role === 'ai'
                    ? 'border border-[#C49A3D]/50 bg-[#0D1B2A] text-[#F7F5EE]'
                    : 'border border-[#D8D2C3] bg-[#FFFFFF] text-[#162230]'
                }`}
              >
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className={t.role === 'ai' ? 'font-semibold text-[#C49A3D]' : 'font-semibold text-[#0D1B2A]'}>
                    {t.speaker}
                  </span>
                  <span className="font-mono opacity-70">
                    {new Date(t.timestamp).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="whitespace-pre-wrap">{t.text}</div>
              </div>
            ))
          )}
        </div>

        {/* Turn Composer */}
        <form onSubmit={handleAddTurn} className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#526071]">目前發言角色：</span>
            {['A 同學', 'B 同學', 'C 同學'].map((roleName) => (
              <button
                key={roleName}
                type="button"
                onClick={() => setSpeakerRole(roleName)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  speakerRole === roleName
                    ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                    : 'border border-[#D8D2C3] bg-[#F7F5EE] text-[#3B4A5A]'
                }`}
              >
                {roleName}
              </button>
            ))}
          </div>

          <VoiceInputHelper
            value={draftText}
            onChange={setDraftText}
            defaultDurationSeconds={60}
            durationOptions={[60, 90, 120]}
            label={`語音輸入助手（${speakerRole} 發言）`}
            compact
          />

          <div className="flex flex-col sm:flex-row gap-2">
            <textarea
              rows={2}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder={`以 ${speakerRole} 身分輸入或語音口述陳述、重述、追問或共同結論...`}
              className="flex-1 rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] p-3 text-sm text-[#162230] focus:border-[#C49A3D] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draftText.trim()}
              className="rounded-lg bg-[#0D1B2A] px-5 py-2.5 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] disabled:opacity-45 cursor-pointer sm:self-end whitespace-nowrap"
            >
              送出發言
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
