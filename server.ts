import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type, type GenerateContentResponse } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, '.data');
const TEACHER_AUTH_FILE = path.resolve(DATA_DIR, 'teacher_auth.json');
const HAVRUTA_FILE = path.resolve(DATA_DIR, 'havruta_rooms.json');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredTeacherAuth {
  salt: string;
  hash: string;
  claimedAt: number;
}

interface HavrutaRoom {
  roomCode: string;
  scenarioId: string;
  step: 1 | 2 | 3 | 4;
  turns: Array<{
    id: string;
    step: 1 | 2 | 3 | 4;
    speaker: string;
    role: 'student' | 'ai';
    text: string;
    timestamp: number;
  }>;
  updatedAt: number;
}

interface KnowledgeCardRaw {
  id: string;
  title: string;
  content: string;
}

interface DataTableRaw {
  id: string;
  title: string;
  headers: string[];
  rows: string[][];
}

interface ScenarioTrapRaw {
  id: string;
  errorType: string;
  difficulty: string;
  claim: string;
  truth: string;
  evidenceRef: string;
}

interface EmbeddedErrorRaw {
  id?: string;
  errorType: string;
  difficulty: string;
  plantedClaim: string;
  truthExplanation: string;
  evidenceRef: string;
}

interface ScenarioRaw {
  id: string;
  title: string;
  briefing?: string;
  brief?: string;
  referenceData?: string;
  knowledgeCards?: KnowledgeCardRaw[];
  dataTables?: DataTableRaw[];
  traps?: ScenarioTrapRaw[];
  trapSets?: Record<string, string[]>;
  embeddedErrors?: EmbeddedErrorRaw[];
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readStoredTeacherAuth(): StoredTeacherAuth | null {
  try {
    if (!fs.existsSync(TEACHER_AUTH_FILE)) return null;
    const raw = fs.readFileSync(TEACHER_AUTH_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as StoredTeacherAuth;
    if (parsed?.salt && parsed?.hash) return parsed;
    return null;
  } catch {
    return null;
  }
}

function hashPasscode(passcode: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyScryptPasscode(passcode: string, stored: StoredTeacherAuth): boolean {
  const candidate = crypto.scryptSync(passcode, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function createTeacherToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'teacher',
      iat: Date.now(),
      exp: Date.now() + 1000 * 60 * 60 * 12,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyTeacherToken(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return false;
    const [payload, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return false;
    }
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'teacher' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice('Bearer '.length).trim();
}

function requireTeacherAuth(_req: Request, _res: Response, next: NextFunction): void {
  // Teacher console uses direct login access without passcode verification per user specification.
  next();
}

const DEFAULT_AGENTS = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, 'src/config/agents.json'), 'utf-8')
) as Array<{
  id: string;
  name: string;
  systemInstruction: string;
}>;

const DEFAULT_EVALUATORS = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, 'src/config/evaluators.json'), 'utf-8')
) as {
  catch_judge: { id: string; name: string; description: string; systemInstruction: string };
  hc_grader: { id: string; name: string; description: string; systemInstruction: string };
};

const DEFAULT_HCS = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, 'src/config/hcs.json'), 'utf-8')
) as Array<{
  id: string;
  tag: string;
  name: string;
  definition: string;
  rubric: Record<string, string>;
}>;

const DEFAULT_SCENARIOS = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, 'src/config/scenarios.json'), 'utf-8')
) as ScenarioRaw[];

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_NOT_CONFIGURED');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractResponseText(response: GenerateContentResponse): string {
  const direct = (response.text || '').trim();
  if (direct) return direct;
  const parts = response.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .filter((p) => typeof p?.text === 'string' && !(p as { thought?: boolean }).thought)
    .map((p) => p.text as string)
    .join('')
    .trim();
}

async function withGeminiRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const raw = err instanceof Error ? err.message : String(err);
      const isTransient =
        raw.includes('503') ||
        raw.includes('UNAVAILABLE') ||
        raw.includes('high demand') ||
        raw.includes('ECONNRESET') ||
        raw.includes('ETIMEDOUT') ||
        raw.includes('EMPTY_RESPONSE');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
  }
  throw lastError;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw === 'GEMINI_API_KEY_NOT_CONFIGURED') {
    return {
      status: 503,
      message: '尚未偵測到有效的 GEMINI_API_KEY。請在 AI Studio 的 Settings > Secrets 面板設定環境變數後重試。',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'GEMINI_API_KEY 驗證無效或權限不足，請在 Settings > Secrets 檢查 API 金鑰設定。',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: '目前 AI 請求次數已達上限，請稍候幾秒後再試。',
    };
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return {
      status: 503,
      message: 'AI 模型目前流量尖峰暫時忙碌，請稍候幾秒後再試一次。',
    };
  }
  if (raw.includes('EMPTY_RESPONSE')) {
    return {
      status: 502,
      message: 'AI 夥伴本次未回傳有效文字內容，請再點擊一次重試。',
    };
  }
  return {
    status: 500,
    message: `AI 服務暫時發生異常：${raw.slice(0, 180)}`,
  };
}

function toModeLabel(mode?: string): '獨立' | 'AI' | '人機協作' {
  if (mode === 'independent' || mode === '獨立') return '獨立';
  if (mode === 'ai_only' || mode === 'AI') return 'AI';
  return '人機協作';
}

function toDifficultyLabel(diff?: string): '簡單' | '中等' | '困難' {
  if (diff === 'easy' || diff === '簡單') return '簡單';
  if (diff === 'hard' || diff === '困難') return '困難';
  return '中等';
}

function formatKnowledgeCards(
  scenarioId?: string,
  cards?: KnowledgeCardRaw[],
  fallbackReference?: string
): string {
  const builtIn = scenarioId ? DEFAULT_SCENARIOS.find((s) => s.id === scenarioId) : undefined;
  const sourceCards = cards && cards.length > 0 ? cards : builtIn?.knowledgeCards;
  if (sourceCards && sourceCards.length > 0) {
    return sourceCards.map((c) => `[${c.id}] ${c.title}：${c.content}`).join('\n');
  }
  return fallbackReference ? `（本情境參考知識）\n${fallbackReference}` : '（無知識卡）';
}

function formatDataTables(
  scenarioId?: string,
  tables?: DataTableRaw[],
  fallbackReference?: string
): string {
  const builtIn = scenarioId ? DEFAULT_SCENARIOS.find((s) => s.id === scenarioId) : undefined;
  const sourceTables = tables && tables.length > 0 ? tables : builtIn?.dataTables;
  if (sourceTables && sourceTables.length > 0) {
    return sourceTables
      .map((tbl) => {
        const headerLine = tbl.headers.join(' | ');
        const rowsText = tbl.rows.map((r) => `[${r[0]}] ${r.slice(1).join(' | ')}`).join('\n');
        return `【${tbl.title}】\n欄位：${headerLine}\n${rowsText}`;
      })
      .join('\n\n');
  }
  return fallbackReference ? `【參考資料列】\n${fallbackReference}` : '（無資料表）';
}

function resolveActiveTraps(
  scenarioId?: string,
  difficultyRaw?: string,
  trapsPayload?: ScenarioTrapRaw[],
  trapSetsPayload?: Record<string, string[]>,
  embeddedErrorsPayload?: EmbeddedErrorRaw[]
): ScenarioTrapRaw[] {
  const diffLabel = toDifficultyLabel(difficultyRaw);
  const builtIn = scenarioId ? DEFAULT_SCENARIOS.find((s) => s.id === scenarioId) : undefined;

  const trapPool =
    trapsPayload && trapsPayload.length > 0
      ? trapsPayload
      : builtIn?.traps && builtIn.traps.length > 0
      ? builtIn.traps
      : [];

  const trapSets = trapSetsPayload || builtIn?.trapSets;

  if (trapPool.length > 0) {
    const allowedIds = trapSets?.[diffLabel];
    if (allowedIds && allowedIds.length > 0) {
      const subset = trapPool.filter((t) => allowedIds.includes(t.id));
      if (subset.length > 0) return subset;
    }
    const byDiff = trapPool.filter((t) => toDifficultyLabel(t.difficulty) === diffLabel);
    return byDiff.length > 0 ? byDiff : trapPool;
  }

  const fallbackList = embeddedErrorsPayload || builtIn?.embeddedErrors || [];
  if (fallbackList.length > 0) {
    const mapped = fallbackList.map((e, idx) => ({
      id: e.id || `E${idx + 1}`,
      errorType: e.errorType,
      difficulty: toDifficultyLabel(e.difficulty),
      claim: e.plantedClaim,
      truth: e.truthExplanation,
      evidenceRef: e.evidenceRef,
    }));
    const byDiff = mapped.filter((t) => t.difficulty === diffLabel);
    return byDiff.length > 0 ? byDiff : mapped;
  }

  return [];
}

function formatActiveTrapsText(traps: ScenarioTrapRaw[]): string {
  if (traps.length === 0) {
    return 'E1（自訂陷阱）：依情境自然埋入 1–2 個把相關當因果或忽略物理／資源限制的錯誤陳述。';
  }
  return traps
    .map(
      (t) =>
        `- ${t.id}｜難度：${t.difficulty}｜類型：${t.errorType}\n  錯誤說法：${t.claim}\n  真實狀況：${t.truth}（依據：${t.evidenceRef}）`
    )
    .join('\n');
}

function computeConfirmationUnlocked(
  messages: Array<{ role: string; text: string }>,
  explicitFlag?: boolean
): boolean {
  if (typeof explicitFlag === 'boolean') return explicitFlag;
  const studentMsgs = messages.filter((m) => m.role === 'student');
  if (studentMsgs.length < 3) return false;
  const evidencePattern = /(\[[KGDHRP]\d+\]|資料第\s*\d+|K\d|D0?\d|G\d|H\d|R\d|P\d|\d+\s*(mm|km|%|億|萬|公尺|倍|人|床|秒|分鐘))/i;
  const citedTurns = studentMsgs.filter((m) => evidencePattern.test(m.text)).length;
  return citedTurns >= 2;
}

function interpolatePrompt(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    return Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : match;
  });
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

function parseAbaoJsonResponse(rawText: string): { reply: string; traps_used: string[] } {
  const cleaned = stripCodeFences(rawText);
  try {
    const parsed = JSON.parse(cleaned) as { reply?: unknown; traps_used?: unknown };
    if (typeof parsed.reply === 'string' && parsed.reply.trim()) {
      const traps = Array.isArray(parsed.traps_used)
        ? parsed.traps_used.map((x) => String(x).trim()).filter(Boolean)
        : [];
      return { reply: parsed.reply.trim(), traps_used: traps };
    }
  } catch {
    // Fallback: extract "reply" if malformed JSON came back, never show raw JSON braces
    const replyMatch = cleaned.match(/"reply"\s*:\s*"([\s\S]*?)"\s*(?:,|})/);
    if (replyMatch?.[1]) {
      return {
        reply: replyMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').trim(),
        traps_used: [],
      };
    }
  }
  return {
    reply: cleaned.replace(/^\{[\s\S]*?"reply"\s*:\s*"?/, '').trim() || '（阿爆暫時沒有回應，請再試一次。）',
    traps_used: [],
  };
}

function loadHavrutaRooms(): Record<string, HavrutaRoom> {
  try {
    if (!fs.existsSync(HAVRUTA_FILE)) return {};
    return JSON.parse(fs.readFileSync(HAVRUTA_FILE, 'utf-8')) as Record<string, HavrutaRoom>;
  } catch {
    return {};
  }
}

function saveHavrutaRooms(rooms: Record<string, HavrutaRoom>): void {
  ensureDataDir();
  fs.writeFileSync(HAVRUTA_FILE, JSON.stringify(rooms, null, 2), 'utf-8');
}

const havrutaRooms: Record<string, HavrutaRoom> = loadHavrutaRooms();

const app = express();
app.use(express.json({ limit: '2mb' }));

// Health check (never returns any secrets)
app.get('/api/health', (_req: Request, res: Response) => {
  const key = process.env.GEMINI_API_KEY;
  const geminiConfigured = Boolean(key && key !== 'MY_GEMINI_API_KEY');
  res.json({ ok: true, geminiConfigured });
});

// Expose default evaluator prompts for Teacher Console Agent Center
app.get('/api/evaluators', requireTeacherAuth, (_req: Request, res: Response) => {
  res.json({ evaluators: DEFAULT_EVALUATORS });
});

// Direct Teacher Console Access (authentication disabled per user specification)
app.get('/api/teacher/status', (_req: Request, res: Response) => {
  res.json({ configured: true, mode: 'direct', authenticated: true });
});

// Multi-device Havruta Room Sync
app.get('/api/havruta/:roomCode', (req: Request, res: Response) => {
  const roomCode = String(req.params.roomCode || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 16);
  if (!roomCode) {
    res.status(400).json({ error: '無效的小組代碼。' });
    return;
  }
  const room = havrutaRooms[roomCode] || null;
  res.json({ room });
});

app.post('/api/havruta/:roomCode', (req: Request, res: Response) => {
  const roomCode = String(req.params.roomCode || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 16);
  if (!roomCode) {
    res.status(400).json({ error: '無效的小組代碼。' });
    return;
  }
  const { scenarioId, step, turn } = req.body as {
    scenarioId?: string;
    step?: 1 | 2 | 3 | 4;
    turn?: {
      id: string;
      step: 1 | 2 | 3 | 4;
      speaker: string;
      role: 'student' | 'ai';
      text: string;
      timestamp: number;
    };
  };
  const existing: HavrutaRoom = havrutaRooms[roomCode] || {
    roomCode,
    scenarioId: typeof scenarioId === 'string' ? scenarioId : '',
    step: 1,
    turns: [],
    updatedAt: Date.now(),
  };
  if (typeof scenarioId === 'string' && scenarioId) {
    existing.scenarioId = scenarioId;
  }
  if (step && [1, 2, 3, 4].includes(step)) {
    existing.step = step;
  }
  if (turn && typeof turn.text === 'string' && turn.text.trim()) {
    const alreadyExists = existing.turns.some((t) => t.id === turn.id);
    if (!alreadyExists) {
      existing.turns.push({
        id: String(turn.id || crypto.randomUUID()),
        step: turn.step || existing.step,
        speaker: String(turn.speaker || '組員').slice(0, 24),
        role: turn.role === 'ai' ? 'ai' : 'student',
        text: turn.text.slice(0, 2000),
        timestamp: Number(turn.timestamp || Date.now()),
      });
    }
  }
  existing.updatedAt = Date.now();
  havrutaRooms[roomCode] = existing;
  saveHavrutaRooms(havrutaRooms);
  res.json({ room: existing });
});

// 1. Agent Chat Endpoint (小數, 石博士, 阿爆 with {{variable}} interpolation & 阿爆 JSON parsing)
app.post('/api/gemini/chat', async (req: Request, res: Response) => {
  try {
    const {
      agentId,
      scenarioId,
      messages,
      scenarioBriefing,
      referenceData,
      knowledgeCards,
      dataTables,
      mode,
      hcFocus,
      havrutaStep,
      errorDifficulty,
      usedTrapIds,
      caughtIds,
      traps,
      trapSets,
      embeddedErrors,
      confirmationUnlocked,
      systemInstructionOverride,
      extraContext,
    } = req.body as {
      agentId: string;
      scenarioId?: string;
      messages: Array<{ role: 'student' | 'agent'; text: string }>;
      scenarioBriefing?: string;
      referenceData?: string;
      knowledgeCards?: KnowledgeCardRaw[];
      dataTables?: DataTableRaw[];
      mode?: string;
      hcFocus?: string[];
      havrutaStep?: number | string;
      errorDifficulty?: string;
      usedTrapIds?: string[];
      caughtIds?: string[];
      traps?: ScenarioTrapRaw[];
      trapSets?: Record<string, string[]>;
      embeddedErrors?: EmbeddedErrorRaw[];
      confirmationUnlocked?: boolean;
      systemInstructionOverride?: string;
      extraContext?: string;
    };

    if (!agentId || !Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: '缺少必要對話參數。' });
      return;
    }

    const baseAgent = DEFAULT_AGENTS.find((a) => a.id === agentId);
    if (!baseAgent) {
      res.status(400).json({ error: '找不到指定的 AI 夥伴。' });
      return;
    }

    let rawSystemInstruction = baseAgent.systemInstruction;
    if (typeof systemInstructionOverride === 'string' && systemInstructionOverride.trim()) {
      rawSystemInstruction = systemInstructionOverride.trim();
    }

    const modeLabel = toModeLabel(mode);
    if (modeLabel === '獨立') {
      const independentReplies: Record<string, string> = {
        xiaoshu: '目前是獨立模式，AI 功能已關閉。',
        dr_shi: '目前是獨立模式，老夫把地質錘收進背包囉，先靠你自己的眼睛和資料想想看！',
        abao: '目前是獨立模式，阿爆記者暫時休假中！',
      };
      res.json({
        reply: independentReplies[agentId] || '目前是獨立模式，AI 功能已關閉。',
        traps_used: [],
      });
      return;
    }

    const diffLabel = toDifficultyLabel(errorDifficulty);
    const roundCount = messages.filter((m) => m.role === 'student').length;
    const unlocked = computeConfirmationUnlocked(messages, confirmationUnlocked);
    const knowledgeCardsText = formatKnowledgeCards(scenarioId, knowledgeCards, referenceData);
    const dataTablesText = formatDataTables(scenarioId, dataTables, referenceData);
    const activeTraps = resolveActiveTraps(scenarioId, diffLabel, traps, trapSets, embeddedErrors);
    const activeTrapsText = formatActiveTrapsText(activeTraps);

    const interpolatedInstruction = interpolatePrompt(rawSystemInstruction, {
      knowledge_cards: knowledgeCardsText,
      data_tables: dataTablesText,
      mode: modeLabel,
      hc_focus: hcFocus && hcFocus.length > 0 ? hcFocus.join('、') : '綜合思考習慣',
      round_count: String(roundCount),
      confirmation_unlocked: unlocked ? 'true' : 'false',
      havruta_step: havrutaStep ? String(havrutaStep) : '',
      difficulty: diffLabel,
      active_traps: activeTrapsText,
      used_trap_ids: usedTrapIds && usedTrapIds.length > 0 ? usedTrapIds.join(', ') : '無',
      caught_ids: caughtIds && caughtIds.length > 0 ? caughtIds.join(', ') : '無',
    });

    const contextAppendix = [
      interpolatedInstruction,
      scenarioBriefing ? `\n【案件簡報背景】\n${scenarioBriefing}` : '',
      extraContext ? `\n【任務情境補充】\n${extraContext}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const normalizedMessages = messages
      .map((m) => ({
        role: m.role === 'student' ? 'user' : 'model',
        text: typeof m.text === 'string' ? m.text.trim() : '',
      }))
      .filter((m) => m.text.length > 0);

    if (normalizedMessages.length === 0) {
      res.status(400).json({ error: '對話訊息內容不可為空。' });
      return;
    }

    const lastStudentText = normalizedMessages[normalizedMessages.length - 1]?.text || '';
    const isSpecialPlainAbao =
      agentId === 'abao' &&
      (lastStudentText.includes('[[REVEAL]]') ||
        lastStudentText.includes('[[COUNTER]]') ||
        String(havrutaStep) === '3');

    const ai = getGeminiClient();
    const contents = normalizedMessages.map((m) => ({
      role: m.role,
      parts: [{ text: m.text }],
    }));

    if (agentId === 'abao' && !isSpecialPlainAbao) {
      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction: contextAppendix,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: { type: Type.STRING },
                traps_used: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['reply', 'traps_used'],
            },
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );
      const parsed = parseAbaoJsonResponse(response.text ?? '');
      res.json({ reply: parsed.reply, traps_used: parsed.traps_used });
      return;
    }

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction: contextAppendix,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      })
    );

    res.json({
      reply: extractResponseText(response) || '（AI 夥伴暫時沒有回應，請再試一次。）',
      traps_used: [],
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 2. Task Card Review / AI Mode Solution / Havruta Step Partner / Oral Defense / Transfer / Catch Challenge
app.post('/api/gemini/assist', async (req: Request, res: Response) => {
  try {
    const { action, payload } = req.body as { action: string; payload: Record<string, unknown> };
    if (!action) {
      res.status(400).json({ error: '缺少 action 參數。' });
      return;
    }

    const ai = getGeminiClient();

    if (action === 'review_task_card') {
      const {
        scenarioId,
        hcName,
        hcDefinition,
        fieldAnswers,
        scenarioBriefing,
        referenceData,
        knowledgeCards,
        dataTables,
      } = payload as {
        scenarioId?: string;
        hcName: string;
        hcDefinition: string;
        fieldAnswers: Record<string, string>;
        scenarioBriefing: string;
        referenceData: string;
        knowledgeCards?: KnowledgeCardRaw[];
        dataTables?: DataTableRaw[];
      };
      const cardsText = formatKnowledgeCards(scenarioId, knowledgeCards, referenceData);
      const tablesText = formatDataTables(scenarioId, dataTables, referenceData);
      const prompt = `你是高一密涅瓦思考導師。學生剛填寫完「${hcName}」（定義：${hcDefinition}）任務卡。
案件簡報：${scenarioBriefing}
知識卡：
${cardsText}
資料表：
${tablesText}
學生填寫內容：${JSON.stringify(fieldAnswers, null, 2)}

請給出溫暖、具體、鼓勵性且不直接洩漏標準答案的檢視建議（150 字內，繁體中文臺灣用語）：
1. 肯定學生做得好的具體思考點（引用學生寫的關鍵字）。
2. 指出一個還可以再深化或對照資料編號（如 [K2]、[D03]）檢驗的盲點。
3. 給一個具體的下一步思考提示。`;

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
        })
      );
      res.json({ feedback: extractResponseText(response) });
      return;
    }

    if (action === 'generate_ai_mode_solution') {
      const {
        scenarioId,
        subtaskTitle,
        subtaskDescription,
        hcs,
        scenarioBriefing,
        referenceData,
        knowledgeCards,
        dataTables,
      } = payload as {
        scenarioId?: string;
        subtaskTitle: string;
        subtaskDescription: string;
        hcs: string[];
        scenarioBriefing: string;
        referenceData: string;
        knowledgeCards?: KnowledgeCardRaw[];
        dataTables?: DataTableRaw[];
      };
      const cardsText = formatKnowledgeCards(scenarioId, knowledgeCards, referenceData);
      const tablesText = formatDataTables(scenarioId, dataTables, referenceData);
      const prompt = `請針對以下高一任務產生一份「AI 完整示範解答」，讓學生在「AI 模式」中閱讀並進行批判性檢核（判斷自己是否同意以及為什麼）。
任務標題：${subtaskTitle}
任務說明：${subtaskDescription}
對應思考習慣：${hcs.join(', ')}
案件簡報：${scenarioBriefing}
知識卡：
${cardsText}
資料表：
${tablesText}

請用繁體中文條列寫出 250–350 字的完整分析（可引用編號），並刻意保留一個值得高一學生進一步質疑的假設空間或尚未盤點的限制／資料缺口，讓學生練習寫出同意或不同意的理由。`;

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
        })
      );
      res.json({ aiSolution: extractResponseText(response) });
      return;
    }

    if (action === 'havruta_feedback') {
      const {
        scenarioId,
        step,
        turns,
        scenarioBriefing,
        referenceData,
        knowledgeCards,
        dataTables,
      } = payload as {
        scenarioId?: string;
        step: 1 | 2 | 3 | 4;
        turns: Array<{ speaker: string; role: string; text: string }>;
        scenarioBriefing: string;
        referenceData: string;
        knowledgeCards?: KnowledgeCardRaw[];
        dataTables?: DataTableRaw[];
      };

      const cardsText = formatKnowledgeCards(scenarioId, knowledgeCards, referenceData);
      const tablesText = formatDataTables(scenarioId, dataTables, referenceData);
      const safeTurns = Array.isArray(turns) ? turns : [];
      const transcriptText =
        safeTurns.length > 0
          ? safeTurns.map((t) => `${t.speaker} (${t.role}): ${t.text}`).join('\n')
          : '（小組剛開始此步驟，尚未留下文字紀錄）';

      if (step === 2) {
        const drShi = DEFAULT_AGENTS.find((a) => a.id === 'dr_shi')!;
        const sys = interpolatePrompt(drShi.systemInstruction, {
          knowledge_cards: cardsText,
          data_tables: tablesText,
          mode: '人機協作',
          hc_focus: '邏輯追問與證據檢驗',
          round_count: String(safeTurns.length),
          confirmation_unlocked: 'false',
          havruta_step: '2',
        });
        const replyText = await withGeminiRetry(async () => {
          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `【哈柏露塔步驟 2：追問句型指導】
案件簡報：${scenarioBriefing || '（請依知識卡與資料表作答）'}
小組目前對話紀錄：
${transcriptText}

請嚴格依哈柏露塔步驟 2 規則回應：
1. 若小組已有對話紀錄，先用老地質學家石博士的口吻簡評目前的推理或追問深度（40 字內）；若小組尚未輸入發言，先給一句溫暖鼓勵（25 字內）。
2. 務必接著提供 2 個結合本案資料編號（例如 [K1]、[D01]、[N1]、[E01] 等）的具體「追問句型」給同學選用，讓同學 B 可以直接拿來追問同學 A。
總字數 150 字內，繁體中文（臺灣用語），純文字輸出。`,
            config: {
              systemInstruction: sys,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });
          const text = extractResponseText(response);
          if (!text) throw new Error('EMPTY_RESPONSE');
          return text;
        });
        res.json({ reply: replyText });
        return;
      }

      if (step === 3) {
        const abao = DEFAULT_AGENTS.find((a) => a.id === 'abao')!;
        const sys = interpolatePrompt(abao.systemInstruction, {
          knowledge_cards: cardsText,
          data_tables: tablesText,
          mode: '人機協作',
          difficulty: '中等',
          active_traps: '（哈柏露塔步驟 3 不埋錯）',
          used_trap_ids: '無',
          caught_ids: '無',
          havruta_step: '3',
        });
        const replyText = await withGeminiRetry(async () => {
          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `[[COUNTER]]\n案件簡報：${scenarioBriefing}\n小組目前觀點與對話紀錄：\n${transcriptText}\n請提出一個邏輯成立但立場相反的反方視角（不超過 150 字，純文字）。`,
            config: {
              systemInstruction: sys,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });
          const text = extractResponseText(response);
          if (!text) throw new Error('EMPTY_RESPONSE');
          return text;
        });
        res.json({ reply: replyText });
        return;
      }

      const stepPrompt =
        step === 1
          ? '目前是哈柏露塔【步驟 1：陳述與重述】。請檢視組員的重述是否準確掌握了第一位同學的核心觀點，有沒有曲解或遺漏關鍵前提？用 120 字內具體回饋。'
          : '目前是哈柏露塔【步驟 4：總結與深化】。請檢視小組的共同結論，肯定他們的收斂成果，並指出 1–2 個「目前尚未被知識卡與資料表證據完全檢驗的假設」，提醒他們後續如何補齊（140 字內）。';

      const replyText = await withGeminiRetry(async () => {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `${stepPrompt}\n案件簡報：${scenarioBriefing}\n知識卡：\n${cardsText}\n資料表：\n${tablesText}\n小組目前對話紀錄：\n${transcriptText}`,
          config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
        });
        const text = extractResponseText(response);
        if (!text) throw new Error('EMPTY_RESPONSE');
        return text;
      });
      res.json({ reply: replyText });
      return;
    }

    if (action === 'catch_evaluate') {
      const {
        scenarioId,
        quotedSentence,
        whatIsWrong,
        evidence,
        correctStatement,
        difficulty,
        usedTrapIds,
        traps,
        trapSets,
        embeddedErrors,
        referenceData,
        knowledgeCards,
        dataTables,
        catchJudgeInstructionOverride,
      } = payload as {
        scenarioId?: string;
        quotedSentence: string;
        whatIsWrong: string;
        evidence: string;
        correctStatement: string;
        difficulty?: string;
        usedTrapIds?: string[];
        traps?: ScenarioTrapRaw[];
        trapSets?: Record<string, string[]>;
        embeddedErrors?: EmbeddedErrorRaw[];
        referenceData?: string;
        knowledgeCards?: KnowledgeCardRaw[];
        dataTables?: DataTableRaw[];
        catchJudgeInstructionOverride?: string;
      };

      let judgeInstruction = DEFAULT_EVALUATORS.catch_judge.systemInstruction;
      if (typeof catchJudgeInstructionOverride === 'string' && catchJudgeInstructionOverride.trim()) {
        judgeInstruction = catchJudgeInstructionOverride.trim();
      }

      const activeTraps = resolveActiveTraps(scenarioId, difficulty, traps, trapSets, embeddedErrors);
      const cardsText = formatKnowledgeCards(scenarioId, knowledgeCards, referenceData);
      const tablesText = formatDataTables(scenarioId, dataTables, referenceData);

      const sys = interpolatePrompt(judgeInstruction, {
        active_traps: formatActiveTrapsText(activeTraps),
        used_trap_ids: usedTrapIds && usedTrapIds.length > 0 ? usedTrapIds.join(', ') : '尚未標記',
        knowledge_cards: cardsText,
        data_tables: tablesText,
      });

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `請評定以下學生的抓包舉證：
- 選取的句子：「${quotedSentence}」
- 學生認為錯在哪：${whatIsWrong}
- 學生提出的證據：${evidence}
- 學生的正確說法：${correctStatement}`,
          config: {
            systemInstruction: sys,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                matched_trap_id: { type: Type.STRING, nullable: true },
                verdict: { type: Type.STRING },
                scores: {
                  type: Type.OBJECT,
                  properties: {
                    locate: { type: Type.INTEGER },
                    reason: { type: Type.INTEGER },
                    evidence: { type: Type.INTEGER },
                    correction: { type: Type.INTEGER },
                  },
                  required: ['locate', 'reason', 'evidence', 'correction'],
                },
                feedback: { type: Type.STRING },
              },
              required: ['matched_trap_id', 'verdict', 'scores', 'feedback'],
            },
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const parsed = JSON.parse(stripCodeFences(response.text ?? '{}')) as {
        matched_trap_id: string | null;
        verdict: string;
        scores: { locate: number; reason: number; evidence: number; correction: number };
        feedback: string;
      };

      const clamp2 = (v: unknown) => Math.min(2, Math.max(0, Math.round(Number(v) || 0)));
      const scores = {
        locate: clamp2(parsed.scores?.locate),
        reason: clamp2(parsed.scores?.reason),
        evidence: clamp2(parsed.scores?.evidence),
        correction: clamp2(parsed.scores?.correction),
      };
      const totalScore = scores.locate + scores.reason + scores.evidence + scores.correction;
      const validVerdict = ['full', 'partial', 'miss', 'false_alarm'].includes(parsed.verdict)
        ? parsed.verdict
        : totalScore >= 6
        ? 'full'
        : totalScore >= 3
        ? 'partial'
        : 'miss';

      const matchedId =
        parsed.matched_trap_id && parsed.matched_trap_id !== 'null' ? parsed.matched_trap_id : null;

      res.json({
        matched_trap_id: matchedId,
        verdict: validVerdict,
        scores,
        score: totalScore,
        isMatch: validVerdict === 'full' || validVerdict === 'partial',
        feedback: parsed.feedback || '',
      });
      return;
    }

    if (action === 'catch_reveal') {
      const {
        scenarioId,
        difficulty,
        usedTrapIds,
        caughtIds,
        traps,
        trapSets,
        embeddedErrors,
        referenceData,
        knowledgeCards,
        dataTables,
      } = payload as {
        scenarioId?: string;
        difficulty?: string;
        usedTrapIds?: string[];
        caughtIds?: string[];
        traps?: ScenarioTrapRaw[];
        trapSets?: Record<string, string[]>;
        embeddedErrors?: EmbeddedErrorRaw[];
        referenceData?: string;
        knowledgeCards?: KnowledgeCardRaw[];
        dataTables?: DataTableRaw[];
      };

      const abao = DEFAULT_AGENTS.find((a) => a.id === 'abao')!;
      const diffLabel = toDifficultyLabel(difficulty);
      const activeTraps = resolveActiveTraps(scenarioId, diffLabel, traps, trapSets, embeddedErrors);
      const sys = interpolatePrompt(abao.systemInstruction, {
        knowledge_cards: formatKnowledgeCards(scenarioId, knowledgeCards, referenceData),
        data_tables: formatDataTables(scenarioId, dataTables, referenceData),
        mode: '人機協作',
        difficulty: diffLabel,
        active_traps: formatActiveTrapsText(activeTraps),
        used_trap_ids: usedTrapIds && usedTrapIds.length > 0 ? usedTrapIds.join(', ') : activeTraps.map((t) => t.id).join(', '),
        caught_ids: caughtIds && caughtIds.length > 0 ? caughtIds.join(', ') : '無',
        havruta_step: '',
      });

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: '[[REVEAL]] 請卸下偽裝，揭曉本次埋下的陷阱、AI 容易犯這類錯的原因，並提出 2 個反思問題。',
          config: {
            systemInstruction: sys,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );
      res.json({ revealText: extractResponseText(response) });
      return;
    }

    if (action === 'oral_defense_turn') {
      const {
        scenarioId,
        transcript,
        dialogueTurns,
        scenarioBriefing,
        referenceData,
        knowledgeCards,
        dataTables,
      } = payload as {
        scenarioId?: string;
        transcript: string;
        dialogueTurns: Array<{ role: 'student' | 'agent'; text: string }>;
        scenarioBriefing: string;
        referenceData: string;
        knowledgeCards?: KnowledgeCardRaw[];
        dataTables?: DataTableRaw[];
      };

      const drShi = DEFAULT_AGENTS.find((a) => a.id === 'dr_shi')!;
      const sys = interpolatePrompt(drShi.systemInstruction, {
        knowledge_cards: formatKnowledgeCards(scenarioId, knowledgeCards, referenceData),
        data_tables: formatDataTables(scenarioId, dataTables, referenceData),
        mode: '人機協作',
        hc_focus: 'M3 口語答辯（合理性與證據溝通）',
        round_count: String(dialogueTurns.filter((t) => t.role === 'student').length + 1),
        confirmation_unlocked: 'false',
        havruta_step: '',
      });

      const contents = [
        {
          role: 'user',
          parts: [
            {
              text: `[[DEFENSE]]\n案件簡報：${scenarioBriefing}\n學生口頭答辯主陳述：「${transcript}」`,
            },
          ],
        },
        ...dialogueTurns.map((t) => ({
          role: t.role === 'student' ? 'user' : 'model',
          parts: [{ text: t.role === 'student' ? `[[DEFENSE]] 學生回答追問：${t.text}` : t.text }],
        })),
      ];

      const replyText = await withGeminiRetry(async () => {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction: sys,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        const text = extractResponseText(response);
        if (!text) throw new Error('EMPTY_RESPONSE');
        return text;
      });

      const isFinished = replyText.includes('答辯結束，謝謝你');
      res.json({ reply: replyText, isFinished });
      return;
    }

    if (action === 'oral_defense_followup') {
      const { transcript, scenarioBriefing, referenceData } = payload as {
        transcript: string;
        scenarioBriefing: string;
        referenceData: string;
      };
      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `你是風趣又犀利的老地質學家「石博士」，正在主持 M3 多元模式溝通「口語答辯」。
案件簡報：${scenarioBriefing}
參考資料：${referenceData}
學生口頭陳述文字稿：「${transcript}」

請以石博士的語氣給一句溫暖簡短的開場肯定（30 字內），並針對學生陳述中的邏輯或證據缺口，提出剛好 2 個精準的口試追問。`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                openingComment: { type: Type.STRING },
                questions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['openingComment', 'questions'],
            },
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );
      res.json(JSON.parse(stripCodeFences(response.text ?? '{}')));
      return;
    }

    if (action === 'transfer_evaluate') {
      const { promptText, chosenHCs, studentResponse } = payload as {
        promptText: string;
        chosenHCs: string[];
        studentResponse: string;
      };
      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `學生正在進行大題目遷移挑戰：
題目：${promptText}
學生自選的 2 個思考習慣（HCs）：${chosenHCs.join(', ')}
學生作答內容：${studentResponse}

請用繁體中文（180 字內）具體肯定學生成功把舊經驗遷移到新情境的地方，並指出 1 個如果能再補充會更嚴謹的角度。`,
          config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
        })
      );
      res.json({ feedback: extractResponseText(response) });
      return;
    }

    res.status(400).json({ error: `未知的 action：${action}` });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 3. Rubric 5-Point Evaluation Endpoint -> Strict JSON { hc, score (1..5 | null), evidence, feedback, nextStep }
app.post('/api/gemini/evaluate', async (req: Request, res: Response) => {
  try {
    const { hcId, studentArtifacts, scenarioTitle, hcGraderInstructionOverride } = req.body as {
      hcId: string;
      scenarioTitle?: string;
      studentArtifacts: {
        taskCardAnswers?: Record<string, string>;
        agentDialogue?: string[];
        havrutaExcerpt?: string[];
        catchExcerpt?: string[];
        oralDefenseTranscript?: string;
      };
      hcGraderInstructionOverride?: string;
    };

    const hcDef = DEFAULT_HCS.find((h) => h.id === hcId);
    if (!hcDef) {
      res.status(400).json({ error: '找不到指定的思考習慣（HC）。' });
      return;
    }

    let graderInstruction = DEFAULT_EVALUATORS.hc_grader.systemInstruction;
    if (typeof hcGraderInstructionOverride === 'string' && hcGraderInstructionOverride.trim()) {
      graderInstruction = hcGraderInstructionOverride.trim();
    }

    const hcContext = `${hcDef.tag} ${hcDef.name}
定義：${hcDef.definition}
細部指標：
1 分：${hcDef.rubric['1']}
2 分：${hcDef.rubric['2']}
3 分：${hcDef.rubric['3']}
4 分：${hcDef.rubric['4']}
5 分：${hcDef.rubric['5']}`;

    const sys = interpolatePrompt(graderInstruction, {
      hc: hcContext,
    });

    const ai = getGeminiClient();
    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `情境：${scenarioTitle || '課堂思考任務'}
目標標籤：${hcDef.tag}
學生學習紀錄證據：
${JSON.stringify(studentArtifacts, null, 2)}

請依據系統指令與 5 分制 Rubric 嚴格評量（若紀錄空白或無實質內容，score 必須為 null）。`,
        config: {
          systemInstruction: sys,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              hc: { type: Type.STRING },
              score: { type: Type.INTEGER, nullable: true },
              evidence: { type: Type.STRING },
              feedback: { type: Type.STRING },
              nextStep: { type: Type.STRING },
            },
            required: ['hc', 'score', 'evidence', 'feedback', 'nextStep'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        },
      })
    );

    const parsed = JSON.parse(stripCodeFences(response.text ?? '{}')) as {
      hc: string;
      score: number | null;
      evidence: string;
      feedback: string;
      nextStep: string;
    };

    const normalizedScore =
      parsed.score === null || parsed.score === undefined
        ? null
        : Math.min(5, Math.max(1, Math.round(Number(parsed.score) || 1)));

    res.json({
      hc: hcDef.id,
      score: normalizedScore,
      evidence: parsed.evidence || '尚無足夠學生作答紀錄',
      feedback: parsed.feedback || '',
      nextStep: parsed.nextStep || '',
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 4. Teacher: Analyze Student Dialogue (Bloom's Level, Direct Answer Requests, Evidence Citations)
app.post('/api/gemini/analyze-dialogue', requireTeacherAuth, async (req: Request, res: Response) => {
  try {
    const { messages } = req.body as {
      messages: Array<{ id: string; role: string; text: string }>;
    };
    const studentMsgs = (messages || []).filter((m) => m.role === 'student');
    if (studentMsgs.length === 0) {
      res.json({ annotations: [] });
      return;
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `請分析以下高一學生與 AI 夥伴的對話中，每一則「學生發言」的思考層次。
學生發言列表：
${studentMsgs.map((m) => `[ID: ${m.id}] ${m.text}`).join('\n')}

請對每則學生發言標註：
- messageId: 對應的 ID
- bloomLevel: 只能是 "記憶" | "理解" | "應用" | "分析" | "評鑑" 之一
- askedForDirectAnswer: 學生是否直接向 AI 討答案（布林值）
- evidenceCitationCount: 學生在這句話裡引用資料、數字或具體證據的次數（整數）`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              messageId: { type: Type.STRING },
              bloomLevel: { type: Type.STRING },
              askedForDirectAnswer: { type: Type.BOOLEAN },
              evidenceCitationCount: { type: Type.INTEGER },
            },
            required: ['messageId', 'bloomLevel', 'askedForDirectAnswer', 'evidenceCitationCount'],
          },
        },
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const annotations = JSON.parse(stripCodeFences(response.text ?? '[]'));
    res.json({ annotations });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 5. Teacher: One-Click AI Scenario Generator (Creates full structured draft for teacher review before publishing)
app.post('/api/gemini/generate-scenario', requireTeacherAuth, async (req: Request, res: Response) => {
  try {
    const { topic, category, selectedHCs, extendedTags, difficulty } = req.body as {
      topic: string;
      category?: string;
      selectedHCs: string[];
      extendedTags?: string[];
      difficulty?: string;
    };

    if (!topic || !topic.trim()) {
      res.status(400).json({ error: '請輸入情境主題。' });
      return;
    }

    const hcList = (selectedHCs && selectedHCs.length > 0 ? selectedHCs : ['rightproblem', 'plausibility', 'breakitdown', 'gapanalysis'])
      .map((id) => DEFAULT_HCS.find((h) => h.id === id))
      .filter(Boolean);

    const extendedNote =
      Array.isArray(extendedTags) && extendedTags.length > 0
        ? `\n延伸融入密涅瓦 115 HCs 標籤：${extendedTags.join('、')}`
        : '';

    const ai = getGeminiClient();
    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `你是一位專精高中地球科學與密涅瓦思考法的教案設計師，請為臺灣高一學生設計一個完整且真實感強的任務情境草稿，交由教師審核後才會發布。
主題：${topic.trim()}
領域分類：${category || '地球科學'}
目標思考習慣（HCs）：${hcList.map((h) => `${h!.tag} ${h!.name}`).join('、')}${extendedNote}
臥底錯誤預設難度：${toDifficultyLabel(difficulty)}
（若主題涉及公共政策或社會爭議，請務必維持中立、平衡呈現多方論據與限制，並在 traps 中針對不同立場常見的過度簡化迷思設計埋錯，不預設立場答案。）

請嚴格輸出結構化 JSON：
1. title: 吸引人且清楚的任務標題
2. bigQuestion: 一句話核心大哉問
3. briefing: 200–300 字的「案件簡報」，必須包含一個看似合理但值得檢驗的提案或爭議決策
4. knowledgeCards: 4 張科學與脈絡知識卡（id: "K1".."K4", title, content）
5. dataTables: 2 張資料表（表 D 與表 H，各含 id, title, headers, rows；每列第一欄為編號如 "D01", "D02", "H1", "H2"），需含具體數據、預算／物理限制與一項明確的資料缺口
6. traps: 3 個供臥底記者阿爆使用的陷阱清單（id: "E1".."E3", errorType, difficulty: "簡單"|"中等"|"困難", claim, truth, evidenceRef）
7. teacherNotes: { teachingGoal, commonMisconceptions: string[], facilitationTips }
8. transferChallengePrompt: 1 題跨情境的「大題目遷移挑戰」
9. quizQuestions: 2 題前後測單選題（1 題 hc_scenario + 1 題 misconception，options 4 個、correctIndex 0-3、explanation、relatedHC）`,
        config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            bigQuestion: { type: Type.STRING },
            briefing: { type: Type.STRING },
            knowledgeCards: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                  content: { type: Type.STRING },
                },
                required: ['id', 'title', 'content'],
              },
            },
            dataTables: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                  headers: { type: Type.ARRAY, items: { type: Type.STRING } },
                  rows: { type: Type.ARRAY, items: { type: Type.ARRAY, items: { type: Type.STRING } } },
                },
                required: ['id', 'title', 'headers', 'rows'],
              },
            },
            traps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  errorType: { type: Type.STRING },
                  difficulty: { type: Type.STRING },
                  claim: { type: Type.STRING },
                  truth: { type: Type.STRING },
                  evidenceRef: { type: Type.STRING },
                },
                required: ['id', 'errorType', 'difficulty', 'claim', 'truth', 'evidenceRef'],
              },
            },
            teacherNotes: {
              type: Type.OBJECT,
              properties: {
                teachingGoal: { type: Type.STRING },
                commonMisconceptions: { type: Type.ARRAY, items: { type: Type.STRING } },
                facilitationTips: { type: Type.STRING },
              },
              required: ['teachingGoal', 'commonMisconceptions', 'facilitationTips'],
            },
            transferChallengePrompt: { type: Type.STRING },
            quizQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING },
                  question: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  correctIndex: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                  relatedHC: { type: Type.STRING },
                },
                required: ['type', 'question', 'options', 'correctIndex', 'explanation', 'relatedHC'],
              },
            },
          },
          required: [
            'title',
            'bigQuestion',
            'briefing',
            'knowledgeCards',
            'dataTables',
            'traps',
            'teacherNotes',
            'transferChallengePrompt',
            'quizQuestions',
          ],
        },
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    }));

    const draft = JSON.parse(stripCodeFences(response.text ?? '{}')) as {
      title: string;
      bigQuestion: string;
      briefing: string;
      knowledgeCards: KnowledgeCardRaw[];
      dataTables: DataTableRaw[];
      traps: ScenarioTrapRaw[];
      teacherNotes: { teachingGoal: string; commonMisconceptions: string[]; facilitationTips: string };
      transferChallengePrompt: string;
      quizQuestions: Array<{
        type: string;
        question: string;
        options: string[];
        correctIndex: number;
        explanation: string;
        relatedHC: string;
      }>;
    };

    const referenceData = [
      ...draft.knowledgeCards.map((c) => `[${c.id}] ${c.title}：${c.content}`),
      ...draft.dataTables.flatMap((t) => t.rows.map((r) => `[${r[0]}] ${r.slice(1).join(' | ')}`)),
    ].join('\n');

    res.json({
      draft: {
        ...draft,
        referenceData,
      },
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer(): Promise<void> {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Minerva Thinking Engine running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
