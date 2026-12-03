import type {
  AgentId,
  CatchScores,
  CatchVerdict,
  ChatMessage,
  DataTable,
  EmbeddedError,
  ErrorDifficulty,
  HCId,
  HavrutaTurn,
  KnowledgeCard,
  RubricEvaluation,
  ScenarioConfig,
  ScenarioTrap,
  TaskMode,
} from '../types/minerva';

export interface ApiError extends Error {
  status?: number;
  isTimeout?: boolean;
}

const DEFAULT_TIMEOUT_MS = 45000;
const MAX_RETRIES = 2;

async function fetchWithRetry<T>(
  url: string,
  options: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<T> {
  let lastError: ApiError | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(options.headers || {}),
        },
      });
      clearTimeout(timer);

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const err: ApiError = new Error(
          typeof data?.error === 'string' ? data.error : `伺服器回應錯誤（${response.status}）`
        );
        err.status = response.status;

        if ([429, 502, 503, 504].includes(response.status) && attempt < MAX_RETRIES) {
          lastError = err;
          await new Promise((r) => setTimeout(r, 700 * Math.pow(2, attempt)));
          continue;
        }
        throw err;
      }

      return data as T;
    } catch (rawErr) {
      clearTimeout(timer);
      const isAbort = rawErr instanceof DOMException && rawErr.name === 'AbortError';
      if (isAbort) {
        const timeoutErr: ApiError = new Error('連線逾時（超過 35 秒），請檢查網路狀態或稍後再試。');
        timeoutErr.isTimeout = true;
        lastError = timeoutErr;
        if (attempt < MAX_RETRIES) {
          await new Promise((r) => setTimeout(r, 600 * Math.pow(2, attempt)));
          continue;
        }
        throw timeoutErr;
      }

      if (rawErr instanceof TypeError && attempt < MAX_RETRIES) {
        lastError = rawErr;
        await new Promise((r) => setTimeout(r, 700 * Math.pow(2, attempt)));
        continue;
      }

      throw rawErr;
    }
  }

  throw lastError || new Error('API 呼叫失敗，請稍後再試。');
}

export async function checkServerHealth(): Promise<{ ok: boolean; geminiConfigured: boolean }> {
  return fetchWithRetry('/api/health', { method: 'GET' }, 8000);
}

export async function chatWithAgent(params: {
  agentId: AgentId;
  scenarioId?: string;
  messages: Array<{ role: 'student' | 'agent'; text: string }>;
  scenarioBriefing: string;
  referenceData: string;
  knowledgeCards?: KnowledgeCard[];
  dataTables?: DataTable[];
  mode?: TaskMode;
  hcFocus?: string[];
  havrutaStep?: 1 | 2 | 3 | 4;
  errorDifficulty?: ErrorDifficulty;
  usedTrapIds?: string[];
  caughtIds?: string[];
  traps?: ScenarioTrap[];
  trapSets?: Record<string, string[]>;
  embeddedErrors?: EmbeddedError[];
  systemInstructionOverride?: string;
  teacherToken?: string | null;
  extraContext?: string;
}): Promise<{ reply: string; traps_used: string[] }> {
  const headers: Record<string, string> = {};
  if (params.teacherToken) {
    headers.Authorization = `Bearer ${params.teacherToken}`;
  }
  return fetchWithRetry('/api/gemini/chat', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      agentId: params.agentId,
      scenarioId: params.scenarioId,
      messages: params.messages,
      scenarioBriefing: params.scenarioBriefing,
      referenceData: params.referenceData,
      knowledgeCards: params.knowledgeCards,
      dataTables: params.dataTables,
      mode: params.mode,
      hcFocus: params.hcFocus,
      havrutaStep: params.havrutaStep,
      errorDifficulty: params.errorDifficulty,
      usedTrapIds: params.usedTrapIds,
      caughtIds: params.caughtIds,
      traps: params.traps,
      trapSets: params.trapSets,
      embeddedErrors: params.embeddedErrors,
      systemInstructionOverride: params.systemInstructionOverride,
      extraContext: params.extraContext,
    }),
  });
}

export async function reviewTaskCard(params: {
  scenarioId?: string;
  hcName: string;
  hcDefinition: string;
  fieldAnswers: Record<string, string>;
  scenarioBriefing: string;
  referenceData: string;
  knowledgeCards?: KnowledgeCard[];
  dataTables?: DataTable[];
}): Promise<{ feedback: string }> {
  return fetchWithRetry('/api/gemini/assist', {
    method: 'POST',
    body: JSON.stringify({ action: 'review_task_card', payload: params }),
  });
}

export async function generateAiModeSolution(params: {
  scenarioId?: string;
  subtaskTitle: string;
  subtaskDescription: string;
  hcs: HCId[];
  scenarioBriefing: string;
  referenceData: string;
  knowledgeCards?: KnowledgeCard[];
  dataTables?: DataTable[];
}): Promise<{ aiSolution: string }> {
  return fetchWithRetry('/api/gemini/assist', {
    method: 'POST',
    body: JSON.stringify({ action: 'generate_ai_mode_solution', payload: params }),
  });
}

export async function requestHavrutaFeedback(params: {
  scenarioId?: string;
  step: 1 | 2 | 3 | 4;
  turns: Array<{ speaker: string; role: string; text: string }>;
  scenarioBriefing: string;
  referenceData: string;
  knowledgeCards?: KnowledgeCard[];
  dataTables?: DataTable[];
}): Promise<{ reply: string }> {
  return fetchWithRetry('/api/gemini/assist', {
    method: 'POST',
    body: JSON.stringify({ action: 'havruta_feedback', payload: params }),
  });
}

export async function evaluateCatchAttempt(params: {
  scenarioId?: string;
  quotedSentence: string;
  whatIsWrong: string;
  evidence: string;
  correctStatement: string;
  difficulty?: ErrorDifficulty;
  usedTrapIds?: string[];
  traps?: ScenarioTrap[];
  trapSets?: Record<string, string[]>;
  embeddedErrors?: EmbeddedError[];
  referenceData: string;
  knowledgeCards?: KnowledgeCard[];
  dataTables?: DataTable[];
}): Promise<{
  matched_trap_id: string | null;
  verdict: CatchVerdict;
  scores: CatchScores;
  score: number;
  isMatch: boolean;
  feedback: string;
}> {
  return fetchWithRetry('/api/gemini/assist', {
    method: 'POST',
    body: JSON.stringify({ action: 'catch_evaluate', payload: params }),
  });
}

export async function requestCatchReveal(params: {
  scenarioId?: string;
  difficulty?: ErrorDifficulty;
  usedTrapIds?: string[];
  caughtIds?: string[];
  traps?: ScenarioTrap[];
  trapSets?: Record<string, string[]>;
  embeddedErrors?: EmbeddedError[];
  referenceData: string;
  knowledgeCards?: KnowledgeCard[];
  dataTables?: DataTable[];
}): Promise<{ revealText: string }> {
  return fetchWithRetry('/api/gemini/assist', {
    method: 'POST',
    body: JSON.stringify({ action: 'catch_reveal', payload: params }),
  });
}

export async function requestOralDefenseTurn(params: {
  scenarioId?: string;
  transcript: string;
  dialogueTurns: Array<{ role: 'student' | 'agent'; text: string }>;
  scenarioBriefing: string;
  referenceData: string;
  knowledgeCards?: KnowledgeCard[];
  dataTables?: DataTable[];
}): Promise<{ reply: string; isFinished: boolean }> {
  return fetchWithRetry('/api/gemini/assist', {
    method: 'POST',
    body: JSON.stringify({ action: 'oral_defense_turn', payload: params }),
  });
}

export async function evaluateTransferChallenge(params: {
  promptText: string;
  chosenHCs: HCId[];
  studentResponse: string;
}): Promise<{ feedback: string }> {
  return fetchWithRetry('/api/gemini/assist', {
    method: 'POST',
    body: JSON.stringify({ action: 'transfer_evaluate', payload: params }),
  });
}

export async function evaluateRubric(params: {
  hcId: HCId;
  scenarioTitle: string;
  studentArtifacts: {
    taskCardAnswers?: Record<string, string>;
    agentDialogue?: string[];
    havrutaExcerpt?: string[];
    catchExcerpt?: string[];
    oralDefenseTranscript?: string;
  };
}): Promise<RubricEvaluation> {
  const res = await fetchWithRetry<{
    hc: HCId;
    score: number | null;
    evidence: string;
    feedback: string;
    nextStep: string;
  }>('/api/gemini/evaluate', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  return {
    ...res,
    evaluatedAt: Date.now(),
  };
}

export async function analyzeDialogueAsTeacher(
  messages: ChatMessage[],
  teacherToken?: string | null
): Promise<{
  annotations: Array<{
    messageId: string;
    bloomLevel: '記憶' | '理解' | '應用' | '分析' | '評鑑';
    askedForDirectAnswer: boolean;
    evidenceCitationCount: number;
  }>;
}> {
  const headers: Record<string, string> = {};
  if (teacherToken) headers.Authorization = `Bearer ${teacherToken}`;
  return fetchWithRetry('/api/gemini/analyze-dialogue', {
    method: 'POST',
    headers,
    body: JSON.stringify({ messages }),
  });
}

export async function generateScenarioDraftAsTeacher(
  params: {
    topic: string;
    category: '地球科學' | '跨域整合';
    selectedHCs: HCId[];
    extendedTags?: string[];
    difficulty: ErrorDifficulty;
  },
  teacherToken?: string | null
): Promise<{
  draft: {
    title: string;
    bigQuestion: string;
    briefing: string;
    referenceData: string;
    knowledgeCards: KnowledgeCard[];
    dataTables: DataTable[];
    traps: ScenarioTrap[];
    teacherNotes: {
      teachingGoal: string;
      commonMisconceptions: string[];
      facilitationTips: string;
    };
    transferChallengePrompt: string;
    quizQuestions: Array<Omit<ScenarioConfig['quizQuestions'][number], 'id'>>;
  };
}> {
  const headers: Record<string, string> = {};
  if (teacherToken) headers.Authorization = `Bearer ${teacherToken}`;
  return fetchWithRetry('/api/gemini/generate-scenario', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
}

export async function fetchHavrutaRoom(roomCode: string): Promise<{
  room: {
    roomCode: string;
    scenarioId: string;
    step: 1 | 2 | 3 | 4;
    turns: HavrutaTurn[];
    updatedAt: number;
  } | null;
}> {
  return fetchWithRetry(`/api/havruta/${encodeURIComponent(roomCode)}`, { method: 'GET' }, 8000);
}

export async function postHavrutaUpdate(
  roomCode: string,
  payload: {
    scenarioId?: string;
    step?: 1 | 2 | 3 | 4;
    turn?: HavrutaTurn;
  }
): Promise<{
  room: {
    roomCode: string;
    scenarioId: string;
    step: 1 | 2 | 3 | 4;
    turns: HavrutaTurn[];
    updatedAt: number;
  };
}> {
  return fetchWithRetry(`/api/havruta/${encodeURIComponent(roomCode)}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
