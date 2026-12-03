import React, { useState } from 'react';
import { AlertTriangle, Download, Lock, Send, Sparkles } from 'lucide-react';
import { chatWithAgent, generateAiModeSolution } from '../../services/geminiService';
import type {
  AgentConfig,
  AgentId,
  ChatMessage,
  ScenarioConfig,
  SubtaskConfig,
  TaskMode,
} from '../../types/minerva';
import { detectPotentialPII } from '../../utils/privacy';

interface AgentChatPanelProps {
  scenario: ScenarioConfig;
  subtask: SubtaskConfig;
  mode: TaskMode;
  agents: AgentConfig[];
  conversations: Record<string, ChatMessage[]>;
  aiModeResponse?: { aiSolution: string; agree: 'agree' | 'partial' | 'disagree' | ''; reason: string };
  onAppendMessages: (agentId: AgentId, newMessages: ChatMessage[]) => void;
  onSaveAiModeResponse: (data: {
    aiSolution: string;
    agree: 'agree' | 'partial' | 'disagree' | '';
    reason: string;
  }) => void;
}

export const AgentChatPanel: React.FC<AgentChatPanelProps> = ({
  scenario,
  subtask,
  mode,
  agents,
  conversations,
  aiModeResponse,
  onAppendMessages,
  onSaveAiModeResponse,
}) => {
  const [selectedAgentId, setSelectedAgentId] = useState<AgentId>('xiaoshu');
  const [preliminaryThought, setPreliminaryThought] = useState('');
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [piiWarning, setPiiWarning] = useState<string | null>(null);

  const selectedAgent = agents.find((a) => a.id === selectedAgentId) || agents[0];
  const convKey = `${scenario.id}:${selectedAgentId}`;
  const messages = conversations[convKey] || [];

  if (mode === 'independent') {
    return (
      <div className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 sm:p-7">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#0D1B2A] text-[#C49A3D]">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-serif text-xl font-bold text-[#0D1B2A]">
              獨立模式：已關閉 AI 對話
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#3B4A5A]">
              本子任務由教師指定為「獨立模式」，系統已暫停所有 AI 聊天室功能。請專心閱讀知識卡與資料表，運用自己的觀察完成任務精靈卡片。
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'ai_only') {
    const current = aiModeResponse || { aiSolution: '', agree: '', reason: '' };

    const handleGenerateAiSolution = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await generateAiModeSolution({
          scenarioId: scenario.id,
          subtaskTitle: subtask.title,
          subtaskDescription: subtask.description,
          hcs: subtask.hcs,
          scenarioBriefing: scenario.briefing,
          referenceData: scenario.referenceData,
          knowledgeCards: scenario.knowledgeCards,
          dataTables: scenario.dataTables,
        });
        onSaveAiModeResponse({ ...current, aiSolution: res.aiSolution });
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : '無法產生 AI 解答，請稍後再試。');
      } finally {
        setLoading(false);
      }
    };

    const handleExportAiModeMarkdown = () => {
      const agreeMap = {
        agree: '完全同意',
        partial: '部分同意、部分保留',
        disagree: '不同意',
        '': '尚未選擇',
      };
      const md = [
        `# AI 模式思辨紀錄`,
        '',
        `- **任務情境**：${scenario.title}`,
        `- **子任務**：${subtask.title}`,
        `- **匯出時間**：${new Date().toLocaleString('zh-TW')}`,
        '',
        `## AI 產生的完整解答`,
        '',
        current.aiSolution || '（尚未讀取解答）',
        '',
        `## 我的獨立判讀與立場`,
        '',
        `- **立場判斷**：${agreeMap[current.agree]}`,
        '',
        current.reason || '（尚未填寫理由）',
        '',
      ].join('\n');
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ai-mode-${subtask.id}.md`;
      a.click();
      URL.revokeObjectURL(url);
    };

    return (
      <div className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#967121]">AI 模式 · 批判性閱讀與檢核</div>
            <h3 className="mt-1 font-serif text-xl font-bold text-[#0D1B2A]">
              閱讀 AI 完整解答並做出獨立判斷
            </h3>
            <p className="mt-1 text-sm text-[#526071]">
              在此模式中，AI 不接受即時對話；請先產生 AI 示範解答，再寫下「我是否同意、為什麼」。
            </p>
          </div>
          <button
            type="button"
            disabled={!current.aiSolution}
            onClick={handleExportAiModeMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D1B2A] bg-[#F7F5EE] px-3.5 py-2 text-xs font-medium text-[#0D1B2A] hover:bg-[#ECE8DD] disabled:opacity-45 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[#967121]" />
            匯出對話紀錄 (.md)
          </button>
        </div>

        {!current.aiSolution ? (
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerateAiSolution}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0D1B2A] px-5 py-3 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="h-4 w-4 text-[#C49A3D]" />
            {loading ? '正在產生 AI 完整解答...' : '讀取 AI 完整解答'}
          </button>
        ) : (
          <div className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-5">
            <div className="text-xs font-semibold text-[#967121]">AI 產生的完整解答</div>
            <div className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#162230]">
              {current.aiSolution}
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg border border-[#A63A3A]/40 bg-[#FFF5F5] p-3 text-sm text-[#A63A3A]">
            {errorMsg}
          </div>
        )}

        <div className="border-t border-[#ECE8DD] pt-4 space-y-4">
          <div>
            <span className="block text-sm font-semibold text-[#0D1B2A]">
              你是否同意這份 AI 解答？
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {([
                { id: 'agree', label: '完全同意' },
                { id: 'partial', label: '部分同意、部分保留' },
                { id: 'disagree', label: '不同意' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSaveAiModeResponse({ ...current, agree: opt.id })}
                  className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
                    current.agree === opt.id
                      ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                      : 'border border-[#D8D2C3] bg-[#FFFFFF] text-[#3B4A5A] hover:bg-[#F7F5EE]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="ai-mode-reason" className="block text-sm font-semibold text-[#0D1B2A]">
              為什麼？（請引用知識卡或資料表編號，或指出 AI 忽略的限制）
            </label>
            <textarea
              id="ai-mode-reason"
              rows={4}
              value={current.reason}
              onChange={(e) => {
                setPiiWarning(detectPotentialPII(e.target.value));
                onSaveAiModeResponse({ ...current, reason: e.target.value });
              }}
              placeholder="例如：我部分同意，但 AI 忽略了 [H1] 的停班成本或 [R3] 監測缺口..."
              className="mt-2 w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-3.5 text-sm leading-relaxed text-[#162230] focus:border-[#C49A3D] focus:outline-none"
            />
          </div>
        </div>
      </div>
    );
  }

  const usedTrapIds = Array.from(
    new Set(messages.flatMap((m) => (Array.isArray(m.trapsUsed) ? m.trapsUsed : [])))
  );

  const canSendHumanAi =
    preliminaryThought.trim().length >= 5 && inputText.trim().length > 0 && !piiWarning && !loading;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSendHumanAi) return;

    const combinedCheck = detectPotentialPII(`${preliminaryThought} ${inputText}`);
    if (combinedCheck) {
      setPiiWarning(combinedCheck);
      return;
    }

    const studentMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'student',
      agentId: selectedAgentId,
      text: inputText.trim(),
      preliminaryThought: preliminaryThought.trim(),
      mode: 'human_ai',
      timestamp: Date.now(),
    };

    const nextHistory = [...messages, studentMsg];
    onAppendMessages(selectedAgentId, [studentMsg]);
    setInputText('');
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await chatWithAgent({
        agentId: selectedAgentId,
        scenarioId: scenario.id,
        messages: nextHistory.map((m) => ({
          role: m.role,
          text: m.preliminaryThought
            ? `[學生初步想法：${m.preliminaryThought}]\n學生提問／推論：${m.text}`
            : m.text,
        })),
        scenarioBriefing: scenario.briefing,
        referenceData: scenario.referenceData,
        knowledgeCards: scenario.knowledgeCards,
        dataTables: scenario.dataTables,
        mode,
        hcFocus: subtask.hcs.map((h) => `#${h}`),
        errorDifficulty: scenario.defaultErrorDifficulty,
        usedTrapIds,
        traps: scenario.isDemo ? undefined : scenario.traps,
        trapSets: scenario.isDemo ? undefined : scenario.trapSets,
        embeddedErrors: scenario.isDemo ? undefined : scenario.embeddedErrors,
      });

      const agentMsg: ChatMessage = {
        id: `msg-${Date.now() + 1}`,
        role: 'agent',
        agentId: selectedAgentId,
        text: res.reply,
        trapsUsed: res.traps_used && res.traps_used.length > 0 ? res.traps_used : undefined,
        timestamp: Date.now(),
      };
      onAppendMessages(selectedAgentId, [agentMsg]);
      setPreliminaryThought('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '無法連線至 AI 夥伴，請稍後再試。');
    } finally {
      setLoading(false);
    }
  };

  const handleExportChatMarkdown = () => {
    const lines: string[] = [
      `# AI 夥伴思辨對話紀錄 — ${selectedAgent.name}`,
      '',
      `- **任務情境**：${scenario.title}`,
      `- **子任務**：${subtask.title}`,
      `- **AI 夥伴**：${selectedAgent.name}（${selectedAgent.title}）`,
      `- **匯出時間**：${new Date().toLocaleString('zh-TW')}`,
      '',
      '---',
      '',
    ];

    messages.forEach((m) => {
      const timeStr = new Date(m.timestamp).toLocaleTimeString('zh-TW', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const speaker = m.role === 'student' ? '學生' : selectedAgent.name;
      lines.push(`### ${speaker}（${timeStr}）`);
      lines.push('');
      if (m.preliminaryThought) {
        lines.push(`> **送出前初步想法**：${m.preliminaryThought}`);
        lines.push('');
      }
      lines.push(m.text);
      lines.push('');
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat-${selectedAgent.id}-${scenario.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 sm:p-7 flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECE8DD] pb-4">
        <div>
          <div className="text-xs font-mono text-[#967121]">人機協作模式 · 三位書院 AI 夥伴</div>
          <h3 className="mt-0.5 font-serif text-xl font-bold text-[#0D1B2A]">
            {selectedAgent.name}（{selectedAgent.title}）
          </h3>
        </div>
        <button
          type="button"
          disabled={messages.length === 0}
          onClick={handleExportChatMarkdown}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D1B2A] bg-[#F7F5EE] px-3.5 py-2 text-xs font-medium text-[#0D1B2A] hover:bg-[#ECE8DD] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5 text-[#967121]" />
          匯出對話紀錄 (.md)
        </button>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {agents.map((ag) => (
          <button
            key={ag.id}
            type="button"
            onClick={() => {
              setSelectedAgentId(ag.id);
              setErrorMsg(null);
            }}
            className={`flex items-center gap-2.5 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
              ag.id === selectedAgentId
                ? 'border-[#C49A3D] bg-[#0D1B2A] text-[#F7F5EE]'
                : 'border-[#D8D2C3] bg-[#F7F5EE] text-[#162230] hover:bg-[#ECE8DD]'
            }`}
          >
            <img
              src={ag.avatar}
              alt={ag.name}
              referrerPolicy="no-referrer"
              className="h-10 w-10 shrink-0 rounded-md object-cover bg-[#13263B]"
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold">{ag.name}</div>
              <div
                className={`truncate text-xs ${
                  ag.id === selectedAgentId ? 'text-[#CBD5E1]' : 'text-[#526071]'
                }`}
              >
                {ag.id === 'xiaoshu' ? '只查資料' : ag.id === 'dr_shi' ? '蘇格拉底' : '臥底記者'}
              </div>
            </div>
          </button>
        ))}
      </div>

      <p className="mt-3 text-xs leading-relaxed text-[#526071]">{selectedAgent.roleSummary}</p>

      <div className="mt-4 max-h-80 min-h-48 overflow-y-auto space-y-3 rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-4">
        {messages.length === 0 ? (
          <p className="text-sm text-[#526071]">
            尚未開始對話。請先在下方寫下「我的初步想法」，再向 {selectedAgent.name} 提問或討論！
          </p>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-lg p-3.5 text-sm leading-relaxed ${
                m.role === 'student'
                  ? 'ml-6 border border-[#0D1B2A]/20 bg-[#FFFFFF] text-[#162230]'
                  : 'mr-6 border border-[#C49A3D]/40 bg-[#0D1B2A] text-[#F7F5EE]'
              }`}
            >
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className={m.role === 'student' ? 'font-semibold text-[#0D1B2A]' : 'font-semibold text-[#C49A3D]'}>
                  {m.role === 'student' ? '你的發言' : selectedAgent.name}
                </span>
                <span className="font-mono opacity-70">
                  {new Date(m.timestamp).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              {m.preliminaryThought && (
                <div className="mb-2 rounded bg-[#F7F5EE] px-2.5 py-1.5 text-xs text-[#526071]">
                  初步想法：{m.preliminaryThought}
                </div>
              )}
              <div className="whitespace-pre-wrap">{m.text}</div>
            </div>
          ))
        )}
      </div>

      {errorMsg && (
        <div className="mt-3 rounded-lg border border-[#A63A3A]/40 bg-[#FFF5F5] p-3 text-sm text-[#A63A3A]">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSend} className="mt-4 space-y-3">
        <div>
          <label htmlFor="prelim-thought" className="block text-xs font-semibold text-[#967121]">
            第一步（必填）：送出給 AI 前，請先寫下你自己的初步想法（至少 5 字）
          </label>
          <input
            id="prelim-thought"
            type="text"
            value={preliminaryThought}
            onChange={(e) => {
              setPiiWarning(detectPotentialPII(`${e.target.value} ${inputText}`));
              setPreliminaryThought(e.target.value);
            }}
            placeholder="例如：對照 [D02] 與 [D03]，我覺得社團忽略了隨機基準線..."
            className="mt-1.5 w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-3.5 py-2 text-sm text-[#162230] focus:border-[#C49A3D] focus:outline-none"
          />
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => {
              setPiiWarning(detectPotentialPII(`${preliminaryThought} ${e.target.value}`));
              setInputText(e.target.value);
            }}
            placeholder={`輸入要問 ${selectedAgent.name} 的問題或推論...`}
            className="flex-1 rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#162230] focus:border-[#C49A3D] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!canSendHumanAi}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D1B2A] px-4 py-2.5 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            <Send className="h-4 w-4 text-[#C49A3D]" />
            {loading ? '傳送中' : '送出'}
          </button>
        </div>

        {piiWarning && (
          <div className="flex items-center gap-2 rounded-lg border border-[#A63A3A]/40 bg-[#FFF5F5] px-3 py-2 text-xs text-[#A63A3A]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{piiWarning}</span>
          </div>
        )}
      </form>
    </div>
  );
};
