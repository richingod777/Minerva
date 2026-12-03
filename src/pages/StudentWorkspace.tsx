import React, { useEffect, useMemo, useState } from 'react';
import { LogOut, BookOpen, Clock, FileText, Library } from 'lucide-react';
import { InteractiveTutorial } from '../components/InteractiveTutorial';
import { Minerva115CatalogModal } from '../components/Minerva115Catalog';
import { TopBar } from '../components/TopBar';
import { AgentChatPanel } from '../components/student/AgentChatPanel';
import { CaseReportView } from '../components/student/CaseReportView';
import { CatchChallengePanel } from '../components/student/CatchChallengePanel';
import { HavrutaRoom } from '../components/student/HavrutaRoom';
import { OralDefensePanel } from '../components/student/OralDefensePanel';
import { StudentPassport } from '../components/student/StudentPassport';
import { TransferAndReflectionPanel } from '../components/student/TransferAndReflectionPanel';
import { WizardTaskCard } from '../components/student/WizardTaskCard';
import {
  createEmptyStudentRecord,
  exportAllDataAsJSON,
  getActiveStudentSession,
  setActiveStudentSession,
  storageAdapter,
  studentStorageKey,
} from '../services/storageAdapter';
import type {
  AgentConfig,
  AgentId,
  CatchAttempt,
  ChatMessage,
  FontScale,
  HCConfig,
  HCId,
  HavrutaTurn,
  ModuleId,
  OralDefenseRecord,
  QuizSubmission,
  RubricEvaluation,
  ScenarioConfig,
  StudentRecord,
  TaskMode,
  TaskReflection,
} from '../types/minerva';

interface StudentWorkspaceProps {
  hcs: HCConfig[];
  agents: AgentConfig[];
  scenarios: ScenarioConfig[];
  fontScale: FontScale;
  onChangeFontScale: (scale: FontScale) => void;
}

type StudentTab =
  | 'passport'
  | 'mission'
  | 'havruta'
  | 'catch'
  | 'oral'
  | 'transfer'
  | 'report'
  | 'tutorial';

const MODE_LABELS: Record<TaskMode, string> = {
  independent: '獨立模式（關閉 AI）',
  ai_only: 'AI 模式（判讀完整解答）',
  human_ai: '人機協作模式（先想再問）',
};

export const StudentWorkspace: React.FC<StudentWorkspaceProps> = ({
  hcs,
  agents,
  scenarios,
  fontScale,
  onChangeFontScale,
}) => {
  const publishedScenarios = useMemo(
    () => scenarios.filter((s) => s.status !== 'draft'),
    [scenarios]
  );

  const [session, setSession] = useState<{ classCode: string; codename: string } | null>(() =>
    getActiveStudentSession()
  );
  const [classInput, setClassInput] = useState('');
  const [codenameInput, setCodenameInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  const [student, setStudent] = useState<StudentRecord | null>(() => {
    const active = getActiveStudentSession();
    if (!active) return null;
    const all = storageAdapter.getStudents();
    const key = studentStorageKey(active.classCode, active.codename);
    return all[key] || createEmptyStudentRecord(active.classCode, active.codename);
  });

  const [activeTab, setActiveTab] = useState<StudentTab>('passport');
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    publishedScenarios[0]?.id || scenarios[0]?.id || ''
  );
  const [selectedSubtaskId, setSelectedSubtaskId] = useState<string>('');
  const [showRefData, setShowRefData] = useState(true);
  const [catalogOpen, setCatalogOpen] = useState(false);

  const activeScenario = useMemo(
    () =>
      publishedScenarios.find((s) => s.id === selectedScenarioId) ||
      publishedScenarios[0] ||
      scenarios[0],
    [publishedScenarios, scenarios, selectedScenarioId]
  );

  const activeSubtask = useMemo(() => {
    if (!activeScenario) return null;
    return (
      activeScenario.subtasks.find((st) => st.id === selectedSubtaskId) ||
      activeScenario.subtasks[0] ||
      null
    );
  }, [activeScenario, selectedSubtaskId]);

  // Persist student changes
  const updateStudent = (updater: (prev: StudentRecord) => StudentRecord) => {
    setStudent((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      storageAdapter.saveStudent(next);
      return next;
    });
  };

  // Track time spent in current subtask mode while on mission tab
  useEffect(() => {
    if (!student || activeTab !== 'mission' || !activeSubtask) return;
    const mode = activeSubtask.mode;
    const interval = setInterval(() => {
      updateStudent((prev) => ({
        ...prev,
        modeTimeSeconds: {
          ...prev.modeTimeSeconds,
          [mode]: (prev.modeTimeSeconds[mode] || 0) + 5,
        },
      }));
    }, 5000);
    return () => clearInterval(interval);
  }, [student?.codename, activeTab, activeSubtask?.id, activeSubtask?.mode]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cls = classInput.trim().toUpperCase();
    const code = codenameInput.trim();
    if (!cls || !code) {
      setLoginError('請輸入班級代碼與課堂代號。');
      return;
    }
    if (/09\d{8}|@/.test(code)) {
      setLoginError('請勿使用真實手機號碼或電子信箱作為代號，請輸入暱稱或座號代號（例如 101-A03）。');
      return;
    }
    const all = storageAdapter.getStudents();
    const key = studentStorageKey(cls, code);
    const rec = all[key] || createEmptyStudentRecord(cls, code);
    storageAdapter.saveStudent(rec);
    setActiveStudentSession({ classCode: cls, codename: code });
    setSession({ classCode: cls, codename: code });
    setStudent(rec);
    setLoginError(null);
  };

  const handleLogout = () => {
    setActiveStudentSession(null);
    setSession(null);
    setStudent(null);
  };

  if (!session || !student) {
    return (
      <div className="min-h-screen bg-[#F7F5EE] text-[#162230]">
        <TopBar />
        <main className="mx-auto max-w-md px-4 py-14">
          <div className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-7 sm:p-9 shadow-sm">
            <div className="text-xs font-mono text-[#967121]">學生思考室登入</div>
            <h1 className="mt-1 font-serif text-2xl font-bold text-[#0D1B2A]">
              領取你的數位思考護照
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#526071]">
              本系統採匿名設計，僅需班級代碼與課堂代號，不收集真實姓名、學號或定位資訊。
            </p>

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label htmlFor="class-code" className="block text-sm font-semibold text-[#0D1B2A]">
                  班級代碼
                </label>
                <input
                  id="class-code"
                  type="text"
                  required
                  value={classInput}
                  onChange={(e) => setClassInput(e.target.value)}
                  placeholder="例如：101 或 ES103"
                  className="mt-1.5 w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-4 py-2.5 text-base text-[#162230]"
                />
              </div>

              <div>
                <label htmlFor="student-codename" className="block text-sm font-semibold text-[#0D1B2A]">
                  學生代號（勿填真實姓名）
                </label>
                <input
                  id="student-codename"
                  type="text"
                  required
                  value={codenameInput}
                  onChange={(e) => setCodenameInput(e.target.value)}
                  placeholder="例如：玄武岩07、藍鵲A"
                  className="mt-1.5 w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-4 py-2.5 text-base text-[#162230]"
                />
              </div>

              {loginError && (
                <div className="rounded-lg border border-[#A63A3A]/40 bg-[#FFF5F5] p-3 text-sm text-[#A63A3A]">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                className="w-full rounded-lg bg-[#0D1B2A] py-3 text-base font-medium text-[#F7F5EE] hover:bg-[#13263B] cursor-pointer"
              >
                進入思考室
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  const abaoAgent = agents.find((a) => a.id === 'abao') || agents[2] || agents[0];
  const drShiAgent = agents.find((a) => a.id === 'dr_shi') || agents[1] || agents[0];

  const handleExportPersonal = () => {
    const blob = new Blob([exportAllDataAsJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `minerva-${student.classCode}-${student.codename}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearData = () => {
    const fresh = createEmptyStudentRecord(student.classCode, student.codename);
    storageAdapter.saveStudent(fresh);
    setStudent(fresh);
  };

  const handleJumpToModule = (modId: ModuleId) => {
    if (activeScenario) {
      const match = activeScenario.subtasks.find((s) => s.moduleId === modId);
      if (match) setSelectedSubtaskId(match.id);
    }
    setActiveTab(modId === 'M3' ? 'oral' : 'mission');
  };

  return (
    <div className="min-h-screen bg-[#F7F5EE] text-[#162230]">
      <Minerva115CatalogModal open={catalogOpen} onClose={() => setCatalogOpen(false)} />
      <TopBar
        primaryAction={
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C49A3D]/50 px-3.5 py-1.5 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] cursor-pointer whitespace-nowrap"
          >
            <LogOut className="h-4 w-4 text-[#C49A3D]" />
            登出 ({student.codename})
          </button>
        }
      />

      {/* Workspace Sub-Navigation & Scenario Selector */}
      <div className="no-print border-b border-[#D8D2C3] bg-[#FFFFFF]">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {([
                { id: 'passport', label: '思考護照' },
                { id: 'mission', label: '任務實作' },
                { id: 'havruta', label: '哈柏露塔對話室' },
                { id: 'catch', label: '抓包挑戰' },
                { id: 'oral', label: '口語答辯 (M3)' },
                { id: 'transfer', label: '測驗／遷移與反思' },
                { id: 'report', label: '結案報告' },
                { id: 'tutorial', label: '示範教學' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                      : 'text-[#3B4A5A] hover:bg-[#F7F5EE]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCatalogOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-3 py-1.5 text-xs font-semibold text-[#0D1B2A] hover:border-[#C49A3D] whitespace-nowrap cursor-pointer"
              >
                <Library className="h-3.5 w-3.5 text-[#967121]" />
                115 HCs 圖鑑
              </button>

              {activeScenario && (
                <div className="flex items-center gap-2">
                  <label htmlFor="scenario-select" className="text-xs font-medium text-[#526071] whitespace-nowrap">
                    目前情境：
                  </label>
                  <select
                    id="scenario-select"
                    value={activeScenario.id}
                    onChange={(e) => {
                      setSelectedScenarioId(e.target.value);
                      setSelectedSubtaskId('');
                    }}
                    className="max-w-xs rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-3 py-1.5 text-sm font-medium text-[#0D1B2A]"
                  >
                    {publishedScenarios.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {activeTab === 'passport' && (
          <StudentPassport
            student={student}
            hcs={hcs}
            fontScale={fontScale}
            onChangeFontScale={onChangeFontScale}
            onExportPersonalJSON={handleExportPersonal}
            onClearPersonalData={handleClearData}
            onSelectModuleShortcut={handleJumpToModule}
          />
        )}

        {activeTab === 'mission' && activeScenario && activeSubtask && (
          <div className="space-y-6">
            {/* Scenario Briefing & Reference Data */}
            <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] overflow-hidden">
              <div className="grid lg:grid-cols-12 lg:items-stretch">
                {activeScenario.heroImage && (
                  <div className="lg:col-span-4 bg-[#0D1B2A]">
                    <img
                      src={activeScenario.heroImage}
                      alt={activeScenario.title}
                      referrerPolicy="no-referrer"
                      className="h-52 w-full object-cover lg:h-full"
                    />
                  </div>
                )}
                <div className={`${activeScenario.heroImage ? 'lg:col-span-8' : 'lg:col-span-12'} p-6 sm:p-7 space-y-4`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#967121]">
                    <span>
                      {activeScenario.module || activeScenario.category}
                      {activeScenario.isDemo ? ' · 示範情境' : ''}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[#526071]">
                      <Clock className="h-3.5 w-3.5" />
                      本模式累計 {Math.round((student.modeTimeSeconds[activeSubtask.mode] || 0) / 60)} 分鐘
                    </span>
                  </div>
                  <h1 className="font-serif text-2xl font-bold text-[#0D1B2A]">{activeScenario.title}</h1>
                  {activeScenario.demoNotice && (
                    <div className="rounded-lg border border-[#C49A3D]/40 bg-[#F7F5EE] px-3.5 py-2 text-xs text-[#526071]">
                      {activeScenario.demoNotice}
                    </div>
                  )}
                  {activeScenario.bigQuestion && (
                    <div className="rounded-lg border-l-4 border-[#C49A3D] bg-[#0D1B2A] px-4 py-3 text-sm leading-relaxed text-[#F7F5EE]">
                      <span className="font-semibold text-[#C49A3D]">核心大哉問：</span>
                      {activeScenario.bigQuestion}
                    </div>
                  )}
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#243447]">
                    {activeScenario.brief || activeScenario.briefing}
                  </p>
                  {activeScenario.extendedTags && activeScenario.extendedTags.length > 0 && (
                    <p className="text-xs font-mono text-[#967121]">
                      延伸思考習慣：{activeScenario.extendedTags.join(' · ')}
                    </p>
                  )}

                  <div>
                    <button
                      type="button"
                      onClick={() => setShowRefData((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D1B2A] underline decoration-[#C49A3D] underline-offset-4 cursor-pointer"
                    >
                      <FileText className="h-4 w-4 text-[#C49A3D]" />
                      {showRefData ? '收合知識卡與資料表' : '展開知識卡與資料表'}
                    </button>
                    {showRefData && (
                      <div className="mt-3 space-y-4">
                        {activeScenario.knowledgeCards && activeScenario.knowledgeCards.length > 0 && (
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            {activeScenario.knowledgeCards.map((card) => (
                              <div
                                key={card.id}
                                className="rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-3.5 text-xs leading-relaxed text-[#162230]"
                              >
                                <div className="font-bold text-[#0D1B2A]">
                                  <span className="mr-1.5 font-mono text-[#967121]">[{card.id}]</span>
                                  {card.title}
                                </div>
                                <p className="mt-1 text-[#3B4A5A]">{card.content}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        {activeScenario.dataTables && activeScenario.dataTables.length > 0 ? (
                          <div className="space-y-3">
                            {activeScenario.dataTables.map((tbl) => (
                              <div key={tbl.id} className="overflow-x-auto rounded-lg border border-[#D8D2C3] bg-[#FFFFFF]">
                                <div className="bg-[#0D1B2A] px-3.5 py-2 text-xs font-semibold text-[#C49A3D]">
                                  {tbl.title}
                                </div>
                                <table className="w-full text-xs text-left">
                                  <thead>
                                    <tr className="border-b border-[#D8D2C3] bg-[#F7F5EE] text-[#526071]">
                                      {tbl.headers.map((h, hi) => (
                                        <th key={hi} className="px-3 py-2 font-semibold whitespace-nowrap">
                                          {h}
                                        </th>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#ECE8DD]">
                                    {tbl.rows.map((row, ri) => (
                                      <tr key={ri}>
                                        {row.map((cell, ci) => (
                                          <td
                                            key={ci}
                                            className={`px-3 py-2 align-top ${
                                              ci === 0 ? 'font-mono font-bold text-[#967121] whitespace-nowrap' : 'text-[#162230]'
                                            }`}
                                          >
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
                        ) : (
                          <div className="max-h-56 overflow-y-auto rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-[#162230]">
                            {activeScenario.referenceData}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Subtask Tabs + Explicit Mode Indicator */}
            <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0D1B2A]">
                  <BookOpen className="h-4 w-4 text-[#C49A3D]" />
                  <span>選擇模組子任務</span>
                </div>
                <div className="text-sm font-semibold text-[#967121]">
                  目前任務模式：{MODE_LABELS[activeSubtask.mode]}
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {activeScenario.subtasks.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedSubtaskId(st.id)}
                    className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                      st.id === activeSubtask.id
                        ? 'border-[#C49A3D] bg-[#0D1B2A] text-[#F7F5EE]'
                        : 'border-[#D8D2C3] bg-[#F7F5EE] text-[#162230] hover:bg-[#ECE8DD]'
                    }`}
                  >
                    <div className={`text-xs font-mono ${st.id === activeSubtask.id ? 'text-[#C49A3D]' : 'text-[#967121]'}`}>
                      {st.moduleId} · {st.mode === 'independent' ? '獨立' : st.mode === 'ai_only' ? 'AI' : '人機協作'}
                    </div>
                    <div className="mt-1 text-sm font-bold leading-snug">{st.title}</div>
                  </button>
                ))}
              </div>
              <p className="text-sm text-[#3B4A5A]">{activeSubtask.description}</p>
            </section>

            {/* Split Workspace: Wizard Task Card + Agent Chat Panel */}
            <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-6">
                <WizardTaskCard
                  scenario={activeScenario}
                  subtask={activeSubtask}
                  hcs={hcs}
                  mode={activeSubtask.mode}
                  answersByHc={Object.fromEntries(
                    activeSubtask.hcs.map((hcId) => [
                      hcId,
                      student.taskCardAnswers[`${activeScenario.id}:${activeSubtask.id}:${hcId}`] || {},
                    ])
                  )}
                  reviewsByHc={Object.fromEntries(
                    activeSubtask.hcs.map((hcId) => [
                      hcId,
                      student.taskCardReviews[`${activeScenario.id}:${activeSubtask.id}:${hcId}`] || '',
                    ])
                  )}
                  evaluationsByHc={Object.fromEntries(
                    activeSubtask.hcs.map((hcId) => [
                      hcId,
                      student.evaluations[`${activeScenario.id}:${hcId}`],
                    ])
                  )}
                  onUpdateField={(hcId, fieldKey, value) => {
                    const cardKey = `${activeScenario.id}:${activeSubtask.id}:${hcId}`;
                    updateStudent((prev) => ({
                      ...prev,
                      taskCardAnswers: {
                        ...prev.taskCardAnswers,
                        [cardKey]: {
                          ...(prev.taskCardAnswers[cardKey] || {}),
                          [fieldKey]: value,
                        },
                      },
                    }));
                  }}
                  onSaveReview={(hcId, feedback) => {
                    const cardKey = `${activeScenario.id}:${activeSubtask.id}:${hcId}`;
                    updateStudent((prev) => ({
                      ...prev,
                      taskCardReviews: {
                        ...prev.taskCardReviews,
                        [cardKey]: feedback,
                      },
                    }));
                  }}
                  onSaveEvaluation={(hcId, evalResult: RubricEvaluation) => {
                    updateStudent((prev) => {
                      const nextMods = prev.completedModules.includes(activeSubtask.moduleId)
                        ? prev.completedModules
                        : [...prev.completedModules, activeSubtask.moduleId];
                      return {
                        ...prev,
                        completedModules: nextMods,
                        currentScores:
                          evalResult.score !== null
                            ? {
                                ...prev.currentScores,
                                [hcId]: evalResult.score,
                              }
                            : prev.currentScores,
                        evaluations: {
                          ...prev.evaluations,
                          [`${activeScenario.id}:${hcId}`]: evalResult,
                        },
                      };
                    });
                  }}
                />
              </div>

              <div className="lg:col-span-6">
                <AgentChatPanel
                  scenario={activeScenario}
                  subtask={activeSubtask}
                  mode={activeSubtask.mode}
                  agents={agents}
                  conversations={student.conversations}
                  aiModeResponse={student.aiModeResponses[`${activeScenario.id}:${activeSubtask.id}`]}
                  onAppendMessages={(agentId: AgentId, newMsgs: ChatMessage[]) => {
                    const convKey = `${activeScenario.id}:${agentId}`;
                    updateStudent((prev) => ({
                      ...prev,
                      conversations: {
                        ...prev.conversations,
                        [convKey]: [...(prev.conversations[convKey] || []), ...newMsgs],
                      },
                    }));
                  }}
                  onSaveAiModeResponse={(data) => {
                    const key = `${activeScenario.id}:${activeSubtask.id}`;
                    updateStudent((prev) => ({
                      ...prev,
                      aiModeResponses: {
                        ...prev.aiModeResponses,
                        [key]: data,
                      },
                    }));
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'havruta' && activeScenario && (
          <HavrutaRoom
            scenario={activeScenario}
            studentCodename={student.codename}
            turns={student.havrutaTurns[activeScenario.id] || []}
            onSaveTurns={(turns: HavrutaTurn[]) => {
              updateStudent((prev) => ({
                ...prev,
                havrutaTurns: {
                  ...prev.havrutaTurns,
                  [activeScenario.id]: turns,
                },
              }));
            }}
          />
        )}

        {activeTab === 'catch' && activeScenario && (
          <CatchChallengePanel
            scenario={activeScenario}
            abaoAgent={abaoAgent}
            abaoMessages={student.conversations[`${activeScenario.id}:abao`] || []}
            attempts={student.catchAttempts.filter((c) => c.scenarioId === activeScenario.id)}
            onAppendAbaoMessage={(newMsgs) => {
              const convKey = `${activeScenario.id}:abao`;
              updateStudent((prev) => ({
                ...prev,
                conversations: {
                  ...prev.conversations,
                  [convKey]: [...(prev.conversations[convKey] || []), ...newMsgs],
                },
              }));
            }}
            onRecordAttempt={(attempt: CatchAttempt) => {
              updateStudent((prev) => {
                const nextBadges =
                  attempt.isMatch && !prev.badges.includes('真相獵手')
                    ? [...prev.badges, '真相獵手']
                    : prev.badges;
                return {
                  ...prev,
                  badges: nextBadges,
                  catchAttempts: [...prev.catchAttempts, attempt],
                };
              });
            }}
          />
        )}

        {activeTab === 'oral' && activeScenario && (
          <OralDefensePanel
            scenario={activeScenario}
            drShiAvatar={drShiAgent.avatar}
            records={student.oralDefenses.filter((r) => r.scenarioId === activeScenario.id)}
            onSaveRecord={(record: OralDefenseRecord) => {
              updateStudent((prev) => {
                const nextMods = prev.completedModules.includes('M3')
                  ? prev.completedModules
                  : [...prev.completedModules, 'M3' as ModuleId];
                const nextBadges = !prev.badges.includes('蘇格拉底答辯者')
                  ? [...prev.badges, '蘇格拉底答辯者']
                  : prev.badges;
                return {
                  ...prev,
                  completedModules: nextMods,
                  badges: nextBadges,
                  oralDefenses: [...prev.oralDefenses, record],
                  evaluations: record.evaluation
                    ? {
                        ...prev.evaluations,
                        [`${activeScenario.id}:plausibility`]: record.evaluation,
                      }
                    : prev.evaluations,
                };
              });
            }}
          />
        )}

        {activeTab === 'transfer' && activeScenario && (
          <TransferAndReflectionPanel
            scenario={activeScenario}
            hcs={hcs}
            student={student}
            onSaveTransfer={(scId, data) => {
              updateStudent((prev) => ({
                ...prev,
                transferResponses: {
                  ...prev.transferResponses,
                  [scId]: data,
                },
              }));
            }}
            onSaveReflection={(ref: TaskReflection) => {
              updateStudent((prev) => {
                const mergedScores = { ...prev.currentScores };
                Object.entries(ref.selfRatings).forEach(([hcKey, val]) => {
                  if (typeof val === 'number' && !prev.evaluations[`${activeScenario.id}:${hcKey}`]) {
                    mergedScores[hcKey as HCId] = val;
                  }
                });
                return {
                  ...prev,
                  currentScores: mergedScores,
                  reflections: [...prev.reflections, ref],
                };
              });
            }}
            onSaveQuiz={(sub: QuizSubmission) => {
              updateStudent((prev) => {
                const nextPre = { ...prev.preTestScores };
                const nextCurrent = { ...prev.currentScores };
                Object.entries(sub.hcScores).forEach(([hcKey, score]) => {
                  if (typeof score === 'number') {
                    if (sub.phase === 'pre') {
                      nextPre[hcKey as HCId] = score;
                    } else {
                      nextCurrent[hcKey as HCId] = score;
                    }
                  }
                });
                return {
                  ...prev,
                  preTestScores: nextPre,
                  currentScores: nextCurrent,
                  quizSubmissions: [...prev.quizSubmissions, sub],
                };
              });
            }}
          />
        )}

        {activeTab === 'report' && activeScenario && (
          <CaseReportView student={student} scenario={activeScenario} hcs={hcs} />
        )}

        {activeTab === 'tutorial' && (
          <InteractiveTutorial
            defaultTrack="student"
            onJumpStudentTab={(targetTab) => setActiveTab(targetTab)}
          />
        )}
      </main>
    </div>
  );
};
