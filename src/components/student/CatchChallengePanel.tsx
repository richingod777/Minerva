import React, { useState } from 'react';
import { Award, CheckCircle2, Eye, Flag, Search, Sparkles } from 'lucide-react';
import {
  chatWithAgent,
  evaluateCatchAttempt,
  requestCatchReveal,
} from '../../services/geminiService';
import type {
  AgentConfig,
  CatchAttempt,
  CatchScores,
  CatchVerdict,
  ChatMessage,
  ErrorDifficulty,
  ScenarioConfig,
} from '../../types/minerva';
import { detectPotentialPII } from '../../utils/privacy';

interface CatchChallengePanelProps {
  scenario: ScenarioConfig;
  abaoAgent: AgentConfig;
  abaoMessages: ChatMessage[];
  attempts: CatchAttempt[];
  onAppendAbaoMessage: (msgs: ChatMessage[]) => void;
  onRecordAttempt: (attempt: CatchAttempt) => void;
}

const VERDICT_LABEL: Record<CatchVerdict, string> = {
  full: '完全命中！精準抓包並附有完整證據',
  partial: '部分命中！已指出可疑處，證據或邏輯可再精確',
  miss: '尚未命中核心陷阱，再對照知識卡與資料表檢驗一次',
  false_alarm: '虛驚一場！這句話本身沒有埋入錯誤陷阱',
};

export const CatchChallengePanel: React.FC<CatchChallengePanelProps> = ({
  scenario,
  abaoAgent,
  abaoMessages,
  attempts,
  onAppendAbaoMessage,
  onRecordAttempt,
}) => {
  const [difficulty, setDifficulty] = useState<ErrorDifficulty>(scenario.defaultErrorDifficulty || 'medium');
  const [userPrompt, setUserPrompt] = useState('請阿爆特派員用新聞快報的方式，整理你對這個案件的調查結論與建議！');
  const [loadingChat, setLoadingChat] = useState(false);

  const [selectedMsgId, setSelectedMsgId] = useState('');
  const [quotedSentence, setQuotedSentence] = useState('');
  const [whatIsWrong, setWhatIsWrong] = useState('');
  const [evidence, setEvidence] = useState('');
  const [correctStatement, setCorrectStatement] = useState('');
  const [loadingEval, setLoadingEval] = useState(false);
  const [loadingReveal, setLoadingReveal] = useState(false);

  const [latestJudge, setLatestJudge] = useState<{
    matchedTrapId: string | null;
    verdict: CatchVerdict;
    scores: CatchScores;
    score: number;
    isMatch: boolean;
    feedback: string;
  } | null>(null);
  const [revealText, setRevealText] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const usedTrapIds = Array.from(
    new Set(abaoMessages.flatMap((m) => (Array.isArray(m.trapsUsed) ? m.trapsUsed : [])))
  );
  const caughtIds = Array.from(
    new Set(attempts.map((a) => a.matchedTrapId).filter((id): id is string => Boolean(id)))
  );

  const handleSummonReport = async () => {
    const pii = detectPotentialPII(userPrompt);
    if (pii) {
      setErrorMsg(pii);
      return;
    }
    setLoadingChat(true);
    setErrorMsg(null);
    const studentMsg: ChatMessage = {
      id: `abao-s-${Date.now()}`,
      role: 'student',
      agentId: 'abao',
      text: userPrompt.trim(),
      timestamp: Date.now(),
    };
    const nextHistory = [...abaoMessages, studentMsg];
    onAppendAbaoMessage([studentMsg]);

    try {
      const res = await chatWithAgent({
        agentId: 'abao',
        scenarioId: scenario.id,
        messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        scenarioBriefing: scenario.briefing,
        referenceData: scenario.referenceData,
        knowledgeCards: scenario.knowledgeCards,
        dataTables: scenario.dataTables,
        mode: 'human_ai',
        errorDifficulty: difficulty,
        usedTrapIds,
        caughtIds,
        traps: scenario.isDemo ? undefined : scenario.traps,
        trapSets: scenario.isDemo ? undefined : scenario.trapSets,
        embeddedErrors: scenario.isDemo ? undefined : scenario.embeddedErrors,
      });
      const agentMsg: ChatMessage = {
        id: `abao-a-${Date.now() + 1}`,
        role: 'agent',
        agentId: 'abao',
        text: res.reply,
        trapsUsed: res.traps_used && res.traps_used.length > 0 ? res.traps_used : undefined,
        timestamp: Date.now(),
      };
      onAppendAbaoMessage([agentMsg]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '阿爆連線失敗');
    } finally {
      setLoadingChat(false);
    }
  };

  const splitSentences = (text: string): string[] => {
    return text
      .split(/(?<=[。！？!?])\s*/)
      .map((s) => s.trim())
      .filter((s) => s.length > 4);
  };

  const handleSubmitCatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quotedSentence.trim() || !whatIsWrong.trim() || !evidence.trim() || !correctStatement.trim()) {
      return;
    }
    setLoadingEval(true);
    setErrorMsg(null);
    try {
      const res = await evaluateCatchAttempt({
        scenarioId: scenario.id,
        quotedSentence: quotedSentence.trim(),
        whatIsWrong: whatIsWrong.trim(),
        evidence: evidence.trim(),
        correctStatement: correctStatement.trim(),
        difficulty,
        usedTrapIds,
        traps: scenario.isDemo ? undefined : scenario.traps,
        trapSets: scenario.isDemo ? undefined : scenario.trapSets,
        embeddedErrors: scenario.isDemo ? undefined : scenario.embeddedErrors,
        referenceData: scenario.referenceData,
        knowledgeCards: scenario.knowledgeCards,
        dataTables: scenario.dataTables,
      });

      setLatestJudge({
        matchedTrapId: res.matched_trap_id,
        verdict: res.verdict,
        scores: res.scores,
        score: res.score,
        isMatch: res.isMatch,
        feedback: res.feedback,
      });

      onRecordAttempt({
        id: `catch-${Date.now()}`,
        scenarioId: scenario.id,
        agentMessageId: selectedMsgId || 'manual',
        quotedSentence: quotedSentence.trim(),
        whatIsWrong: whatIsWrong.trim(),
        evidence: evidence.trim(),
        correctStatement: correctStatement.trim(),
        matchedTrapId: res.matched_trap_id,
        verdict: res.verdict,
        scores: res.scores,
        score: res.score,
        isMatch: res.isMatch,
        feedback: res.feedback,
        timestamp: Date.now(),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '抓包評分失敗');
    } finally {
      setLoadingEval(false);
    }
  };

  const handleReveal = async () => {
    setLoadingReveal(true);
    setErrorMsg(null);
    try {
      const nextCaught = latestJudge?.matchedTrapId
        ? Array.from(new Set([...caughtIds, latestJudge.matchedTrapId]))
        : caughtIds;
      const res = await requestCatchReveal({
        scenarioId: scenario.id,
        difficulty,
        usedTrapIds,
        caughtIds: nextCaught,
        traps: scenario.isDemo ? undefined : scenario.traps,
        trapSets: scenario.isDemo ? undefined : scenario.trapSets,
        embeddedErrors: scenario.isDemo ? undefined : scenario.embeddedErrors,
        referenceData: scenario.referenceData,
        knowledgeCards: scenario.knowledgeCards,
        dataTables: scenario.dataTables,
      });
      setRevealText(res.revealText);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '無法揭曉真相');
    } finally {
      setLoadingReveal(false);
    }
  };

  const agentReplies = abaoMessages.filter((m) => m.role === 'agent');

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Undercover Journalist Feed */}
      <div className="lg:col-span-6 space-y-5">
        <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6">
          <div className="flex items-center gap-4">
            <img
              src={abaoAgent.avatar}
              alt="臥底記者阿爆"
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-lg border border-[#C49A3D] object-cover"
            />
            <div>
              <div className="text-xs font-mono text-[#967121]">抓包挑戰 · 辨識 AI 推論盲點</div>
              <h2 className="font-serif text-xl font-bold text-[#0D1B2A]">
                臥底記者「阿爆」的現場快報
              </h2>
              <p className="mt-1 text-xs text-[#526071]">
                阿爆的報導裡偷偷埋入了 1 至 2 個邏輯或數據陷阱，請點選可疑句子提出舉證！
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECE8DD] pt-4">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-medium text-[#526071]">臥底難度：</span>
              {([
                { id: 'easy', label: '簡單' },
                { id: 'medium', label: '中等' },
                { id: 'hard', label: '困難' },
              ] as const).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDifficulty(d.id)}
                  className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                    difficulty === d.id
                      ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                      : 'bg-[#F7F5EE] text-[#3B4A5A]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <input
              type="text"
              value={userPrompt}
              onChange={(e) => setUserPrompt(e.target.value)}
              className="flex-1 rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-3 py-2 text-sm text-[#162230]"
            />
            <button
              type="button"
              disabled={loadingChat}
              onClick={handleSummonReport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D1B2A] px-4 py-2 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4 text-[#C49A3D]" />
              {loadingChat ? '撰稿中...' : '請阿爆報導'}
            </button>
          </div>
        </section>

        {/* Clickable Sentences (only plain reply text shown, never traps_used) */}
        <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0D1B2A]">
            <Search className="h-4 w-4 text-[#C49A3D]" />
            <span>點選阿爆回覆中的任何一句話，即可帶入右側抓包表單：</span>
          </div>

          {agentReplies.length === 0 ? (
            <p className="rounded-lg bg-[#F7F5EE] p-4 text-sm text-[#526071]">
              尚未取得阿爆快報，請點選上方「請阿爆報導」按鈕。
            </p>
          ) : (
            <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
              {agentReplies.map((msg) => (
                <div key={msg.id} className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-4 space-y-2">
                  <div className="text-xs font-mono text-[#967121]">
                    快報時間 {new Date(msg.timestamp).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                  <div className="flex flex-wrap gap-1.5 leading-relaxed">
                    {splitSentences(msg.text).map((sentence, idx) => {
                      const active = quotedSentence === sentence;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setSelectedMsgId(msg.id);
                            setQuotedSentence(sentence);
                          }}
                          className={`rounded px-1.5 py-0.5 text-left text-sm transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0D1B2A] text-[#F7F5EE] ring-2 ring-[#C49A3D]'
                              : 'hover:bg-[#ECE8DD] text-[#162230]'
                          }`}
                        >
                          {sentence}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Right: Catch Submission Form & Judge + Reveal */}
      <div className="lg:col-span-6 space-y-5">
        <form onSubmit={handleSubmitCatch} className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Flag className="h-5 w-5 text-[#C49A3D]" />
            <h3 className="font-serif text-xl font-bold text-[#0D1B2A]">提交抓包舉證單</h3>
          </div>

          <div>
            <label htmlFor="catch-quote" className="block text-sm font-semibold text-[#0D1B2A]">
              1. 我要質疑的句子（點選左側句子或自行貼上）
            </label>
            <textarea
              id="catch-quote"
              rows={2}
              required
              value={quotedSentence}
              onChange={(e) => setQuotedSentence(e.target.value)}
              placeholder="點選左側阿爆報導中的可疑句子..."
              className="mt-1.5 w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-3 text-sm text-[#162230]"
            />
          </div>

          <div>
            <label htmlFor="catch-wrong" className="block text-sm font-semibold text-[#0D1B2A]">
              2. 這句話錯在哪裡？（指出邏輯謬誤或忽略的限制）
            </label>
            <textarea
              id="catch-wrong"
              rows={2}
              required
              value={whatIsWrong}
              onChange={(e) => setWhatIsWrong(e.target.value)}
              placeholder="說明它違反了什麼邏輯、基準線或物理／資源限制..."
              className="mt-1.5 w-full rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] p-3 text-sm text-[#162230]"
            />
          </div>

          <div>
            <label htmlFor="catch-evidence" className="block text-sm font-semibold text-[#0D1B2A]">
              3. 你的證據是什麼？（請引用知識卡或資料表編號，例如 [K2]、[D03]、[P1]）
            </label>
            <input
              id="catch-evidence"
              type="text"
              required
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              placeholder="例如：依據 [D02] 與 [D04]，規模 >= 5.5 實際只命中 4 次..."
              className="mt-1.5 w-full rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] px-3 py-2.5 text-sm text-[#162230]"
            />
          </div>

          <div>
            <label htmlFor="catch-correct" className="block text-sm font-semibold text-[#0D1B2A]">
              4. 正確的說法應該是什麼？
            </label>
            <textarea
              id="catch-correct"
              rows={2}
              required
              value={correctStatement}
              onChange={(e) => setCorrectStatement(e.target.value)}
              placeholder="寫出更嚴謹、符合證據的表述..."
              className="mt-1.5 w-full rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] p-3 text-sm text-[#162230]"
            />
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-[#A63A3A]/40 bg-[#FFF5F5] p-3 text-sm text-[#A63A3A]">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loadingEval}
            className="w-full rounded-lg bg-[#0D1B2A] py-3 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] disabled:opacity-50 cursor-pointer"
          >
            {loadingEval ? '抓包判定器檢核中...' : '送出抓包並評分'}
          </button>
        </form>

        {latestJudge && (
          <section className="rounded-xl border border-[#C49A3D] bg-[#0D1B2A] p-6 text-[#F7F5EE] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-[#C49A3D]">
                {latestJudge.isMatch ? <Award className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
                {VERDICT_LABEL[latestJudge.verdict]}
              </span>
              <span className="font-mono text-lg font-bold tabular-nums">{latestJudge.score} / 8 分</span>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center text-xs">
              {[
                { label: '定位句', val: latestJudge.scores.locate },
                { label: '錯因分析', val: latestJudge.scores.reason },
                { label: '證據引用', val: latestJudge.scores.evidence },
                { label: '正確改寫', val: latestJudge.scores.correction },
              ].map((dim) => (
                <div key={dim.label} className="rounded-lg bg-[#13263B] p-2">
                  <div className="text-[#CBD5E1]">{dim.label}</div>
                  <div className="mt-0.5 font-mono font-bold text-[#C49A3D]">{dim.val}/2</div>
                </div>
              ))}
            </div>

            <p className="text-sm leading-relaxed text-[#E2E8F0]">{latestJudge.feedback}</p>

            <button
              type="button"
              disabled={loadingReveal}
              onClick={handleReveal}
              className="inline-flex items-center gap-2 rounded-lg border border-[#C49A3D] bg-[#13263B] px-4 py-2 text-xs font-semibold text-[#C49A3D] hover:bg-[#1E354D] cursor-pointer"
            >
              <Eye className="h-4 w-4" />
              {loadingReveal ? '阿爆卸下偽裝中...' : '請阿爆卸下偽裝，揭曉本次陷阱與反思題'}
            </button>
          </section>
        )}

        {revealText && (
          <section className="rounded-xl border border-[#C49A3D] bg-[#FFFFFF] p-6 space-y-2">
            <div className="text-xs font-mono font-bold text-[#967121]">阿爆真相揭曉（[[REVEAL]]）</div>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#162230]">{revealText}</p>
          </section>
        )}

        {attempts.length > 0 && (
          <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-5">
            <h4 className="text-sm font-bold text-[#0D1B2A]">本次抓包紀錄（{attempts.length} 筆）</h4>
            <ul className="mt-3 space-y-2 text-xs text-[#3B4A5A]">
              {attempts.map((a) => (
                <li key={a.id} className="flex items-center justify-between border-b border-[#ECE8DD] pb-2">
                  <span className="truncate max-w-xs">{a.quotedSentence}</span>
                  <span className="font-mono font-semibold text-[#0D1B2A]">
                    {a.verdict} · {a.score}/8
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
};
