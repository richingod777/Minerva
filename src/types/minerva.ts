export type HCId =
  | 'rightproblem'
  | 'breakitdown'
  | 'gapanalysis'
  | 'constraints'
  | 'plausibility'
  | 'powerdynamics'
  | 'selflearning';

export type ModuleId = 'M1' | 'M2' | 'M3' | 'M4';

export type TaskMode = 'independent' | 'ai_only' | 'human_ai';

export type AgentId = 'xiaoshu' | 'dr_shi' | 'abao';

export type ErrorDifficulty = 'easy' | 'medium' | 'hard';
export type DifficultyLabel = '簡單' | '中等' | '困難';

export type CatchVerdict = 'full' | 'partial' | 'miss' | 'false_alarm';

export interface WizardField {
  key: string;
  label: string;
  placeholder: string;
  helperText: string;
  required: boolean;
  inputType: 'textarea' | 'text';
}

export interface HCConfig {
  id: HCId;
  tag: string;
  name: string;
  definition: string;
  coreQuestions: string[];
  rubric: Record<'1' | '2' | '3' | '4' | '5', string>;
  wizardFields: WizardField[];
}

export interface AgentConfig {
  id: AgentId;
  name: string;
  title: string;
  avatar: string;
  roleSummary: string;
  systemInstruction: string;
  errorDifficultyPrompts?: Record<ErrorDifficulty, string>;
}

export interface EvaluatorConfig {
  id: 'catch_judge' | 'hc_grader';
  name: string;
  description: string;
  systemInstruction: string;
}

export interface KnowledgeCard {
  id: string;
  title: string;
  content: string;
}

export interface DataTable {
  id: string;
  title: string;
  headers: string[];
  rows: string[][];
}

export interface TaskCardConfig {
  hc: string;
  prompt: string;
  fields: WizardField[];
}

export interface ScenarioTrap {
  id: string;
  errorType: string;
  difficulty: DifficultyLabel;
  claim: string;
  truth: string;
  evidenceRef: string;
}

export interface TeacherNotes {
  teachingGoal: string;
  commonMisconceptions: string[];
  facilitationTips: string;
}

export interface EmbeddedError {
  id: string;
  errorType: string;
  difficulty: ErrorDifficulty;
  plantedClaim: string;
  truthExplanation: string;
  evidenceRef: string;
}

export interface SubtaskConfig {
  id: string;
  moduleId: ModuleId;
  title: string;
  description: string;
  mode: TaskMode;
  hcs: HCId[];
  isOralDefense?: boolean;
}

export interface QuizQuestion {
  id: string;
  type: 'hc_scenario' | 'misconception';
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  relatedHC: HCId;
}

export type MinervaHCCompetency =
  | '思辨力 Thinking Critically'
  | '創造力 Thinking Creatively'
  | '溝通力 Communicating Effectively'
  | '協作力 Interacting Effectively';

export type MinervaCornerstone =
  | 'M1 實證分析'
  | 'M2 複雜系統'
  | 'M3 多元模式溝通'
  | 'M4 形式與問題解決';

export interface MinervaHCEntry {
  index: number;
  tag: string;
  kind: 'H' | 'C';
  competency: MinervaHCCompetency;
  subCompetency: string;
  cornerstone: MinervaCornerstone;
  englishTitle: string;
  name: string;
  definition: string;
  earthScienceExample: string;
  coreEngineId?: HCId;
}

export interface ScenarioConfig {
  id: string;
  title: string;
  category: '地球科學' | '跨域整合';
  module?: string;
  isDemo?: boolean;
  status?: 'published' | 'draft';
  demoNotice?: string;
  heroImage?: string;
  bigQuestion?: string;
  brief?: string;
  briefing: string;
  referenceData: string;
  knowledgeCards?: KnowledgeCard[];
  dataTables?: DataTable[];
  taskCards?: Partial<Record<HCId, TaskCardConfig>>;
  hcs: HCId[];
  extendedTags?: string[];
  subtasks: SubtaskConfig[];
  traps?: ScenarioTrap[];
  trapSets?: Partial<Record<DifficultyLabel, string[]>>;
  embeddedErrors: EmbeddedError[];
  defaultErrorDifficulty: ErrorDifficulty;
  teacherNotes?: TeacherNotes;
  transferChallengePrompt: string;
  quizQuestions: QuizQuestion[];
}

export interface ChatMessage {
  id: string;
  role: 'student' | 'agent';
  agentId?: AgentId;
  text: string;
  timestamp: number;
  preliminaryThought?: string;
  mode?: TaskMode;
  trapsUsed?: string[];
  bloomLevel?: '記憶' | '理解' | '應用' | '分析' | '評鑑';
  askedForDirectAnswer?: boolean;
  evidenceCitationCount?: number;
}

export interface RubricEvaluation {
  hc: HCId;
  score: number | null;
  evidence: string;
  feedback: string;
  nextStep: string;
  teacherScore?: number;
  teacherNote?: string;
  evaluatedAt: number;
}

export interface CatchScores {
  locate: number;
  reason: number;
  evidence: number;
  correction: number;
}

export interface CatchAttempt {
  id: string;
  scenarioId: string;
  agentMessageId: string;
  quotedSentence: string;
  whatIsWrong: string;
  evidence: string;
  correctStatement: string;
  matchedTrapId: string | null;
  verdict: CatchVerdict;
  scores: CatchScores;
  score: number;
  isMatch: boolean;
  feedback: string;
  revealedText?: string;
  reflectionWhyAiErred?: string;
  timestamp: number;
}

export interface HavrutaTurn {
  id: string;
  step: 1 | 2 | 3 | 4;
  speaker: string;
  role: 'student' | 'ai';
  text: string;
  timestamp: number;
}

export interface OralDefenseRecord {
  id: string;
  scenarioId: string;
  transcript: string;
  followUpQuestions: string[];
  followUpAnswers: string[];
  closingSummary?: string;
  evaluation?: RubricEvaluation;
  timestamp: number;
}

export interface TaskReflection {
  id: string;
  scenarioId: string;
  subtaskId: string;
  reliedOnSelf: string;
  reliedOnAI: string;
  disagreedWithAI: string;
  selfRatings: Partial<Record<HCId, number>>;
  timestamp: number;
}

export interface ModeTimeLog {
  independent: number;
  ai_only: number;
  human_ai: number;
}

export interface QuizSubmission {
  phase: 'pre' | 'post';
  scenarioId: string;
  answers: Record<string, number>;
  hcScores: Partial<Record<HCId, number>>;
  correctCount: number;
  totalCount: number;
  timestamp: number;
}

export interface StudentRecord {
  classCode: string;
  codename: string;
  createdAt: number;
  preTestScores: Record<HCId, number>;
  currentScores: Record<HCId, number>;
  badges: string[];
  completedModules: ModuleId[];
  taskCardAnswers: Record<string, Record<string, string>>;
  taskCardReviews: Record<string, string>;
  aiModeResponses: Record<string, { aiSolution: string; agree: 'agree' | 'partial' | 'disagree' | ''; reason: string }>;
  conversations: Record<string, ChatMessage[]>;
  evaluations: Record<string, RubricEvaluation>;
  catchAttempts: CatchAttempt[];
  havrutaTurns: Record<string, HavrutaTurn[]>;
  oralDefenses: OralDefenseRecord[];
  transferResponses: Record<string, { chosenHCs: HCId[]; response: string; feedback?: string }>;
  reflections: TaskReflection[];
  quizSubmissions: QuizSubmission[];
  modeTimeSeconds: ModeTimeLog;
}

export type FontScale = 'standard' | 'large' | 'xlarge';
