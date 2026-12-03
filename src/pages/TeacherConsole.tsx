import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Library,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { InteractiveTutorial } from '../components/InteractiveTutorial';
import { Minerva115Catalog } from '../components/Minerva115Catalog';
import { TopBar } from '../components/TopBar';
import {
  analyzeDialogueAsTeacher,
  chatWithAgent,
  generateScenarioDraftAsTeacher,
} from '../services/geminiService';
import {
  exportAllDataAsJSON,
  exportQualitativeCSV,
  storageAdapter,
} from '../services/storageAdapter';
import type {
  AgentConfig,
  AgentId,
  DifficultyLabel,
  ErrorDifficulty,
  EvaluatorConfig,
  HCConfig,
  HCId,
  ScenarioConfig,
  StudentRecord,
  TaskMode,
} from '../types/minerva';

interface TeacherConsoleProps {
  hcs: HCConfig[];
  agents: AgentConfig[];
  scenarios: ScenarioConfig[];
  onSaveScenarios: (next: ScenarioConfig[]) => void;
  onSaveAgents: (next: AgentConfig[]) => void;
}

type TeacherTab =
  | 'overview'
  | 'dialogues'
  | 'modes'
  | 'quizzes'
  | 'scenarios'
  | 'agents'
  | 'grading'
  | 'export'
  | 'catalog115'
  | 'tutorial';

export const TeacherConsole: React.FC<TeacherConsoleProps> = ({
  hcs,
  agents,
  scenarios,
  onSaveScenarios,
  onSaveAgents,
}) => {
  const [activeTab, setActiveTab] = useState<TeacherTab>('overview');
  const [studentsMap, setStudentsMap] = useState<Record<string, StudentRecord>>(() =>
    storageAdapter.getStudents()
  );

  // Refresh students whenever tab switches
  useEffect(() => {
    setStudentsMap(storageAdapter.getStudents());
  }, [activeTab]);

  const students = useMemo(() => Object.values(studentsMap), [studentsMap]);

  // Dialogue Inspector State
  const [selectedStudentKey, setSelectedStudentKey] = useState<string>('');
  const [inspectConvKey, setInspectConvKey] = useState<string>('');
  const [loadingBloom, setLoadingBloom] = useState(false);
  const [bloomError, setBloomError] = useState<string | null>(null);

  // Scenario Editor & One-Click Generator State
  const [editingScenarioId, setEditingScenarioId] = useState<string>(scenarios[0]?.id || '');
  const [aiTopic, setAiTopic] = useState('');
  const [aiCategory, setAiCategory] = useState<'地球科學' | '跨域整合'>('地球科學');
  const [aiSelectedHCs, setAiSelectedHCs] = useState<HCId[]>([
    'rightproblem',
    'plausibility',
    'breakitdown',
    'gapanalysis',
  ]);
  const [aiDifficulty, setAiDifficulty] = useState<ErrorDifficulty>('medium');
  const [loadingGenScenario, setLoadingGenScenario] = useState(false);
  const [scenarioMsg, setScenarioMsg] = useState<string | null>(null);
  const [scenarioError, setScenarioError] = useState<string | null>(null);

  // Agent Center & Evaluators & Sandbox Test State
  const [evaluators, setEvaluators] = useState<Record<'catch_judge' | 'hc_grader', EvaluatorConfig>>(() =>
    storageAdapter.getEvaluators()
  );
  const [editingPromptKey, setEditingPromptKey] = useState<AgentId | 'catch_judge' | 'hc_grader'>('dr_shi');
  const [testPrompt, setTestPrompt] = useState('我覺得只要蓋水泥護坡或買地震預測系統，就能零傷亡了！');
  const [testReply, setTestReply] = useState('');
  const [testTrapsUsed, setTestTrapsUsed] = useState<string[]>([]);
  const [loadingTestAgent, setLoadingTestAgent] = useState(false);
  const [agentSaveMsg, setAgentSaveMsg] = useState<string | null>(null);

  // Grading Override State
  const [overrideScores, setOverrideScores] = useState<Record<string, number>>({});
  const [overrideNotes, setOverrideNotes] = useState<Record<string, string>>({});
  const [gradingSavedMsg, setGradingSavedMsg] = useState<string | null>(null);

  // Computed analytics
  const hcClassAverages = hcs.map((hc) => {
    const scores = students.map((st) => {
      const ev = Object.values(st.evaluations).find((e) => e.hc === hc.id);
      return ev ? ev.teacherScore ?? ev.score ?? st.currentScores[hc.id] ?? 1 : st.currentScores[hc.id] ?? 1;
    });
    const avg = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    return {
      name: hc.name,
      avg: Number(avg.toFixed(2)),
    };
  });

  const modeComparisonData = [
    {
      mode: '獨立模式',
      avgMinutes: Number(
        (
          students.reduce((acc, s) => acc + (s.modeTimeSeconds.independent || 0), 0) /
          Math.max(1, students.length) /
          60
        ).toFixed(1)
      ),
      submissions: students.filter((s) => Object.keys(s.taskCardAnswers).length > 0).length,
    },
    {
      mode: 'AI 模式',
      avgMinutes: Number(
        (
          students.reduce((acc, s) => acc + (s.modeTimeSeconds.ai_only || 0), 0) /
          Math.max(1, students.length) /
          60
        ).toFixed(1)
      ),
      submissions: students.filter((s) => Object.keys(s.aiModeResponses).length > 0).length,
    },
    {
      mode: '人機協作模式',
      avgMinutes: Number(
        (
          students.reduce((acc, s) => acc + (s.modeTimeSeconds.human_ai || 0), 0) /
          Math.max(1, students.length) /
          60
        ).toFixed(1)
      ),
      submissions: students.filter((s) => Object.keys(s.conversations).length > 0).length,
    },
  ];

  const activeInspectStudent =
    students.find((s) => `${s.classCode}::${s.codename}` === selectedStudentKey) || students[0];

  const editingScenario = scenarios.find((s) => s.id === editingScenarioId) || scenarios[0];
  const isEditingEvaluator = editingPromptKey === 'catch_judge' || editingPromptKey === 'hc_grader';
  const editingAgent = !isEditingEvaluator
    ? agents.find((a) => a.id === editingPromptKey) || agents[0]
    : null;
  const editingEvaluator = isEditingEvaluator ? evaluators[editingPromptKey] : null;

  const handleAnalyzeDialogue = async () => {
    if (!activeInspectStudent || !inspectConvKey) return;
    const msgs = activeInspectStudent.conversations[inspectConvKey] || [];
    if (msgs.length === 0) return;

    setLoadingBloom(true);
    setBloomError(null);
    try {
      const res = await analyzeDialogueAsTeacher(msgs);
      const updatedMsgs = msgs.map((m) => {
        const hit = res.annotations.find((a) => a.messageId === m.id);
        return hit
          ? {
              ...m,
              bloomLevel: hit.bloomLevel,
              askedForDirectAnswer: hit.askedForDirectAnswer,
              evidenceCitationCount: hit.evidenceCitationCount,
            }
          : m;
      });
      const updatedStudent: StudentRecord = {
        ...activeInspectStudent,
        conversations: {
          ...activeInspectStudent.conversations,
          [inspectConvKey]: updatedMsgs,
        },
      };
      storageAdapter.saveStudent(updatedStudent);
      setStudentsMap(storageAdapter.getStudents());
    } catch (err) {
      setBloomError(err instanceof Error ? err.message : '提問層次標註失敗');
    } finally {
      setLoadingBloom(false);
    }
  };

  // One-Click Scenario Generator
  const handleOneClickGenerateScenario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiTopic.trim()) return;
    if (aiSelectedHCs.length === 0) {
      setScenarioError('請至少勾選 1 項思考習慣（HC）再產生情境草稿。');
      return;
    }
    setLoadingGenScenario(true);
    setScenarioMsg(null);
    setScenarioError(null);
    try {
      const { draft } = await generateScenarioDraftAsTeacher({
        topic: aiTopic.trim(),
        category: aiCategory,
        selectedHCs: aiSelectedHCs,
        difficulty: aiDifficulty,
      });

      const newId = `custom-${Date.now()}`;
      const trapList = draft.traps || [];
      const mappedErrors = trapList.map((t, i) => {
        const d: ErrorDifficulty =
          t.difficulty === '簡單' ? 'easy' : t.difficulty === '困難' ? 'hard' : 'medium';
        return {
          id: t.id || `${newId}-err-${i}`,
          errorType: t.errorType,
          difficulty: d,
          plantedClaim: t.claim,
          truthExplanation: t.truth,
          evidenceRef: t.evidenceRef,
        };
      });

      const allTrapIds = trapList.map((t) => t.id);
      const easyIds = trapList.filter((t) => t.difficulty === '簡單').map((t) => t.id);
      const medIds = trapList.filter((t) => t.difficulty === '中等').map((t) => t.id);
      const hardIds = trapList.filter((t) => t.difficulty === '困難').map((t) => t.id);
      const chosenHCs = aiSelectedHCs.length > 0 ? aiSelectedHCs : (['rightproblem', 'plausibility'] as HCId[]);
      const m1HCs = chosenHCs.slice(0, 2);
      const m2HCs = chosenHCs.slice(2, 4).length > 0 ? chosenHCs.slice(2, 4) : (['breakitdown', 'powerdynamics'] as HCId[]);

      const newScenario: ScenarioConfig = {
        id: newId,
        title: draft.title,
        category: aiCategory,
        isDemo: false,
        status: 'draft',
        bigQuestion: draft.bigQuestion,
        brief: draft.briefing,
        briefing: draft.briefing,
        referenceData: draft.referenceData,
        knowledgeCards: draft.knowledgeCards,
        dataTables: draft.dataTables,
        traps: trapList,
        trapSets: {
          簡單: easyIds.length > 0 ? easyIds : allTrapIds,
          中等: medIds.length > 0 ? medIds : allTrapIds,
          困難: hardIds.length > 0 ? hardIds : allTrapIds,
        },
        teacherNotes: draft.teacherNotes,
        hcs: chosenHCs,
        subtasks: [
          {
            id: `${newId}-m1`,
            moduleId: 'M1',
            title: 'M1 實證分析：定義正確問題與合理性',
            description: '檢視簡報中的核心問題與證據合理性。',
            mode: 'independent',
            hcs: m1HCs,
          },
          {
            id: `${newId}-m2`,
            moduleId: 'M2',
            title: 'M2 複雜系統：拆解問題與利害關係',
            description: '運用人機協作拆解系統並分析多方立場。',
            mode: 'human_ai',
            hcs: m2HCs,
          },
          {
            id: `${newId}-m3`,
            moduleId: 'M3',
            title: 'M3 口語答辯：向石博士說明結論',
            description: '整理核心證據進行口語答辯與追問。',
            mode: 'human_ai',
            hcs: ['plausibility', 'selflearning'],
            isOralDefense: true,
          },
          {
            id: `${newId}-m4`,
            moduleId: 'M4',
            title: 'M4 問題解決：盤點缺口與限制',
            description: '檢閱 AI 完整解答並找出資料缺口與硬性邊界。',
            mode: 'ai_only',
            hcs: ['gapanalysis', 'constraints'],
          },
        ],
        embeddedErrors: mappedErrors,
        defaultErrorDifficulty: aiDifficulty,
        transferChallengePrompt: draft.transferChallengePrompt,
        quizQuestions: draft.quizQuestions.map((q, i) => ({
          id: `${newId}-q-${i}`,
          type: q.type === 'misconception' ? 'misconception' : 'hc_scenario',
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
          relatedHC: (hcs.some((h) => h.id === q.relatedHC) ? q.relatedHC : chosenHCs[0]) as HCId,
        })),
      };

      const nextList = [newScenario, ...scenarios];
      onSaveScenarios(nextList);
      setEditingScenarioId(newId);
      setAiTopic('');
      setScenarioMsg('已產生「待審核草稿」！請在下方檢查案件簡報、知識卡、資料表與臥底陷阱清單，確認無誤後點選「審核通過並發布給學生」。');
    } catch (err) {
      setScenarioError(err instanceof Error ? err.message : '一鍵產生情境失敗');
    } finally {
      setLoadingGenScenario(false);
    }
  };

  const updateEditingScenario = (patch: Partial<ScenarioConfig>) => {
    if (!editingScenario) return;
    const next = scenarios.map((s) => (s.id === editingScenario.id ? { ...s, ...patch } : s));
    onSaveScenarios(next);
  };

  const handleUploadCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingScenario) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      const lines = raw.split(/\r?\n/).filter((l) => l.trim());
      const formatted = lines.map((line, i) => `[資料第 ${i + 1} 列] ${line}`).join('\n');
      updateEditingScenario({ referenceData: formatted });
      setScenarioMsg(`已匯入 CSV（共 ${lines.length} 列），並自動加入 [資料第 N 列] 標記。`);
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleTestAgentSandbox = async () => {
    if (!editingAgent || !testPrompt.trim()) return;
    setLoadingTestAgent(true);
    setTestReply('');
    setTestTrapsUsed([]);
    try {
      const res = await chatWithAgent({
        agentId: editingAgent.id,
        scenarioId: editingScenario?.id,
        messages: [{ role: 'student', text: testPrompt.trim() }],
        scenarioBriefing: editingScenario?.briefing || '',
        referenceData: editingScenario?.referenceData || '',
        knowledgeCards: editingScenario?.knowledgeCards,
        dataTables: editingScenario?.dataTables,
        traps: editingScenario?.traps,
        trapSets: editingScenario?.trapSets,
        embeddedErrors: editingScenario?.embeddedErrors || [],
        errorDifficulty: editingScenario?.defaultErrorDifficulty || 'medium',
        systemInstructionOverride: editingAgent.systemInstruction,
      });
      setTestReply(res.reply);
      setTestTrapsUsed(res.traps_used || []);
    } catch (err) {
      setTestReply(err instanceof Error ? err.message : '測試對話失敗');
    } finally {
      setLoadingTestAgent(false);
    }
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#F7F5EE] text-[#162230]">
      <TopBar
        primaryAction={
          <Link
            to="/student"
            className="rounded-lg border border-[#C49A3D]/60 px-3.5 py-1.5 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] whitespace-nowrap shrink-0"
          >
            切換學生端
          </Link>
        }
      />

      {/* Teacher Sub-Navigation */}
      <div className="border-b border-[#D8D2C3] bg-[#FFFFFF]">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 flex items-center gap-2 overflow-x-auto">
          {([
            { id: 'overview', label: '1. 班級總覽' },
            { id: 'dialogues', label: '2. 對話歷程檢視' },
            { id: 'modes', label: '3. 模式比較報表' },
            { id: 'quizzes', label: '4. 前後測分析' },
            { id: 'scenarios', label: '5. 情境編輯與一鍵產生' },
            { id: 'agents', label: '6. Agent 設定中心' },
            { id: 'grading', label: '7. 評分覆寫與備註' },
            { id: 'export', label: '8. 一鍵匯出' },
            { id: 'catalog115', label: '9. 115 HCs 圖鑑' },
            { id: 'tutorial', label: '10. 示範教學' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`rounded-lg px-3.5 py-2 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === t.id
                  ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                  : 'text-[#3B4A5A] hover:bg-[#F7F5EE]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
        {/* 1. Overview */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <section className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6">
                <div className="text-xs text-[#526071]">已登入學生代號數</div>
                <div className="mt-1 font-mono text-3xl font-bold text-[#0D1B2A] tabular-nums">
                  {students.length}
                </div>
              </div>
              <div className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6">
                <div className="text-xs text-[#526071]">已發布任務情境</div>
                <div className="mt-1 font-mono text-3xl font-bold text-[#0D1B2A] tabular-nums">
                  {scenarios.filter((s) => s.status !== 'draft').length}
                </div>
              </div>
              <div className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6">
                <div className="text-xs text-[#526071]">累計抓包挑戰次數</div>
                <div className="mt-1 font-mono text-3xl font-bold text-[#0D1B2A] tabular-nums">
                  {students.reduce((acc, s) => acc + s.catchAttempts.length, 0)}
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6">
              <h2 className="font-serif text-xl font-bold text-[#0D1B2A]">各思考習慣（HC）全班平均分</h2>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hcClassAverages}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2DDD0" />
                    <XAxis dataKey="name" tick={{ fill: '#162230', fontSize: 12 }} />
                    <YAxis domain={[0, 5]} tick={{ fill: '#526071', fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="avg" name="平均分" fill="#0D1B2A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6">
              <h2 className="font-serif text-xl font-bold text-[#0D1B2A]">學生進度一覽表</h2>
              {students.length === 0 ? (
                <p className="mt-3 text-sm text-[#526071]">
                  目前尚未有本機學生登入作答紀錄。請學生從「學生思考室 (/student)」以班級代碼＋代號登入後，資料將即時顯示於此。
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#D8D2C3] text-left text-xs text-[#526071]">
                        <th className="py-2 pr-3">班級</th>
                        <th className="py-2 px-3">代號</th>
                        <th className="py-2 px-3">已完成模組</th>
                        <th className="py-2 px-3">徽章</th>
                        <th className="py-2 pl-3 text-right">獨立 / AI / 協作 (分)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECE8DD]">
                      {students.map((st) => (
                        <tr key={`${st.classCode}::${st.codename}`}>
                          <td className="py-3 pr-3 font-mono">{st.classCode}</td>
                          <td className="py-3 px-3 font-semibold text-[#0D1B2A]">{st.codename}</td>
                          <td className="py-3 px-3">{st.completedModules.join(', ') || '進行中'}</td>
                          <td className="py-3 px-3">{st.badges.join('、') || '—'}</td>
                          <td className="py-3 pl-3 text-right font-mono tabular-nums">
                            {Math.round(st.modeTimeSeconds.independent / 60)} /{' '}
                            {Math.round(st.modeTimeSeconds.ai_only / 60)} /{' '}
                            {Math.round(st.modeTimeSeconds.human_ai / 60)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* 2. Dialogue Inspector */}
        {activeTab === 'dialogues' && (
          <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-xl font-bold text-[#0D1B2A]">對話歷程檢視與提問層次標註</h2>
                <p className="text-sm text-[#526071]">
                  可檢視學生與小數、石博士、阿爆的完整對話，並由 Gemini 自動標註 Bloom 提問層次。
                </p>
              </div>
              <button
                type="button"
                disabled={loadingBloom || !activeInspectStudent || !inspectConvKey}
                onClick={handleAnalyzeDialogue}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0D1B2A] px-4 py-2.5 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] disabled:opacity-45 cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-[#C49A3D]" />
                {loadingBloom ? '標註分析中...' : 'Gemini 自動標註提問層次'}
              </button>
            </div>

            {students.length === 0 ? (
              <p className="text-sm text-[#526071]">尚無學生對話紀錄。</p>
            ) : (
              <>
                <div className="flex flex-wrap gap-3">
                  <select
                    value={activeInspectStudent ? `${activeInspectStudent.classCode}::${activeInspectStudent.codename}` : ''}
                    onChange={(e) => {
                      setSelectedStudentKey(e.target.value);
                      setInspectConvKey('');
                    }}
                    className="rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-3 py-2 text-sm"
                  >
                    {students.map((st) => (
                      <option key={`${st.classCode}::${st.codename}`} value={`${st.classCode}::${st.codename}`}>
                        {st.classCode} - {st.codename}
                      </option>
                    ))}
                  </select>

                  <select
                    value={inspectConvKey}
                    onChange={(e) => setInspectConvKey(e.target.value)}
                    className="rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-3 py-2 text-sm"
                  >
                    <option value="">選擇對話紀錄（情境：Agent）</option>
                    {activeInspectStudent &&
                      Object.keys(activeInspectStudent.conversations).map((ck) => (
                        <option key={ck} value={ck}>
                          {ck}（{activeInspectStudent.conversations[ck].length} 則）
                        </option>
                      ))}
                  </select>
                </div>

                {bloomError && (
                  <div className="rounded-lg border border-[#A63A3A]/40 bg-[#FFF5F5] p-3 text-sm text-[#A63A3A]">
                    {bloomError}
                  </div>
                )}

                {activeInspectStudent && inspectConvKey && (
                  <div className="space-y-3 rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-4 max-h-96 overflow-y-auto">
                    {(activeInspectStudent.conversations[inspectConvKey] || []).map((m) => (
                      <div key={m.id} className="rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] p-4 text-sm space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#0D1B2A]">
                            {m.role === 'student' ? `學生（${activeInspectStudent.codename}）` : `AI 夥伴 (${m.agentId})`}
                          </span>
                          {m.role === 'student' && m.bloomLevel && (
                            <span className="font-mono text-[#967121]">
                              層次：{m.bloomLevel} · 直接討答案：{m.askedForDirectAnswer ? '是' : '否'} · 證據引用：
                              {m.evidenceCitationCount ?? 0} 次
                            </span>
                          )}
                          {m.role === 'agent' && m.trapsUsed && m.trapsUsed.length > 0 && (
                            <span className="font-mono text-[#A63A3A]">
                              本次埋入陷阱：{m.trapsUsed.join(', ')}
                            </span>
                          )}
                        </div>
                        {m.preliminaryThought && (
                          <div className="text-xs text-[#526071]">初步想法：{m.preliminaryThought}</div>
                        )}
                        <p className="whitespace-pre-wrap text-[#162230]">{m.text}</p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* 3. Mode Comparison Report */}
        {activeTab === 'modes' && (
          <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 space-y-5">
            <h2 className="font-serif text-xl font-bold text-[#0D1B2A]">
              三種任務模式比較報表（獨立 / AI / 人機協作）
            </h2>
            <p className="text-sm text-[#526071]">
              比較全班學生在三種人機分工模式下的平均投入時間（分鐘）與完成作答人數。
            </p>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={modeComparisonData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2DDD0" />
                  <XAxis dataKey="mode" tick={{ fill: '#162230', fontSize: 13 }} />
                  <YAxis tick={{ fill: '#526071', fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="avgMinutes" name="平均投入分鐘" fill="#0D1B2A" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="submissions" name="完成學生數" fill="#C49A3D" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {/* 4. Pre/Post Quiz Analysis */}
        {activeTab === 'quizzes' && (
          <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 space-y-5">
            <h2 className="font-serif text-xl font-bold text-[#0D1B2A]">前後測答對率與迷思選項統計</h2>
            {editingScenario && (
              <div className="space-y-4">
                {editingScenario.quizQuestions.map((q, idx) => {
                  const allSubs = students.flatMap((s) =>
                    s.quizSubmissions.filter((sub) => sub.scenarioId === editingScenario.id)
                  );
                  const preSubs = allSubs.filter((s) => s.phase === 'pre');
                  const postSubs = allSubs.filter((s) => s.phase === 'post');
                  const calcRate = (subs: typeof allSubs) =>
                    subs.length === 0
                      ? '尚無資料'
                      : `${Math.round(
                          (subs.filter((s) => s.answers[q.id] === q.correctIndex).length / subs.length) * 100
                        )}%`;

                  return (
                    <div key={q.id} className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#967121]">
                        <span>第 {idx + 1} 題 · {q.type === 'misconception' ? '科學迷思題' : 'HC 情境題'}</span>
                        <span>前測答對率：{calcRate(preSubs)} ｜ 後測答對率：{calcRate(postSubs)}</span>
                      </div>
                      <div className="font-serif text-base font-bold text-[#0D1B2A]">{q.question}</div>
                      <div className="grid gap-1.5 text-xs text-[#3B4A5A]">
                        {q.options.map((opt, oi) => {
                          const pickCount = allSubs.filter((s) => s.answers[q.id] === oi).length;
                          return (
                            <div key={oi} className="flex items-center justify-between">
                              <span>
                                {oi === q.correctIndex ? '✓ ' : '• '}
                                {opt}
                              </span>
                              <span className="font-mono tabular-nums">{pickCount} 人選</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* 5. Scenario Editor + One-Click AI Scenario Generator */}
        {activeTab === 'scenarios' && (
          <div className="space-y-6">
            {/* One-Click Gemini Scenario Generator */}
            <section className="rounded-xl border border-[#C49A3D] bg-[#0D1B2A] p-6 sm:p-7 text-[#F7F5EE] space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#C49A3D]" />
                <h2 className="font-serif text-xl font-bold">一鍵產生情境（AI 輔助備課草稿）</h2>
              </div>
              <p className="text-sm text-[#CBD5E1]">
                輸入任何地球科學或跨域主題與目標 HCs，Gemini 將自動產生案件簡報、編號參考資料與臥底埋錯清單；產生後先存為「待審核草稿」，待您確認修改後才會發布給學生。
              </p>

              <form onSubmit={handleOneClickGenerateScenario} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#C49A3D]">任務主題</label>
                    <input
                      type="text"
                      required
                      value={aiTopic}
                      onChange={(e) => setAiTopic(e.target.value)}
                      placeholder="例如：高屏沿海地層下陷與地下水超抽、大屯火山群地熱開發..."
                      className="mt-1.5 w-full rounded-lg border border-[#F7F5EE]/20 bg-[#13263B] px-3.5 py-2.5 text-sm text-[#F7F5EE]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#C49A3D]">學科領域 / 埋錯難度</label>
                    <div className="mt-1.5 flex gap-2">
                      <select
                        value={aiCategory}
                        onChange={(e) => setAiCategory(e.target.value as '地球科學' | '跨域整合')}
                        className="flex-1 rounded-lg border border-[#F7F5EE]/20 bg-[#13263B] px-2.5 py-2.5 text-sm text-[#F7F5EE]"
                      >
                        <option value="地球科學">地球科學</option>
                        <option value="跨域整合">跨域整合</option>
                      </select>
                      <select
                        value={aiDifficulty}
                        onChange={(e) => setAiDifficulty(e.target.value as ErrorDifficulty)}
                        className="rounded-lg border border-[#F7F5EE]/20 bg-[#13263B] px-2.5 py-2.5 text-sm text-[#F7F5EE]"
                      >
                        <option value="easy">簡單</option>
                        <option value="medium">中等</option>
                        <option value="hard">困難</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#C49A3D]">勾選對應的思考習慣（HCs）</span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {hcs.map((hc) => {
                      const checked = aiSelectedHCs.includes(hc.id);
                      return (
                        <button
                          key={hc.id}
                          type="button"
                          onClick={() =>
                            setAiSelectedHCs((prev) =>
                              checked ? prev.filter((x) => x !== hc.id) : [...prev, hc.id]
                            )
                          }
                          className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                            checked
                              ? 'bg-[#C49A3D] text-[#0D1B2A]'
                              : 'border border-[#F7F5EE]/25 text-[#E2E8F0]'
                          }`}
                        >
                          {hc.tag} {hc.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loadingGenScenario}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#C49A3D] px-5 py-2.5 text-sm font-bold text-[#0D1B2A] hover:bg-[#D4AD52] disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  {loadingGenScenario ? 'Gemini 正在編撰情境草稿...' : '一鍵產生待審核情境草稿'}
                </button>
              </form>
            </section>

            {scenarioError && (
              <div className="flex items-center gap-2 rounded-lg border border-[#8C2D2D]/40 bg-[#FEF2F2] p-4 text-sm text-[#8C2D2D]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{scenarioError}</span>
              </div>
            )}

            {scenarioMsg && (
              <div className="flex items-center gap-2 rounded-lg border border-[#1E6B4B]/40 bg-[#F0FDF4] p-4 text-sm text-[#1E6B4B]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{scenarioMsg}</span>
              </div>
            )}

            {/* Scenario List & Editor */}
            <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={editingScenario?.id || ''}
                    onChange={(e) => setEditingScenarioId(e.target.value)}
                    className="rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-3 py-2 text-sm font-semibold text-[#0D1B2A]"
                  >
                    {scenarios.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.status === 'draft' ? '【待審核草稿】' : '【已發布】'}
                        {s.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const newId = `manual-${Date.now()}`;
                      const blank: ScenarioConfig = {
                        id: newId,
                        title: '新自訂地球科學任務（草稿）',
                        category: '地球科學',
                        status: 'draft',
                        briefing: '請填寫案件簡報...',
                        referenceData: '[資料第 1 列] 請貼上數據或上傳 CSV...',
                        hcs: ['rightproblem', 'plausibility'],
                        subtasks: [
                          {
                            id: `${newId}-m1`,
                            moduleId: 'M1',
                            title: 'M1 實證分析任務',
                            description: '請填寫任務說明',
                            mode: 'human_ai',
                            hcs: ['rightproblem', 'plausibility'],
                          },
                        ],
                        embeddedErrors: [],
                        defaultErrorDifficulty: 'medium',
                        transferChallengePrompt: '請填寫遷移挑戰大題目...',
                        quizQuestions: [],
                      };
                      onSaveScenarios([blank, ...scenarios]);
                      setEditingScenarioId(newId);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D1B2A] px-3.5 py-2 text-sm font-medium text-[#0D1B2A] hover:bg-[#F7F5EE] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    手動新增空白情境
                  </button>
                </div>

                {editingScenario && (
                  <button
                    type="button"
                    onClick={() => {
                      updateEditingScenario({
                        status: editingScenario.status === 'draft' ? 'published' : 'draft',
                      });
                      setScenarioMsg(
                        editingScenario.status === 'draft'
                          ? '已審核通過並發布！學生端現在可以看見此情境。'
                          : '已撤回為待審核草稿。'
                      );
                    }}
                    className={`rounded-lg px-5 py-2 text-sm font-bold cursor-pointer ${
                      editingScenario.status === 'draft'
                        ? 'bg-[#1E6B4B] text-[#FFFFFF] hover:bg-[#18573C]'
                        : 'border border-[#D8D2C3] bg-[#F7F5EE] text-[#0D1B2A]'
                    }`}
                  >
                    {editingScenario.status === 'draft' ? '審核通過並發布給學生' : '已發布（點此改回草稿）'}
                  </button>
                )}
              </div>

              {editingScenario && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-[#0D1B2A]">情境標題</label>
                    <input
                      type="text"
                      value={editingScenario.title}
                      onChange={(e) => updateEditingScenario({ title: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-3.5 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-[#0D1B2A]">案件簡報</label>
                    <textarea
                      rows={4}
                      value={editingScenario.briefing}
                      onChange={(e) => updateEditingScenario({ briefing: e.target.value, brief: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-3.5 text-sm"
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-sm font-semibold text-[#0D1B2A]">
                        參考資料（供小數查核與引述列號）
                      </label>
                      <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D1B2A] px-3 py-1 text-xs font-medium text-[#0D1B2A] hover:bg-[#F7F5EE] cursor-pointer">
                        <Upload className="h-3.5 w-3.5" />
                        上傳 CSV 自動轉換格式
                        <input type="file" accept=".csv,.txt" onChange={handleUploadCSV} className="hidden" />
                      </label>
                    </div>
                    <textarea
                      rows={6}
                      value={editingScenario.referenceData}
                      onChange={(e) => updateEditingScenario({ referenceData: e.target.value })}
                      className="mt-1.5 w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-3.5 font-mono text-xs"
                    />
                  </div>

                  {/* Extended 115 HCs Tags on Scenario */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-4 py-3">
                    <div className="text-xs text-[#3B4A5A]">
                      <span className="font-bold text-[#0D1B2A]">延伸搭配 115 HCs 標籤：</span>
                      {editingScenario.extendedTags && editingScenario.extendedTags.length > 0
                        ? editingScenario.extendedTags.join(' · ')
                        : '尚未附加額外標籤（可從第 9 分頁「115 HCs 圖鑑」點擊納入）'}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('catalog115')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D1B2A] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#0D1B2A] hover:border-[#C49A3D] whitespace-nowrap cursor-pointer"
                    >
                      <Library className="h-3.5 w-3.5 text-[#C49A3D]" />
                      從 115 HCs 圖鑑挑選標籤
                    </button>
                  </div>

                  {/* Subtask Mode Configuration */}
                  <div className="border-t border-[#ECE8DD] pt-4">
                    <h3 className="text-sm font-bold text-[#0D1B2A]">子任務模式設定（獨立 / AI / 人機協作）</h3>
                    <div className="mt-3 space-y-2.5">
                      {editingScenario.subtasks.map((st, idx) => (
                        <div
                          key={st.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-4 py-2.5 text-sm"
                        >
                          <span className="font-medium text-[#0D1B2A]">{st.title}</span>
                          <select
                            value={st.mode}
                            onChange={(e) => {
                              const nextSubs = [...editingScenario.subtasks];
                              nextSubs[idx] = { ...st, mode: e.target.value as TaskMode };
                              updateEditingScenario({ subtasks: nextSubs });
                            }}
                            className="rounded border border-[#D8D2C3] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium"
                          >
                            <option value="independent">獨立模式（關閉 AI）</option>
                            <option value="ai_only">AI 模式（檢視完整解答）</option>
                            <option value="human_ai">人機協作模式</option>
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Structured Knowledge Cards & Data Tables Review */}
                  {((editingScenario.knowledgeCards && editingScenario.knowledgeCards.length > 0) ||
                    (editingScenario.dataTables && editingScenario.dataTables.length > 0)) && (
                    <div className="border-t border-[#ECE8DD] pt-4 space-y-3">
                      <h3 className="text-sm font-bold text-[#0D1B2A]">
                        結構化知識卡與資料表審核（供小數、石博士與學生右側參考抽屜使用）
                      </h3>
                      {editingScenario.knowledgeCards && editingScenario.knowledgeCards.length > 0 && (
                        <div className="grid gap-2.5 md:grid-cols-2">
                          {editingScenario.knowledgeCards.map((card) => (
                            <div
                              key={card.id}
                              className="rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-3 text-xs space-y-1"
                            >
                              <div className="font-bold text-[#0D1B2A]">
                                [{card.id}] {card.title}
                              </div>
                              <p className="text-[#3B4A5A] leading-relaxed">{card.content}</p>
                            </div>
                          ))}
                        </div>
                      )}
                      {editingScenario.dataTables && editingScenario.dataTables.length > 0 && (
                        <div className="space-y-3">
                          {editingScenario.dataTables.map((tbl) => (
                            <div
                              key={tbl.id}
                              className="overflow-x-auto rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-3"
                            >
                              <div className="mb-2 text-xs font-bold text-[#0D1B2A]">{tbl.title}</div>
                              <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                  <tr className="border-b border-[#D8D2C3] text-[#526071]">
                                    {tbl.headers.map((h, hi) => (
                                      <th key={hi} className="py-1.5 pr-3 font-semibold">
                                        {h}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {tbl.rows.map((row, ri) => (
                                    <tr key={ri} className="border-b border-[#ECE8DD] last:border-none">
                                      {row.map((cell, ci) => (
                                        <td key={ci} className="py-1.5 pr-3 text-[#162230]">
                                          {cell}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Teacher-Only Notes & Traps */}
                  {editingScenario.teacherNotes && (
                    <div className="border-t border-[#ECE8DD] pt-4 space-y-2">
                      <h3 className="text-sm font-bold text-[#0D1B2A]">教師導學筆記（僅教師後台可見）</h3>
                      <div className="rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-4 text-xs space-y-1.5 text-[#3B4A5A]">
                        <div>
                          <span className="font-semibold text-[#0D1B2A]">教學目標：</span>
                          {editingScenario.teacherNotes.teachingGoal}
                        </div>
                        <div>
                          <span className="font-semibold text-[#0D1B2A]">常見迷思：</span>
                          {editingScenario.teacherNotes.commonMisconceptions.join('；')}
                        </div>
                        <div>
                          <span className="font-semibold text-[#0D1B2A]">引導提示：</span>
                          {editingScenario.teacherNotes.facilitationTips}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Traps Editor (Teacher-Only) */}
                  <div className="border-t border-[#ECE8DD] pt-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#0D1B2A]">
                        臥底記者「阿爆」陷阱清單（僅教師後台可見，學生端隱藏）
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          const restored = storageAdapter.resetDemoScenarios();
                          onSaveScenarios(restored);
                          setScenarioError(null);
                          setScenarioMsg('已還原內建示範情境 S1、S2 與 S3 為最新版本！');
                        }}
                        className="rounded border border-[#D8D2C3] px-2.5 py-1 text-xs font-medium text-[#526071] hover:bg-[#F7F5EE] cursor-pointer"
                      >
                        還原預設 S1／S2／S3 示範情境
                      </button>
                    </div>
                    {editingScenario.traps && editingScenario.traps.length > 0
                      ? editingScenario.traps.map((trap, idx) => (
                          <div key={trap.id} className="rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-4 space-y-2 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#967121]">
                                [{trap.id}] {trap.errorType}（難度：{trap.difficulty} · 依據：{trap.evidenceRef}）
                              </span>
                            </div>
                            <input
                              type="text"
                              value={trap.claim}
                              onChange={(e) => {
                                const nextTraps = [...(editingScenario.traps || [])];
                                nextTraps[idx] = { ...trap, claim: e.target.value };
                                updateEditingScenario({ traps: nextTraps });
                              }}
                              className="w-full rounded border border-[#D8D2C3] bg-[#FFFFFF] px-2.5 py-1.5 text-sm"
                            />
                            <div className="text-[#526071]">真相：{trap.truth}</div>
                          </div>
                        ))
                      : editingScenario.embeddedErrors.map((err, idx) => (
                          <div key={err.id} className="rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-4 space-y-2 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#967121]">錯誤 #{idx + 1} · {err.errorType}</span>
                              <select
                                value={err.difficulty}
                                onChange={(e) => {
                                  const nextErrs = [...editingScenario.embeddedErrors];
                                  nextErrs[idx] = { ...err, difficulty: e.target.value as ErrorDifficulty };
                                  updateEditingScenario({ embeddedErrors: nextErrs });
                                }}
                                className="rounded border border-[#D8D2C3] bg-[#FFFFFF] px-2 py-1"
                              >
                                <option value="easy">簡單</option>
                                <option value="medium">中等</option>
                                <option value="hard">困難</option>
                              </select>
                            </div>
                            <input
                              type="text"
                              value={err.plantedClaim}
                              onChange={(e) => {
                                const nextErrs = [...editingScenario.embeddedErrors];
                                nextErrs[idx] = { ...err, plantedClaim: e.target.value };
                                updateEditingScenario({ embeddedErrors: nextErrs });
                              }}
                              className="w-full rounded border border-[#D8D2C3] bg-[#FFFFFF] px-2.5 py-1.5 text-sm"
                            />
                            <div className="text-[#526071]">正確解釋：{err.truthExplanation}</div>
                          </div>
                        ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* 6. Agent & Evaluator Settings Center */}
        {activeTab === 'agents' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="lg:col-span-7 rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 space-y-4">
              <div>
                <h2 className="font-serif text-xl font-bold text-[#0D1B2A]">
                  Agent 與評分器 System Instruction 設定中心
                </h2>
                <p className="mt-1 text-xs text-[#526071]">
                  支援 {'{{knowledge_cards}}'}、{'{{data_tables}}'}、{'{{mode}}'}、{'{{hc_focus}}'}、{'{{round_count}}'}、{'{{confirmation_unlocked}}'}、{'{{havruta_step}}'}、{'{{difficulty}}'}、{'{{active_traps}}'}、{'{{used_trap_ids}}'} 等系統變數自動代入。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {agents.map((ag) => (
                  <button
                    key={ag.id}
                    type="button"
                    onClick={() => setEditingPromptKey(ag.id)}
                    className={`rounded-lg px-4 py-2 text-sm font-medium cursor-pointer ${
                      editingPromptKey === ag.id
                        ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                        : 'bg-[#F7F5EE] text-[#3B4A5A]'
                    }`}
                  >
                    {ag.name}
                  </button>
                ))}
                {(['catch_judge', 'hc_grader'] as const).map((evKey) => (
                  <button
                    key={evKey}
                    type="button"
                    onClick={() => setEditingPromptKey(evKey)}
                    className={`rounded-lg px-4 py-2 text-sm font-medium cursor-pointer ${
                      editingPromptKey === evKey
                        ? 'bg-[#967121] text-[#FFFFFF]'
                        : 'border border-[#C49A3D]/50 bg-[#F7F5EE] text-[#3B4A5A]'
                    }`}
                  >
                    {evaluators[evKey].name}
                  </button>
                ))}
              </div>

              {editingAgent && (
                <>
                  <textarea
                    rows={14}
                    value={editingAgent.systemInstruction}
                    onChange={(e) => {
                      const next = agents.map((a) =>
                        a.id === editingAgent.id ? { ...a, systemInstruction: e.target.value } : a
                      );
                      onSaveAgents(next);
                      setAgentSaveMsg('已即時保存至本機設定（測試對話將直接套用此版本）。');
                    }}
                    className="w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-4 font-mono text-xs leading-relaxed text-[#162230]"
                  />
                  {agentSaveMsg && <div className="text-xs text-[#1E6B4B]">{agentSaveMsg}</div>}
                </>
              )}

              {editingEvaluator && (
                <>
                  <p className="text-xs text-[#526071]">{editingEvaluator.description}</p>
                  <textarea
                    rows={14}
                    value={editingEvaluator.systemInstruction}
                    onChange={(e) => {
                      const next = {
                        ...evaluators,
                        [editingEvaluator.id]: {
                          ...editingEvaluator,
                          systemInstruction: e.target.value,
                        },
                      };
                      setEvaluators(next);
                      storageAdapter.saveEvaluators(next);
                      setAgentSaveMsg(`已保存「${editingEvaluator.name}」指令設定。`);
                    }}
                    className="w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-4 font-mono text-xs leading-relaxed text-[#162230]"
                  />
                  {agentSaveMsg && <div className="text-xs text-[#1E6B4B]">{agentSaveMsg}</div>}
                </>
              )}
            </section>

            <section className="lg:col-span-5 rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 space-y-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-[#C49A3D]" />
                <h3 className="font-serif text-lg font-bold text-[#0D1B2A]">測試對話沙盒</h3>
              </div>
              {editingAgent ? (
                <>
                  <p className="text-xs text-[#526071]">
                    直接測試目前編輯中的「{editingAgent.name}」指令（會自動代入「{editingScenario?.title}」的知識卡、資料表與陷阱清單）。
                  </p>
                  <textarea
                    rows={3}
                    value={testPrompt}
                    onChange={(e) => setTestPrompt(e.target.value)}
                    className="w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-3 text-sm"
                  />
                  <button
                    type="button"
                    disabled={loadingTestAgent}
                    onClick={handleTestAgentSandbox}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#0D1B2A] px-4 py-2.5 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="h-4 w-4 text-[#C49A3D]" />
                    {loadingTestAgent ? '測試呼叫 Gemini 中...' : '發送測試對話'}
                  </button>
                  {testReply && (
                    <div className="rounded-xl border border-[#C49A3D]/50 bg-[#0D1B2A] p-4 text-sm leading-relaxed text-[#F7F5EE] whitespace-pre-wrap space-y-2">
                      <div>{testReply}</div>
                      {testTrapsUsed.length > 0 && (
                        <div className="border-t border-[#F7F5EE]/15 pt-2 font-mono text-xs text-[#C49A3D]">
                          [教師診斷] traps_used: {testTrapsUsed.join(', ')}
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-xs text-[#526071]">
                  目前正在檢視系統評分器「{editingEvaluator?.name}」。系統將於學生提交抓包舉證或 Rubric 評量時自動套用此評分準則。
                </p>
              )}
            </section>
          </div>
        )}

        {/* 7. Grading Override & Notes */}
        {activeTab === 'grading' && (
          <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 space-y-5">
            <h2 className="font-serif text-xl font-bold text-[#0D1B2A]">AI 初評檢視、教師分數覆寫與備註</h2>
            <p className="text-sm text-[#526071]">
              系統會同時保留「AI 初評分數」與「教師覆寫分數」，學生於思考護照與結案報告中將優先顯示教師核定分數。
            </p>
            {gradingSavedMsg && (
              <div className="rounded-lg border border-[#1E6B4B]/40 bg-[#F0FDF4] p-3 text-sm text-[#1E6B4B]">
                {gradingSavedMsg}
              </div>
            )}

            {students.every((s) => Object.keys(s.evaluations).length === 0) ? (
              <p className="text-sm text-[#526071]">目前尚無學生完成 Rubric AI 初評。</p>
            ) : (
              <div className="space-y-4">
                {students.map((st) =>
                  Object.entries(st.evaluations).map(([evalKey, ev]) => {
                    const compositeKey = `${st.classCode}::${st.codename}::${evalKey}`;
                    const draftScore = overrideScores[compositeKey] ?? ev.teacherScore ?? ev.score ?? 1;
                    const draftNote = overrideNotes[compositeKey] ?? ev.teacherNote ?? '';

                    return (
                      <div key={compositeKey} className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#0D1B2A]">
                            {st.classCode} · {st.codename} — #{ev.hc}
                          </span>
                          <span className="font-mono text-xs text-[#967121]">
                            AI 初評：{ev.score !== null ? `${ev.score} / 5 分` : '證據不足'}
                            {ev.teacherScore !== undefined ? ` ｜ 教師核定：${ev.teacherScore} / 5 分` : ''}
                          </span>
                        </div>
                        <p className="text-xs text-[#3B4A5A]">引用學生證據：「{ev.evidence}」</p>
                        <p className="text-sm text-[#162230]">AI 回饋：{ev.feedback}</p>

                        <div className="flex flex-wrap items-center gap-3 border-t border-[#D8D2C3] pt-3">
                          <label className="text-xs font-semibold text-[#0D1B2A]">
                            覆寫分數：
                            <select
                              value={draftScore}
                              onChange={(e) =>
                                setOverrideScores((p) => ({ ...p, [compositeKey]: Number(e.target.value) }))
                              }
                              className="ml-2 rounded border border-[#D8D2C3] bg-[#FFFFFF] px-2 py-1 font-mono"
                            >
                              {[1, 2, 3, 4, 5].map((n) => (
                                <option key={n} value={n}>
                                  {n} 分
                                </option>
                              ))}
                            </select>
                          </label>
                          <input
                            type="text"
                            value={draftNote}
                            onChange={(e) =>
                              setOverrideNotes((p) => ({ ...p, [compositeKey]: e.target.value }))
                            }
                            placeholder="輸入教師評語備註..."
                            className="flex-1 min-w-48 rounded border border-[#D8D2C3] bg-[#FFFFFF] px-3 py-1.5 text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const nextEval = {
                                ...ev,
                                teacherScore: draftScore,
                                teacherNote: draftNote,
                              };
                              const nextStudent: StudentRecord = {
                                ...st,
                                currentScores: {
                                  ...st.currentScores,
                                  [ev.hc]: draftScore,
                                },
                                evaluations: {
                                  ...st.evaluations,
                                  [evalKey]: nextEval,
                                },
                              };
                              storageAdapter.saveStudent(nextStudent);
                              setStudentsMap(storageAdapter.getStudents());
                              setGradingSavedMsg(`已儲存 ${st.codename} 的 #${ev.hc} 教師覆寫評分！`);
                            }}
                            className="rounded-lg bg-[#0D1B2A] px-4 py-1.5 text-xs font-medium text-[#F7F5EE] hover:bg-[#13263B] cursor-pointer"
                          >
                            儲存覆寫
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </section>
        )}

        {/* 8. One-Click Export */}
        {activeTab === 'export' && (
          <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-xl font-bold text-[#0D1B2A]">
              一鍵匯出研究與統計資料（CSV / JSON）
            </h2>
            <p className="text-sm text-[#526071]">
              CSV 檔案已自動加入 UTF-8 BOM 編碼，可用 Excel 直接開啟進行質性編碼與無母數統計；JSON 格式包含完整結構化紀錄。
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { label: '匯出對話紀錄（含 Bloom 標註 CSV）', fn: () => downloadFile(exportQualitativeCSV('conversations'), 'minerva-conversations.csv', 'text/csv;charset=utf-8') },
                { label: '匯出 Rubric 評分與覆寫（CSV）', fn: () => downloadFile(exportQualitativeCSV('evaluations'), 'minerva-evaluations.csv', 'text/csv;charset=utf-8') },
                { label: '匯出抓包挑戰紀錄（CSV）', fn: () => downloadFile(exportQualitativeCSV('catch'), 'minerva-catch.csv', 'text/csv;charset=utf-8') },
                { label: '匯出前後測統計（CSV）', fn: () => downloadFile(exportQualitativeCSV('quizzes'), 'minerva-quizzes.csv', 'text/csv;charset=utf-8') },
                { label: '匯出完整備份（JSON）', fn: () => downloadFile(exportAllDataAsJSON(), 'minerva-full-backup.json', 'application/json') },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={btn.fn}
                  className="flex items-center justify-between rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] px-5 py-4 text-left text-sm font-semibold text-[#0D1B2A] hover:border-[#C49A3D] cursor-pointer"
                >
                  <span>{btn.label}</span>
                  <Download className="h-4 w-4 text-[#C49A3D] shrink-0" />
                </button>
              ))}
            </div>
          </section>
        )}
        {/* 9. Complete 115 Minerva HCs Catalog */}
        {activeTab === 'catalog115' && (
          <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 sm:p-8">
            <Minerva115Catalog
              subtitle={
                editingScenario
                  ? `完整收錄 115 項密涅瓦思考習慣與基礎概念。點擊任一張卡片的「+ 納入」，即可直接附加到目前編輯中的情境「${editingScenario.title}」。`
                  : undefined
              }
              selectedTags={editingScenario?.extendedTags || []}
              onToggleTag={
                editingScenario
                  ? (tag) => {
                      const prev = editingScenario.extendedTags || [];
                      const next = prev.includes(tag)
                        ? prev.filter((t) => t !== tag)
                        : [...prev, tag];
                      updateEditingScenario({ extendedTags: next });
                    }
                  : undefined
              }
            />
          </section>
        )}
        {/* 10. Interactive Walkthrough Tutorial */}
        {activeTab === 'tutorial' && (
          <InteractiveTutorial
            defaultTrack="teacher"
            onJumpTeacherTab={(targetTab) => setActiveTab(targetTab)}
          />
        )}
      </main>
    </div>
  );
};
