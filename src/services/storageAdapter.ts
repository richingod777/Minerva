import defaultAgents from '../config/agents.json';
import defaultEvaluators from '../config/evaluators.json';
import defaultHcs from '../config/hcs.json';
import defaultMinerva115Hcs from '../config/minerva_115_hcs.json';
import defaultScenarios from '../config/scenarios.json';
import type {
  AgentConfig,
  EvaluatorConfig,
  FontScale,
  HCConfig,
  HCId,
  MinervaHCEntry,
  ScenarioConfig,
  StudentRecord,
} from '../types/minerva';
import { sanitizeCsvCell } from '../utils/privacy';

const STORAGE_KEYS = {
  STUDENTS: 'minerva_students_v1',
  ACTIVE_SESSION: 'minerva_active_student_v1',
  SCENARIOS: 'minerva_scenarios_v1',
  AGENTS: 'minerva_agents_v1',
  EVALUATORS: 'minerva_evaluators_v1',
  HCS: 'minerva_hcs_v1',
  PRIVACY_ACK: 'minerva_privacy_ack_v1',
  FONT_SCALE: 'minerva_font_scale_v1',
};

export interface MinervaStorageAdapter {
  getStudents(): Record<string, StudentRecord>;
  saveStudent(student: StudentRecord): void;
  getScenarios(): ScenarioConfig[];
  saveScenarios(scenarios: ScenarioConfig[]): void;
  resetDemoScenarios(): ScenarioConfig[];
  getAgents(): AgentConfig[];
  saveAgents(agents: AgentConfig[]): void;
  getEvaluators(): Record<'catch_judge' | 'hc_grader', EvaluatorConfig>;
  saveEvaluators(evaluators: Record<'catch_judge' | 'hc_grader', EvaluatorConfig>): void;
  getHCs(): HCConfig[];
  getAll115HCs(): MinervaHCEntry[];
  clearAllLocalData(): void;
}

export function createEmptyStudentRecord(classCode: string, codename: string): StudentRecord {
  const zeroScores: Record<HCId, number> = {
    rightproblem: 1,
    breakitdown: 1,
    gapanalysis: 1,
    constraints: 1,
    plausibility: 1,
    powerdynamics: 1,
    selflearning: 1,
  };
  return {
    classCode: classCode.trim().toUpperCase(),
    codename: codename.trim(),
    createdAt: Date.now(),
    preTestScores: { ...zeroScores },
    currentScores: { ...zeroScores },
    badges: [],
    completedModules: [],
    taskCardAnswers: {},
    taskCardReviews: {},
    aiModeResponses: {},
    conversations: {},
    evaluations: {},
    catchAttempts: [],
    havrutaTurns: {},
    oralDefenses: [],
    transferResponses: {},
    reflections: [],
    quizSubmissions: [],
    modeTimeSeconds: {
      independent: 0,
      ai_only: 0,
      human_ai: 0,
    },
  };
}

export function studentStorageKey(classCode: string, codename: string): string {
  return `${classCode.trim().toUpperCase()}::${codename.trim()}`;
}

class LocalStorageAdapter implements MinervaStorageAdapter {
  getStudents(): Record<string, StudentRecord> {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.STUDENTS);
      return raw ? (JSON.parse(raw) as Record<string, StudentRecord>) : {};
    } catch {
      return {};
    }
  }

  saveStudent(student: StudentRecord): void {
    const all = this.getStudents();
    const key = studentStorageKey(student.classCode, student.codename);
    all[key] = student;
    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(all));
  }

  getScenarios(): ScenarioConfig[] {
    const defaults = defaultScenarios as unknown as ScenarioConfig[];
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SCENARIOS);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as ScenarioConfig[];
      if (!Array.isArray(parsed) || parsed.length === 0) return defaults;
      // Migrate older cached demo scenarios so S1, S2 & S3 with knowledgeCards/dataTables load seamlessly
      const hasS1 = parsed.some((s) => s.id === 'S1' && Array.isArray(s.knowledgeCards));
      if (!hasS1) {
        const customOnly = parsed.filter((s) => !s.isDemo);
        const merged = [...customOnly, ...defaults];
        localStorage.setItem(STORAGE_KEYS.SCENARIOS, JSON.stringify(merged));
        return merged;
      }
      const existingIds = new Set(parsed.map((s) => s.id));
      const missingDemos = defaults.filter((d) => !existingIds.has(d.id));
      if (missingDemos.length > 0) {
        const merged = [...parsed, ...missingDemos];
        localStorage.setItem(STORAGE_KEYS.SCENARIOS, JSON.stringify(merged));
        return merged;
      }
      return parsed;
    } catch {
      return defaults;
    }
  }

  saveScenarios(scenarios: ScenarioConfig[]): void {
    localStorage.setItem(STORAGE_KEYS.SCENARIOS, JSON.stringify(scenarios));
  }

  resetDemoScenarios(): ScenarioConfig[] {
    const defaults = defaultScenarios as unknown as ScenarioConfig[];
    const current = this.getScenarios().filter((s) => !s.isDemo);
    const next = [...current, ...defaults];
    this.saveScenarios(next);
    return next;
  }

  getAgents(): AgentConfig[] {
    const defaults = defaultAgents as AgentConfig[];
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.AGENTS);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as AgentConfig[];
      if (!Array.isArray(parsed) || parsed.length === 0) return defaults;
      // Ensure cached agents include the updated {{knowledge_cards}} template system
      const hasTemplates = parsed.some((a) => a.systemInstruction?.includes('{{knowledge_cards}}'));
      if (!hasTemplates) {
        localStorage.setItem(STORAGE_KEYS.AGENTS, JSON.stringify(defaults));
        return defaults;
      }
      return parsed;
    } catch {
      return defaults;
    }
  }

  saveAgents(agents: AgentConfig[]): void {
    localStorage.setItem(STORAGE_KEYS.AGENTS, JSON.stringify(agents));
  }

  getEvaluators(): Record<'catch_judge' | 'hc_grader', EvaluatorConfig> {
    const defaults = defaultEvaluators as Record<'catch_judge' | 'hc_grader', EvaluatorConfig>;
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.EVALUATORS);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Record<'catch_judge' | 'hc_grader', EvaluatorConfig>;
      if (parsed?.catch_judge?.systemInstruction && parsed?.hc_grader?.systemInstruction) {
        return parsed;
      }
      return defaults;
    } catch {
      return defaults;
    }
  }

  saveEvaluators(evaluators: Record<'catch_judge' | 'hc_grader', EvaluatorConfig>): void {
    localStorage.setItem(STORAGE_KEYS.EVALUATORS, JSON.stringify(evaluators));
  }

  getHCs(): HCConfig[] {
    return defaultHcs as HCConfig[];
  }

  getAll115HCs(): MinervaHCEntry[] {
    return defaultMinerva115Hcs as MinervaHCEntry[];
  }

  clearAllLocalData(): void {
    Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
  }
}

export const storageAdapter: MinervaStorageAdapter = new LocalStorageAdapter();

export function getActiveStudentSession(): { classCode: string; codename: string } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ACTIVE_SESSION);
    return raw ? (JSON.parse(raw) as { classCode: string; codename: string }) : null;
  } catch {
    return null;
  }
}

export function setActiveStudentSession(session: { classCode: string; codename: string } | null): void {
  if (!session) {
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_SESSION);
    return;
  }
  localStorage.setItem(STORAGE_KEYS.ACTIVE_SESSION, JSON.stringify(session));
}

export function hasAcknowledgedPrivacy(): boolean {
  return localStorage.getItem(STORAGE_KEYS.PRIVACY_ACK) === '1';
}

export function setAcknowledgedPrivacy(): void {
  localStorage.setItem(STORAGE_KEYS.PRIVACY_ACK, '1');
}

export function getFontScale(): FontScale {
  const val = localStorage.getItem(STORAGE_KEYS.FONT_SCALE);
  if (val === 'large' || val === 'xlarge') return val;
  return 'standard';
}

export function saveFontScale(scale: FontScale): void {
  localStorage.setItem(STORAGE_KEYS.FONT_SCALE, scale);
}

export function exportAllDataAsJSON(): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      students: Object.values(storageAdapter.getStudents()),
      scenarios: storageAdapter.getScenarios(),
      agents: storageAdapter.getAgents(),
      evaluators: storageAdapter.getEvaluators(),
    },
    null,
    2
  );
}

export function exportQualitativeCSV(type: 'conversations' | 'evaluations' | 'catch' | 'quizzes'): string {
  const students = Object.values(storageAdapter.getStudents());
  const rows: string[][] = [];

  if (type === 'conversations') {
    rows.push([
      '班級代碼',
      '學生代號',
      '情境ID',
      'AI夥伴',
      '角色',
      '思考層次(Bloom)',
      '直接討答案',
      '證據引用次數',
      '埋入陷阱ID',
      '內容',
      '時間',
    ]);
    students.forEach((st) => {
      Object.entries(st.conversations).forEach(([convKey, msgs]) => {
        const [scenarioId, agentId] = convKey.split(':');
        msgs.forEach((m) => {
          rows.push([
            st.classCode,
            st.codename,
            scenarioId || '',
            agentId || '',
            m.role === 'student' ? '學生' : 'AI',
            m.bloomLevel || '',
            m.askedForDirectAnswer === undefined ? '' : m.askedForDirectAnswer ? '是' : '否',
            m.evidenceCitationCount !== undefined ? String(m.evidenceCitationCount) : '',
            m.trapsUsed ? m.trapsUsed.join(';') : '',
            m.text,
            new Date(m.timestamp).toISOString(),
          ]);
        });
      });
    });
  } else if (type === 'evaluations') {
    rows.push(['班級代碼', '學生代號', '情境ID', 'HC', 'AI初評分數', '教師覆寫分數', '學生原話證據', 'AI回饋', '教師備註']);
    students.forEach((st) => {
      Object.entries(st.evaluations).forEach(([evalKey, ev]) => {
        const [scenarioId] = evalKey.split(':');
        rows.push([
          st.classCode,
          st.codename,
          scenarioId || '',
          ev.hc,
          ev.score === null ? '證據不足' : String(ev.score),
          ev.teacherScore !== undefined ? String(ev.teacherScore) : '',
          ev.evidence,
          ev.feedback,
          ev.teacherNote || '',
        ]);
      });
    });
  } else if (type === 'catch') {
    rows.push([
      '班級代碼',
      '學生代號',
      '情境ID',
      '選取句子',
      '錯在哪',
      '提出證據',
      '正確說法',
      '命中陷阱ID',
      '判定等級',
      '總分(0-8)',
      '時間',
    ]);
    students.forEach((st) => {
      st.catchAttempts.forEach((c) => {
        rows.push([
          st.classCode,
          st.codename,
          c.scenarioId,
          c.quotedSentence,
          c.whatIsWrong,
          c.evidence,
          c.correctStatement,
          c.matchedTrapId || '無',
          c.verdict || (c.isMatch ? 'full' : 'miss'),
          String(c.score),
          new Date(c.timestamp).toISOString(),
        ]);
      });
    });
  } else if (type === 'quizzes') {
    rows.push(['班級代碼', '學生代號', '測驗階段', '情境ID', '答對題數', '總題數', '各題選項紀錄', '時間']);
    students.forEach((st) => {
      st.quizSubmissions.forEach((q) => {
        rows.push([
          st.classCode,
          st.codename,
          q.phase === 'pre' ? '前測' : '後測',
          q.scenarioId,
          String(q.correctCount),
          String(q.totalCount),
          JSON.stringify(q.answers),
          new Date(q.timestamp).toISOString(),
        ]);
      });
    });
  }

  return '\uFEFF' + rows.map((r) => r.map(sanitizeCsvCell).join(',')).join('\n');
}

export function exportStudentPersonalJSON(student: StudentRecord): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      privacyNote: '僅包含此課堂代號之本機思考歷程數據，無真實姓名或個人隱私欄位。',
      student,
    },
    null,
    2
  );
}

export function exportStudentPersonalCSV(student: StudentRecord, hcs: HCConfig[]): string {
  const rows: string[][] = [
    ['紀錄類型', '情境或項目', '階段／子分類', '數值／評分', '內容／證據與反思', '時間'],
  ];

  hcs.forEach((hc) => {
    const evalEntry = Object.entries(student.evaluations).find(([, ev]) => ev.hc === hc.id);
    const ev = evalEntry?.[1];
    const scenarioId = evalEntry?.[0]?.split(':')[0] || '綜合';
    const currentScoreText = ev
      ? ev.teacherScore !== undefined
        ? String(ev.teacherScore)
        : ev.score !== null
        ? String(ev.score)
        : '證據不足'
      : String(student.currentScores[hc.id] ?? 1);
    rows.push([
      '思考習慣評量',
      `${hc.tag} ${hc.name}`,
      scenarioId,
      `前測:${student.preTestScores[hc.id] ?? 1} / 目前:${currentScoreText}`,
      ev ? `證據:${ev.evidence} | 回饋:${ev.teacherNote || ev.feedback}` : '尚未進行 Rubric 評量',
      ev ? new Date(ev.evaluatedAt).toISOString() : '',
    ]);
  });

  Object.entries(student.taskCardAnswers).forEach(([cardKey, fields]) => {
    rows.push([
      '任務精靈填答',
      cardKey,
      '任務卡',
      '',
      Object.entries(fields)
        .map(([k, v]) => `${k}: ${v}`)
        .join(' | '),
      '',
    ]);
  });

  Object.entries(student.conversations).forEach(([convKey, msgs]) => {
    msgs.forEach((m) => {
      rows.push([
        'AI對話紀錄',
        convKey,
        m.role === 'student' ? '學生' : `AI(${m.agentId || ''})`,
        m.bloomLevel || '',
        m.preliminaryThought ? `[初步想法] ${m.preliminaryThought} | ${m.text}` : m.text,
        new Date(m.timestamp).toISOString(),
      ]);
    });
  });

  Object.entries(student.havrutaTurns).forEach(([scId, turns]) => {
    turns.forEach((t) => {
      rows.push([
        '哈柏露塔對話',
        scId,
        `步驟 ${t.step} (${t.speaker})`,
        t.role,
        t.text,
        new Date(t.timestamp).toISOString(),
      ]);
    });
  });

  student.catchAttempts.forEach((c) => {
    rows.push([
      '抓包挑戰',
      c.scenarioId,
      c.verdict || (c.isMatch ? 'full' : 'miss'),
      `${c.score}/8`,
      `引用:${c.quotedSentence} | 錯因:${c.whatIsWrong} | 證據:${c.evidence} | 修正:${c.correctStatement}`,
      new Date(c.timestamp).toISOString(),
    ]);
  });

  student.oralDefenses.forEach((o) => {
    rows.push([
      'M3口語答辯',
      o.scenarioId,
      '答辯逐字稿',
      o.evaluation && o.evaluation.score !== null ? `${o.evaluation.score}/5` : '',
      `${o.transcript} | 追問回答:${o.followUpAnswers.join(' / ')}`,
      new Date(o.timestamp).toISOString(),
    ]);
  });

  student.reflections.forEach((r) => {
    rows.push([
      '任務反思',
      r.scenarioId,
      r.subtaskId,
      '',
      `靠自己:${r.reliedOnSelf} | 靠AI:${r.reliedOnAI} | 不同意AI:${r.disagreedWithAI}`,
      new Date(r.timestamp).toISOString(),
    ]);
  });

  rows.push([
    '任務模式時間統計',
    '全情境累計(秒)',
    '獨立/AI/人機協作',
    `${student.modeTimeSeconds.independent}/${student.modeTimeSeconds.ai_only}/${student.modeTimeSeconds.human_ai}`,
    `已完成模組: ${student.completedModules.join(', ')}`,
    new Date().toISOString(),
  ]);

  return '\uFEFF' + rows.map((r) => r.map(sanitizeCsvCell).join(',')).join('\n');
}
