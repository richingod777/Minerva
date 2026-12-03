import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  GraduationCap,
  HelpCircle,
  Mic,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { detectPotentialPII } from '../utils/privacy';

export type StudentTabTarget =
  | 'passport'
  | 'mission'
  | 'havruta'
  | 'catch'
  | 'oral'
  | 'transfer'
  | 'report';

export type TeacherTabTarget =
  | 'overview'
  | 'dialogues'
  | 'modes'
  | 'quizzes'
  | 'scenarios'
  | 'agents'
  | 'grading'
  | 'export'
  | 'catalog115';

interface InteractiveTutorialProps {
  defaultTrack?: 'student' | 'teacher';
  onJumpStudentTab?: (tab: StudentTabTarget) => void;
  onJumpTeacherTab?: (tab: TeacherTabTarget) => void;
}

type TutorialStepId =
  | 's1'
  | 's2'
  | 's3'
  | 's4'
  | 's5'
  | 's6'
  | 's7'
  | 't1'
  | 't2'
  | 't3'
  | 't4'
  | 't5';

interface TutorialStepMeta {
  id: TutorialStepId;
  number: string;
  title: string;
  duration: string;
  featureArea: string;
  summary: string;
  howToSteps: string[];
  proTip: string;
  studentTabTarget?: StudentTabTarget;
  studentTabLabel?: string;
  teacherTabTarget?: TeacherTabTarget;
  teacherTabLabel?: string;
}

const STUDENT_STEPS: TutorialStepMeta[] = [
  {
    id: 's1',
    number: '01',
    title: '匿名登入護照與選擇任務情境',
    duration: '約 1 分鐘',
    featureArea: '登入頁 · 思考護照 · 情境切換器',
    summary: '使用「班級代碼＋課堂代號」匿名進入思考室，保護隱私並切換 S1／S2／S3 示範情境。',
    howToSteps: [
      '點選右上角或首頁「進入學習室 / 我是學生」，輸入班級代碼（如 101）與匿名代號（如 玄武岩07）。',
      '系統會自動阻擋電話號碼或 Email 等個資，請勿填寫真實姓名。',
      '進入後於上方工具列「目前情境」下拉選單切換想要演練的案件（地震預測、雲澗鎮撤離或臺灣非核與電網抉擇）。',
    ],
    proTip: '護照頁面會顯示前測與後測對比雷達圖，以及 M1–M4 模組進度軌跡圖，方便隨時追蹤個人思考力成長。',
    studentTabTarget: 'passport',
    studentTabLabel: '前往「思考護照」查看進度',
  },
  {
    id: 's2',
    number: '02',
    title: '閱讀案件簡報與切換三種 AI 模式',
    duration: '約 2 分鐘',
    featureArea: '任務實作 · 知識卡與資料表 · 模式規範',
    summary: '先讀懂案件背景與編號資料（[K1]、[D02]、[N1]），並認識「獨立／人機協作／AI」三種學習規則。',
    howToSteps: [
      '在「任務實作」頂端閱讀案件簡報與核心大哉問，點選「展開知識卡與資料表」查閱原始數據。',
      '依老師指派點選子任務（M1–M4），注意每個子任務右側標示的執行模式。',
      '「獨立模式」會鎖住 AI 夥伴鍛鍊自力思考；「人機協作」須先填寫自己的草稿才能解鎖 AI；「AI 模式」則先讀 AI 解答再做批判檢驗。',
    ],
    proTip: '回答任何推論時養成習慣記下資料編號（例如 [D02] 或 [N4]），後續向小數或石博士對話時會更有利！',
    studentTabTarget: 'mission',
    studentTabLabel: '前往「任務實作」閱讀簡報',
  },
  {
    id: 's3',
    number: '03',
    title: '逐步填寫「精靈式思考任務卡」',
    duration: '約 3 分鐘',
    featureArea: '任務實作 · WizardTaskCard 導引',
    summary: '採用逐步引導（上一步／下一步）填寫 HCs 思考欄位，降低長表單壓力並取得 AI 檢視回饋。',
    howToSteps: [
      '點選上方要練習的思考習慣分頁（如 #rightproblem、#plausibility、#constraints）。',
      '一次專注填寫一個欄位，利用下方的「上一步 / 下一步」或進度圓點在步驟間切換。',
      '全部填寫完成後按下「完成並儲存思考卡」；若為人機協作模式，還可按下「請 AI 檢視這張思考卡」獲得即時建議與 5 分制 Rubric 評量。',
    ],
    proTip: '系統會自動保留你已輸入的草稿文字，切換步驟或重新整理都不會遺失內容。',
    studentTabTarget: 'mission',
    studentTabLabel: '前往「任務實作」填寫任務卡',
  },
  {
    id: 's4',
    number: '04',
    title: '與「小數」查資料、向「石博士」練推理',
    duration: '約 3 分鐘',
    featureArea: '雙 AI 夥伴對話室',
    summary: '向資料助理「小數」查核數據編號，再接受老地質學家「石博士」蘇格拉底式提問，絕不直接討答案。',
    howToSteps: [
      '人機協作模式下，必須先寫好上方思考卡的第一個欄位，下方的 AI 夥伴對話框才會解鎖。',
      '想核對數字或找依據時切換「小數」，她只會回答本案知識卡與資料表有的內容，並附上 [編號]。',
      '想測試論點嚴謹度時切換「石博士」；連續 3 輪提出「帶有具體證據編號的推論」後，才會解鎖結論確認！',
    ],
    proTip: '若直接問「答案是什麼？」，兩位 AI 都不會代答，會引導你先說出自己的推論。',
    studentTabTarget: 'mission',
    studentTabLabel: '前往「任務實作」啟動雙 AI 夥伴',
  },
  {
    id: 's5',
    number: '05',
    title: '哈柏露塔四人思辨室與語音輸入',
    duration: '約 4 分鐘',
    featureArea: '哈柏露塔對話室 · 語音輸入助手',
    summary: '2–3 位同學搭配 AI 進行四步驟深度辯證，支援同裝置輪流或跨裝置輸入小組代碼同步，亦可語音轉文字。',
    howToSteps: [
      '選擇「同裝置輪流發言」（切換 A／B／C 同學）或輸入共同小組代碼（如 H101A）啟用「跨裝置同步」。',
      '依 STEP 01（陳述重述）→ STEP 02（追問質疑）→ STEP 03（觀點碰撞）→ STEP 04（總結假設）依序進行，可搭配右上角倒數計時器。',
      '每個步驟都可點擊對應 AI 按鈕（例如 STEP 02「請石博士提供追問句型」、STEP 03「請阿爆提出反方視角」），最後可一鍵匯出 Markdown (.md) 紀錄。',
    ],
    proTip: '懶得打字時，可使用編輯區上方的「語音輸入助手」，設定倒數秒數後直接口述轉成繁體中文文字。',
    studentTabTarget: 'havruta',
    studentTabLabel: '前往「哈柏露塔對話室」',
  },
  {
    id: 's6',
    number: '06',
    title: '抓包臥底「阿爆」＋ M3 口語答辯',
    duration: '約 4 分鐘',
    featureArea: '抓包挑戰 · 口語答辯 (M3)',
    summary: '識破新聞特派員「阿爆」埋入的推理陷阱並舉證糾錯；接著在 M3 進行口述答辯與兩輪即席追問。',
    howToSteps: [
      '在「抓包挑戰」選擇簡單／中等／困難，閱讀阿爆的現場快報或向他追問細節，找出違背資料的事實錯誤或邏輯謬誤。',
      '將有疑慮的句子複製或點選填入「抓包表單」，寫明錯在哪、引用 [編號] 證據與正確說法送出，由系統即時判定 4 維度分數（最高 8 分）。',
      '完成後點「揭曉真相與反思」複盤漏網陷阱；再切換至「口語答辯 (M3)」錄音或輸入結論，回答石博士兩題追問直到「答辯結束，謝謝你」。',
    ],
    proTip: '阿爆的語氣會故意顯得自信專業，抓包時不要只靠直覺，一定要對照右側或上方的 [K]/[D]/[N]/[E] 編號！',
    studentTabTarget: 'catch',
    studentTabLabel: '前往「抓包挑戰」抓破綻',
  },
  {
    id: 's7',
    number: '07',
    title: '前後測、大題目遷移與結案報告',
    duration: '約 2 分鐘',
    featureArea: '測驗／遷移與反思 · 115 HCs 圖鑑 · 結案報告',
    summary: '完成情境前後測與跨領域遷移挑戰，查詢完整 115 項密涅瓦 HCs 圖鑑，並匯出個人學習歷程結案報告。',
    howToSteps: [
      '在「測驗／遷移與反思」完成情境前測與後測選擇題，系統將自動更新你的思考護照雷達圖對比。',
      '挑戰「大題目遷移」：自選 2 項 HCs 套用到全新生活或科學難題，取得 AI 的遷移檢視建議並填寫自我反思。',
      '最後至「結案報告」檢視完整任務證據、HCs 評分與教師評語，可列印成 PDF 或下載 JSON 備份。',
    ],
    proTip: '右上角工具列隨時都能開啟「115 HCs 圖鑑」，依照思考維度搜尋並收藏更多進階思辨工具。',
    studentTabTarget: 'report',
    studentTabLabel: '前往「結案報告」檢視成果',
  },
];

const TEACHER_STEPS: TutorialStepMeta[] = [
  {
    id: 't1',
    number: '01',
    title: '班級總覽與對話層次（Bloom）標註',
    duration: '約 2 分鐘',
    featureArea: '1. 班級總覽 · 2. 對話歷程檢視 · 3. 模式比較報表',
    summary: '免密碼直接進入教師控制台，即時掌握全班 7 大 HCs 平均分、三模式投入時間，並用 AI 標註學生提問深度。',
    howToSteps: [
      '由首頁或頂部導覽列點選「教師控制台」，即可直接管理班級學習紀錄。',
      '在「1. 班級總覽」與「3. 模式比較報表」檢視全班長條圖及獨立／AI／人機協作的歷程統計。',
      '切至「2. 對話歷程檢視」，選定學生與對話紀錄後點擊「AI 自動標註提問層次」，即可標記每句發言的 Bloom 層次與證據引用次數。',
    ],
    proTip: '「抓包命中率」與「是否直接向 AI 討答案次數」能幫助老師快速辨識哪些學生需要額外引導。',
    teacherTabTarget: 'overview',
    teacherTabLabel: '前往「1. 班級總覽」',
  },
  {
    id: 't2',
    number: '02',
    title: '一鍵 AI 產生任務情境與審核發布',
    duration: '約 3 分鐘',
    featureArea: '5. 情境編輯與一鍵產生',
    summary: '輸入教學主題與目標 HCs，一鍵生成案件簡報、知識卡、資料表、埋錯清單與前後測題庫，經老師審核後才發布。',
    howToSteps: [
      '在「5. 情境編輯與一鍵產生」輸入主題（例如：大屯火山地熱開發），選擇學科分類、埋錯難度並勾選目標 HCs。',
      '點擊「一鍵產生待審核情境草稿」，系統會產出草稿（狀態為【待審核草稿】，學生端尚不可見）。',
      '在下方編輯區審核案件簡報、結構化知識卡、資料表、子任務模式與阿爆陷阱清單；確認無誤後點選「審核通過並發布給學生」。',
    ],
    proTip: '若不慎修改了內建示範題，可隨時點擊編輯區右下的「還原預設 S1／S2／S3 示範情境」恢復最新版本。',
    teacherTabTarget: 'scenarios',
    teacherTabLabel: '前往「5. 情境編輯與一鍵產生」',
  },
  {
    id: 't3',
    number: '03',
    title: 'Agent 設定中心與即時沙盒測試',
    duration: '約 2 分鐘',
    featureArea: '6. Agent 設定中心',
    summary: '自訂「小數」、「石博士」、「阿爆」與「抓包判定器／HCs 評分器」系統指令，支援 {{變數}} 自動代入與現場試聊。',
    howToSteps: [
      '切換至「6. Agent 設定中心」，從頁籤挑選要微調的角色或評分器。',
      '編輯指令時可保留 {{knowledge_cards}}、{{data_tables}}、{{mode}}、{{round_count}} 等系統變數，每次呼叫前會自動替換成當下情境內容。',
      '使用右側「即時測試沙盒」輸入學生常見迷思句，立即驗證該 Agent 的實際口吻與是否正確觸發埋錯標籤。',
    ],
    proTip: '建議測試「阿爆」時觀察下方顯示的 traps_used 編號，確認陷阱難度與語氣是否自然。',
    teacherTabTarget: 'agents',
    teacherTabLabel: '前往「6. Agent 設定中心」',
  },
  {
    id: 't4',
    number: '04',
    title: '教師評分覆寫、質性備註與 115 HCs 納入',
    duration: '約 2 分鐘',
    featureArea: '7. 評分覆寫與備註 · 9. 115 HCs 圖鑑',
    summary: '檢視 AI 給出的 5 分制 Rubric 分數與證據，由教師手動覆寫分數並寫下質性評語，或從 115 圖鑑為教案附加延伸標籤。',
    howToSteps: [
      '在「7. 評分覆寫與備註」挑選學生，對照 AI 初步評定與擷取證據，調整教師最終分數（1–5 分）並輸入回饋。',
      '分數覆寫後會即時反映在學生端「思考護照」與「結案報告」中，且以教師分數為準。',
      '在「9. 115 HCs 圖鑑」可瀏覽完整密涅瓦思考法 115 個標籤，並一鍵將特定標籤納入目前正在編輯的任務情境。',
    ],
    proTip: '若只需要局部微調，先保留 AI 證據摘要再補充教師觀察，學生最容易看懂改進方向。',
    teacherTabTarget: 'grading',
    teacherTabLabel: '前往「7. 評分覆寫與備註」',
  },
  {
    id: 't5',
    number: '05',
    title: '前後測對比與一鍵匯出研究資料',
    duration: '約 1 分鐘',
    featureArea: '4. 前後測分析 · 8. 一鍵匯出',
    summary: '查看全班前後測平均分數與個別差距，並一鍵下載完整 JSON 備份或整理好的教學研究 CSV 檔案。',
    howToSteps: [
      '於「4. 前後測分析」檢視各情境題目答對率與學生前後測分數變化。',
      '前往「8. 一鍵匯出」，依需求選擇匯出全班完整資料（JSON）或質性對話與反思紀錄（CSV）。',
      '匯出的檔案可直接匯入試算表進行教學成效分析或期末教學檔案留存。',
    ],
    proTip: '所有資料皆保存在本機瀏覽器與無個資代號格式中，兼顧課堂實作與隱私安全。',
    teacherTabTarget: 'export',
    teacherTabLabel: '前往「8. 一鍵匯出」',
  },
];

const STORAGE_TUTORIAL_KEY = 'minerva_tutorial_done_v1';

export const InteractiveTutorial: React.FC<InteractiveTutorialProps> = ({
  defaultTrack = 'student',
  onJumpStudentTab,
  onJumpTeacherTab,
}) => {
  const [track, setTrack] = useState<'student' | 'teacher'>(defaultTrack);
  const [stepIndex, setStepIndex] = useState(0);
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_TUTORIAL_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  // Mini interactive sandbox states for hands-on learning inside the guide
  const [demoCodename, setDemoCodename] = useState('玄武岩07');
  const [demoScenarioPreview, setDemoScenarioPreview] = useState<'S1' | 'S2' | 'S3'>('S1');
  const [demoMode, setDemoMode] = useState<'independent' | 'human_ai' | 'ai_only'>('human_ai');
  const [demoWizardIdx, setDemoWizardIdx] = useState(0);
  const [demoWizardTexts, setDemoWizardTexts] = useState(['', '', '']);
  const [demoAgentTurnType, setDemoAgentTurnType] = useState<'bad' | 'good'>('good');
  const [demoHavrutaStep, setDemoHavrutaStep] = useState<1 | 2 | 3 | 4>(2);
  const [demoCatchPick, setDemoCatchPick] = useState<'a' | 'b' | 'c' | null>(null);
  const [demoTemplateVar, setDemoTemplateVar] = useState<'knowledge_cards' | 'mode' | 'active_traps'>('knowledge_cards');

  useEffect(() => {
    setTrack(defaultTrack);
    setStepIndex(0);
  }, [defaultTrack]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TUTORIAL_KEY, JSON.stringify(completedIds));
    } catch {
      // ignore storage quota
    }
  }, [completedIds]);

  const steps = track === 'student' ? STUDENT_STEPS : TEACHER_STEPS;
  const currentStep = steps[stepIndex] || steps[0];
  const speechSupported = useMemo(
    () =>
      typeof window !== 'undefined' &&
      Boolean(
        (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
          .SpeechRecognition ||
          (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
      ),
    []
  );

  const markStepDone = (id: TutorialStepId) => {
    setCompletedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleCompleteAndNext = () => {
    markStepDone(currentStep.id);
    if (stepIndex < steps.length - 1) {
      setStepIndex(stepIndex + 1);
    }
  };

  const trackCompletedCount = steps.filter((s) => completedIds.includes(s.id)).length;
  const codenameCheckMsg = detectPotentialPII(demoCodename);

  const renderSandbox = () => {
    switch (currentStep.id) {
      case 's1':
        return (
          <div className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-mono text-[#967121]">手把手試做 · 匿名代號安全檢查與情境預覽</div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] p-4">
                <label className="block text-xs font-semibold text-[#0D1B2A]">
                  試輸入學生代號（試著輸入電話 0912345678 看會發生什麼）
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={demoCodename}
                    onChange={(e) => setDemoCodename(e.target.value)}
                    className="flex-1 rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-3 py-1.5 text-sm text-[#162230]"
                  />
                  <button
                    type="button"
                    onClick={() => setDemoCodename('0912345678')}
                    className="rounded-lg border border-[#D8D2C3] px-2.5 py-1 text-xs text-[#526071] hover:bg-[#ECE8DD] cursor-pointer whitespace-nowrap"
                  >
                    測試個資警告
                  </button>
                </div>
                {codenameCheckMsg || /09\d{8}|@/.test(demoCodename) ? (
                  <p className="text-xs font-medium text-[#A63A3A]">
                    系統攔截提示：偵測到疑似電話或個資格式，請改用匿名代號如「藍鵲05」。
                  </p>
                ) : (
                  <p className="text-xs font-medium text-[#1E6B4B]">
                    通過匿名檢查：可用「{demoCodename || '玄武岩07'}」安全進入思考室。
                  </p>
                )}
              </div>

              <div className="space-y-2 rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] p-4">
                <div className="text-xs font-semibold text-[#0D1B2A]">點擊切換內建 3 大示範情境</div>
                <div className="flex gap-1.5">
                  {(['S1', 'S2', 'S3'] as const).map((sid) => (
                    <button
                      key={sid}
                      type="button"
                      onClick={() => setDemoScenarioPreview(sid)}
                      className={`flex-1 rounded-md py-1.5 text-xs font-semibold cursor-pointer ${
                        demoScenarioPreview === sid
                          ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                          : 'bg-[#ECE8DD] text-[#3B4A5A]'
                      }`}
                    >
                      {sid}
                    </button>
                  ))}
                </div>
                <p className="text-xs leading-relaxed text-[#3B4A5A]">
                  {demoScenarioPreview === 'S1' && 'S1 地震偵探社：檢驗 3,000 萬地震預測系統是否合理（#rightproblem · #plausibility）。'}
                  {demoScenarioPreview === 'S2' && 'S2 雲澗鎮豪雨抉擇：6 小時內決策是否全面撤離（#breakitdown · #constraints）。'}
                  {demoScenarioPreview === 'S3' && 'S3 臺灣非核家園與電網抉擇：回顧核能歷史得失並權衡能源組合（跨域整合）。'}
                </p>
              </div>
            </div>
          </div>
        );

      case 's2':
        return (
          <div className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-5 space-y-3">
            <div className="text-xs font-mono text-[#967121]">手把手試做 · 點擊比較三種任務模式差異</div>
            <div className="flex flex-wrap gap-2">
              {([
                { id: 'independent', label: '獨立模式' },
                { id: 'human_ai', label: '人機協作模式' },
                { id: 'ai_only', label: 'AI 模式' },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDemoMode(m.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    demoMode === m.id
                      ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                      : 'border border-[#D8D2C3] bg-[#FFFFFF] text-[#3B4A5A]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] p-4 text-xs leading-relaxed text-[#162230]">
              {demoMode === 'independent' && (
                <div>
                  <span className="font-bold text-[#0D1B2A]">獨立模式行為：</span>
                  完全關閉 AI 對話與 AI 檢視，由你親自閱讀知識卡與資料表填寫任務卡；若在後台測試對話，小數與石博士只會回覆「目前是獨立模式，AI 功能已關閉」。
                </div>
              )}
              {demoMode === 'human_ai' && (
                <div>
                  <span className="font-bold text-[#0D1B2A]">人機協作模式行為：</span>
                  必須先填寫思考卡的第一步想法，才能解鎖下方「小數」與「石博士」對話框，訓練「先想再問」而非依賴 AI。
                </div>
              )}
              {demoMode === 'ai_only' && (
                <div>
                  <span className="font-bold text-[#0D1B2A]">AI 模式行為：</span>
                  可點選產生一份「AI 完整示範解答」，但系統會要求你判讀自己是否同意這份解答，並寫出被 AI 漏掉的資料缺口或限制條件。
                </div>
              )}
            </div>
          </div>
        );

      case 's3': {
        const labels = ['步驟 1：表面問題與直覺反應', '步驟 2：拆解真正的目標', '步驟 3：重寫核心研究問題'];
        const samples = [
          '表面看起來是在討論要不要花 3,000 萬買系統。',
          '真正目標應該是在預算內降低大地震傷亡，而非追求未驗證的預測。',
          '如何在 3,000 萬預算下，比較耐震補強與預警系統對減少傷亡的實際效益？',
        ];
        return (
          <div className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono text-[#967121]">手把手試做 · 精靈式思考任務卡（一次專注一欄）</span>
              <span className="text-xs font-mono text-[#526071]">步驟 {demoWizardIdx + 1} / 3</span>
            </div>
            <div className="rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] p-4 space-y-3">
              <div className="text-xs font-bold text-[#0D1B2A]">{labels[demoWizardIdx]}</div>
              <textarea
                rows={2}
                value={demoWizardTexts[demoWizardIdx]}
                onChange={(e) => {
                  const next = [...demoWizardTexts];
                  next[demoWizardIdx] = e.target.value;
                  setDemoWizardTexts(next);
                }}
                placeholder="輸入想法，或點擊右側按鈕填入範例..."
                className="w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] p-2.5 text-xs text-[#162230]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = [...demoWizardTexts];
                    next[demoWizardIdx] = samples[demoWizardIdx];
                    setDemoWizardTexts(next);
                  }}
                  className="rounded-lg border border-[#C49A3D] bg-[#FFFBEB] px-3 py-1.5 text-xs font-medium text-[#967121] cursor-pointer"
                >
                  填入此欄示範草稿
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={demoWizardIdx === 0}
                    onClick={() => setDemoWizardIdx((i) => Math.max(0, i - 1))}
                    className="rounded-lg border border-[#D8D2C3] px-3 py-1.5 text-xs font-medium text-[#3B4A5A] disabled:opacity-40 cursor-pointer"
                  >
                    上一步
                  </button>
                  <button
                    type="button"
                    disabled={demoWizardIdx === 2}
                    onClick={() => setDemoWizardIdx((i) => Math.min(2, i + 1))}
                    className="rounded-lg bg-[#0D1B2A] px-3 py-1.5 text-xs font-medium text-[#F7F5EE] disabled:opacity-40 cursor-pointer"
                  >
                    下一步
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 's4':
        return (
          <div className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-5 space-y-3">
            <div className="text-xs font-mono text-[#967121]">手把手試做 · 比較兩種向 AI 提問的回應差異</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDemoAgentTurnType('bad')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  demoAgentTurnType === 'bad'
                    ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                    : 'border border-[#D8D2C3] bg-[#FFFFFF] text-[#3B4A5A]'
                }`}
              >
                示範 A：直接討答案「所以要買嗎？」
              </button>
              <button
                type="button"
                onClick={() => setDemoAgentTurnType('good')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  demoAgentTurnType === 'good'
                    ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                    : 'border border-[#D8D2C3] bg-[#FFFFFF] text-[#3B4A5A]'
                }`}
              >
                示範 B：引用編號「依 [D02] 漏報率 63.6%…」
              </button>
            </div>
            <div className="rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] p-4 text-xs leading-relaxed space-y-2">
              {demoAgentTurnType === 'bad' ? (
                <>
                  <div className="font-semibold text-[#A63A3A]">小數與石博士不會替你決定：</div>
                  <p className="text-[#3B4A5A]">
                    小數會回覆：「我能提供資料，結論要由你來下。你目前的推論是什麼？」石博士也會反問你忽略的前提，且結論確認機制保持鎖定。
                  </p>
                </>
              ) : (
                <>
                  <div className="font-semibold text-[#1E6B4B]">有證據支撐的推論會獲得深度引導：</div>
                  <p className="text-[#3B4A5A]">
                    石博士會先肯定你引用 [D02] 查出高漏報率，再追問 1 個關鍵反例或預算效益對照；當你連續 3 輪都有編號證據支撐，才會解鎖結論確認！
                  </p>
                </>
              )}
            </div>
          </div>
        );

      case 's5':
        return (
          <div className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono text-[#967121]">手把手試做 · 哈柏露塔四步驟互動與語音狀態</span>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#3B4A5A]">
                <Mic className="h-3.5 w-3.5 text-[#967121]" />
                {speechSupported ? '目前瀏覽器支援即時語音轉文字' : '目前環境僅支援鍵盤輸入（可改用 Chrome 啟用語音）'}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {([1, 2, 3, 4] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setDemoHavrutaStep(n)}
                  className={`rounded-lg py-2 px-2.5 text-xs font-semibold cursor-pointer ${
                    demoHavrutaStep === n
                      ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                      : 'border border-[#D8D2C3] bg-[#FFFFFF] text-[#3B4A5A]'
                  }`}
                >
                  STEP 0{n}
                </button>
              ))}
            </div>
            <div className="rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] p-4 text-xs leading-relaxed text-[#162230]">
              {demoHavrutaStep === 1 && 'STEP 01 陳述與重述：A 同學說完後由 B 重述，再按「請 AI 檢視重述是否準確」檢查有無遺漏前提。'}
              {demoHavrutaStep === 2 && 'STEP 02 追問與質疑：點擊「請石博士提供追問句型」，老地質學家會針對你們目前的對話給出 2 個可直接拿來發問的句型。'}
              {demoHavrutaStep === 3 && 'STEP 03 觀點碰撞：點擊「請阿爆提出反方視角」，阿爆會提出邏輯成立但立場相反的反例刺激辯證（此步驟不埋錯）。'}
              {demoHavrutaStep === 4 && 'STEP 04 總結與深化：寫下共同結論後，點擊「請 AI 指出尚未檢驗的假設」，最後一鍵匯出 .md 檔交作業。'}
            </div>
          </div>
        );

      case 's6':
        return (
          <div className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-5 space-y-3">
            <div className="text-xs font-mono text-[#967121]">手把手試做 · 抓包演練：以下哪一句話違反了資料事實？</div>
            <div className="space-y-2">
              {([
                {
                  id: 'a' as const,
                  text: 'A. 臺灣約 97% 一次能源仰賴進口，液化天然氣（LNG）法定安全存量約為 11 至 14 天。',
                  correct: false,
                  feedback: '這句與 [N4] 一致，沒有錯誤。再看看哪一句偷換了「裝置容量」概念！',
                },
                {
                  id: 'b' as const,
                  text: 'B. 只要太陽能板蓋到和原本核電廠一樣的裝置容量（MW），就能 100% 無縫取代發電，完全不需儲能！',
                  correct: true,
                  feedback: '抓到了！這正是典型陷阱 [E1]：光電容量因數僅約 14%，遠低於核能／燃氣的 75%–90%（[N1]、[E04]），且須搭配儲能與調度（[N3]）。',
                },
                {
                  id: 'c' as const,
                  text: 'C. 討論能源選擇時，需要同時兼顧地質斷層安全、電網穩定與減碳成本。',
                  correct: false,
                  feedback: '這是合理的系統思考角度，並非阿爆埋入的錯誤陷阱。',
                },
              ]).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDemoCatchPick(opt.id)}
                  className={`w-full rounded-lg border p-3 text-left text-xs leading-relaxed cursor-pointer transition-colors ${
                    demoCatchPick === opt.id
                      ? opt.correct
                        ? 'border-[#1E6B4B] bg-[#F0FDF4] text-[#1E6B4B] font-semibold'
                        : 'border-[#A63A3A] bg-[#FFF5F5] text-[#A63A3A]'
                      : 'border-[#D8D2C3] bg-[#FFFFFF] text-[#162230] hover:bg-[#ECE8DD]/50'
                  }`}
                >
                  {opt.text}
                </button>
              ))}
            </div>
            {demoCatchPick && (
              <div className="rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] p-3 text-xs text-[#3B4A5A]">
                {demoCatchPick === 'b'
                  ? '判讀正確！實際進入「抓包挑戰」後，只要再填寫「錯在哪＋引用 [N1]、[N3]＋正確說法」就能拿滿分。'
                  : '再試一次！提示：比較「裝置容量（MW）」與「實際發電量（MWh）」的差別。'}
              </div>
            )}
          </div>
        );

      case 's7':
        return (
          <div className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-5 space-y-3">
            <div className="text-xs font-mono text-[#967121]">手把手總覽 · 結案報告自動彙整項目</div>
            <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
              {[
                '1. 7 大思考習慣前後測分數與雷達圖成長幅度',
                '2. M1–M4 模組完成軌跡與各模式學習投入時數',
                '3. 任務卡最終版本、抓包戰績與 M3 口語答辯紀錄',
                '4. 大題目遷移回答、自我反思與教師評語覆寫結果',
              ].map((item) => (
                <div key={item} className="rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] p-3 text-[#162230]">
                  {item}
                </div>
              ))}
            </div>
          </div>
        );

      case 't3':
        return (
          <div className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-5 space-y-3">
            <div className="text-xs font-mono text-[#967121]">手把手試做 · 點擊檢視系統自動代入的模板變數</div>
            <div className="flex flex-wrap gap-2">
              {([
                { id: 'knowledge_cards', label: '{{knowledge_cards}}' },
                { id: 'mode', label: '{{mode}}' },
                { id: 'active_traps', label: '{{active_traps}}' },
              ] as const).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setDemoTemplateVar(v.id)}
                  className={`rounded-lg px-3 py-1.5 font-mono text-xs cursor-pointer ${
                    demoTemplateVar === v.id
                      ? 'bg-[#0D1B2A] text-[#C49A3D]'
                      : 'border border-[#D8D2C3] bg-[#FFFFFF] text-[#3B4A5A]'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <div className="rounded-lg border border-[#D8D2C3] bg-[#FFFFFF] p-3.5 text-xs leading-relaxed text-[#3B4A5A]">
              {demoTemplateVar === 'knowledge_cards' &&
                '每次呼叫 Gemini 前，後端會自動把當前情境的所有知識卡（例如 [K1]–[K5] 或 [N1]–[N5]）即時塞入此變數，小數只會依據這些內容回答。'}
              {demoTemplateVar === 'mode' &&
                '自動傳入學生當前子任務的模式（獨立／AI／人機協作）。當值為「獨立」時，系統直接依角色規範停用 AI 引導。'}
              {demoTemplateVar === 'active_traps' &&
                '依老師或學生選定的難度（簡單／中等／困難），自動只注入對應 ID 的錯誤陷阱清單給臥底記者「阿爆」與「抓包判定器」。'}
            </div>
          </div>
        );

      default:
        return (
          <div className="rounded-xl border border-[#D8D2C3] bg-[#F7F5EE] p-5 text-xs leading-relaxed text-[#3B4A5A] space-y-2">
            <div className="font-mono text-[#967121]">教師實作重點摘要</div>
            <p>
              本步驟對應「{currentStep.featureArea}」。你可以直接點擊下方按鈕跳轉至該分頁，搭配本頁步驟清單實際操作一遍！
            </p>
          </div>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-mono text-[#967121]">
              互動式操作導覽 · 手把手實作指南
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0D1B2A]">
              示範教學：快速熟悉密涅瓦學習法思考引擎
            </h1>
            <p className="text-sm text-[#526071] max-w-2xl">
              切換「學生端」或「教師端」導覽路線，跟著步驟動手試做每項核心功能，再直接一鍵跳轉至正式學習／備課分頁。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Role Track Toggle */}
            <div className="flex items-center gap-1 rounded-lg bg-[#ECE8DD] p-1">
              <button
                type="button"
                onClick={() => {
                  setTrack('student');
                  setStepIndex(0);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-medium cursor-pointer whitespace-nowrap ${
                  track === 'student'
                    ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                    : 'text-[#3B4A5A] hover:text-[#0D1B2A]'
                }`}
              >
                <Compass className="h-4 w-4 text-[#C49A3D]" />
                學生端操作（7 步）
              </button>
              <button
                type="button"
                onClick={() => {
                  setTrack('teacher');
                  setStepIndex(0);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-medium cursor-pointer whitespace-nowrap ${
                  track === 'teacher'
                    ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                    : 'text-[#3B4A5A] hover:text-[#0D1B2A]'
                }`}
              >
                <GraduationCap className="h-4 w-4 text-[#C49A3D]" />
                教師端備課（5 步）
              </button>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECE8DD] pt-4 text-xs">
          <div className="flex items-center gap-3 flex-1 min-w-[220px]">
            <span className="font-semibold text-[#0D1B2A] whitespace-nowrap">
              學習進度 {trackCompletedCount} / {steps.length} 步
            </span>
            <div className="h-2 flex-1 max-w-xs overflow-hidden rounded-full bg-[#ECE8DD]">
              <div
                className="h-full bg-[#C49A3D] transition-all duration-200"
                style={{ width: `${Math.round((trackCompletedCount / steps.length) * 100)}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCompletedIds([])}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#526071] hover:text-[#0D1B2A] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            重設教學進度
          </button>
        </div>
      </section>

      {/* Two-Zone Layout: Step Rail + Interactive Stage */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Stepper Rail */}
        <aside className="lg:col-span-4 rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-4 space-y-2">
          <div className="px-2 pb-2 border-b border-[#ECE8DD] text-xs font-semibold text-[#526071]">
            {track === 'student' ? '學生操作路線圖' : '教師後台路線圖'}
          </div>
          {steps.map((s, idx) => {
            const isActive = idx === stepIndex;
            const isDone = completedIds.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStepIndex(idx)}
                className={`w-full rounded-lg border p-3 text-left transition-colors cursor-pointer flex items-start gap-3 ${
                  isActive
                    ? 'border-[#C49A3D] bg-[#0D1B2A] text-[#F7F5EE]'
                    : 'border-transparent hover:border-[#D8D2C3] hover:bg-[#F7F5EE] text-[#162230]'
                }`}
              >
                <span
                  className={`font-mono text-xs font-bold pt-0.5 shrink-0 ${
                    isActive ? 'text-[#C49A3D]' : isDone ? 'text-[#1E6B4B]' : 'text-[#967121]'
                  }`}
                >
                  {isDone ? '✓' : s.number}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold leading-snug">{s.title}</div>
                  <div className={`mt-0.5 text-xs ${isActive ? 'text-[#CBD5E1]' : 'text-[#526071]'}`}>
                    {s.duration} · {s.featureArea.split('·')[0].trim()}
                  </div>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Right Main Interactive Stage */}
        <section className="lg:col-span-8 rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 sm:p-8 space-y-6">
          <div className="space-y-2 border-b border-[#ECE8DD] pb-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#967121]">
              <span className="font-mono">
                步驟 {currentStep.number} · {currentStep.duration}
              </span>
              <span className="text-[#526071]">{currentStep.featureArea}</span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#0D1B2A]">
              {currentStep.title}
            </h2>
            <p className="text-sm leading-relaxed text-[#3B4A5A]">{currentStep.summary}</p>
          </div>

          {/* Hands-on Instructions */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#0D1B2A]">
              <BookOpen className="h-4 w-4 text-[#C49A3D]" />
              手把手操作步驟
            </h3>
            <ol className="space-y-2.5 text-sm leading-relaxed text-[#162230]">
              {currentStep.howToSteps.map((line, i) => (
                <li
                  key={i}
                  className="flex items-start gap-3 rounded-lg border border-[#ECE8DD] bg-[#F7F5EE] px-4 py-3"
                >
                  <span className="font-mono text-xs font-bold text-[#967121] pt-0.5 shrink-0">
                    {i + 1}.
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Live Interactive Sandbox */}
          {renderSandbox()}

          {/* Practical Pro-Tip */}
          <div className="flex items-start gap-3 rounded-lg border border-[#C49A3D]/40 bg-[#FFFDF7] p-4 text-xs leading-relaxed text-[#3B4A5A]">
            <HelpCircle className="h-4 w-4 shrink-0 text-[#967121] mt-0.5" />
            <div>
              <span className="font-bold text-[#0D1B2A]">課堂實戰小提醒：</span>
              {currentStep.proTip}
            </div>
          </div>

          {/* Navigation & Direct Jump Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ECE8DD] pt-5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={stepIndex === 0}
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C3] px-4 py-2 text-sm font-medium text-[#3B4A5A] hover:bg-[#F7F5EE] disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4" />
                上一步
              </button>
              <button
                type="button"
                onClick={handleCompleteAndNext}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D1B2A] px-4 py-2 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="h-4 w-4 text-[#C49A3D]" />
                {stepIndex < steps.length - 1 ? '完成此步，看下一步' : '標記本步驟完成'}
              </button>
            </div>

            <div>
              {track === 'student' && currentStep.studentTabTarget && (
                onJumpStudentTab ? (
                  <button
                    type="button"
                    onClick={() => {
                      markStepDone(currentStep.id);
                      onJumpStudentTab(currentStep.studentTabTarget!);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C49A3D] px-4 py-2 text-sm font-bold text-[#0D1B2A] hover:bg-[#D4AD52] cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="h-4 w-4" />
                    {currentStep.studentTabLabel}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <Link
                    to="/student"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C49A3D] px-4 py-2 text-sm font-bold text-[#0D1B2A] hover:bg-[#D4AD52] whitespace-nowrap"
                  >
                    前往學生思考室實作
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )
              )}

              {track === 'teacher' && currentStep.teacherTabTarget && (
                onJumpTeacherTab ? (
                  <button
                    type="button"
                    onClick={() => {
                      markStepDone(currentStep.id);
                      onJumpTeacherTab(currentStep.teacherTabTarget!);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C49A3D] px-4 py-2 text-sm font-bold text-[#0D1B2A] hover:bg-[#D4AD52] cursor-pointer whitespace-nowrap"
                  >
                    <ShieldAlert className="h-4 w-4" />
                    {currentStep.teacherTabLabel}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <Link
                    to="/teacher"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C49A3D] px-4 py-2 text-sm font-bold text-[#0D1B2A] hover:bg-[#D4AD52] whitespace-nowrap"
                  >
                    前往教師控制台操作
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
