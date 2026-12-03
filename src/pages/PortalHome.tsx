import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Compass, GraduationCap, Library, ShieldCheck } from 'lucide-react';
import { Minerva115CatalogModal } from '../components/Minerva115Catalog';
import { ThinkingRadarChart, type RadarHCDataPoint } from '../components/ThinkingRadarChart';
import { TopBar } from '../components/TopBar';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  getActiveStudentSession,
  storageAdapter,
  studentStorageKey,
} from '../services/storageAdapter';
import type { FontScale, HCConfig } from '../types/minerva';

interface PortalHomeProps {
  hcs: HCConfig[];
  fontScale: FontScale;
  onChangeFontScale: (scale: FontScale) => void;
}

export const PortalHome: React.FC<PortalHomeProps> = ({ hcs, fontScale, onChangeFontScale }) => {
  const { isInstallable } = usePWAInstall();
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [previewLevel, setPreviewLevel] = useState<3 | 4 | 5>(4);

  const activeStudent = useMemo(() => {
    const session = getActiveStudentSession();
    if (!session) return null;
    const all = storageAdapter.getStudents();
    return all[studentStorageKey(session.classCode, session.codename)] || null;
  }, []);

  const radarData = useMemo<RadarHCDataPoint[]>(() => {
    if (activeStudent) {
      return hcs.map((hc) => {
        const evalEntries = Object.values(activeStudent.evaluations).filter((e) => e.hc === hc.id);
        const latestEval = evalEntries.length > 0 ? evalEntries[evalEntries.length - 1] : null;
        const post =
          latestEval?.teacherScore ?? latestEval?.score ?? activeStudent.currentScores[hc.id] ?? 1;
        const pre = activeStudent.preTestScores[hc.id] ?? 1;
        return {
          hcName: hc.name,
          tag: hc.tag,
          pre: Number(pre.toFixed(1)),
          post: Number(post.toFixed(1)),
          delta: Number((post - pre).toFixed(1)),
        };
      });
    }

    // Rubric benchmark comparison when no student session is signed in yet
    const preBaseline = 2;
    return hcs.map((hc) => ({
      hcName: hc.name,
      tag: hc.tag,
      pre: preBaseline,
      post: previewLevel,
      delta: Number((previewLevel - preBaseline).toFixed(1)),
    }));
  }, [activeStudent, hcs, previewLevel]);

  return (
    <div className="min-h-screen bg-[#F7F5EE] text-[#162230]">
      <Minerva115CatalogModal open={catalogOpen} onClose={() => setCatalogOpen(false)} />
      <TopBar
        primaryAction={
          <Link
            to="/student"
            className="inline-flex items-center gap-2 rounded-lg bg-[#C49A3D] px-4 py-2 text-sm font-semibold text-[#0D1B2A] hover:bg-[#D4AD52] transition-colors whitespace-nowrap shrink-0"
          >
            進入學習室
            <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        {/* Hero Split */}
        <section className="grid gap-8 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-7 sm:p-10">
            <div>
              <p className="text-sm font-medium text-[#967121]">
                跨領域思考訓練 · 數位學院
              </p>
              <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-bold leading-snug text-[#0D1B2A]">
                訓練思考的引擎，而不只是尋找標準答案
              </h1>
              <p className="mt-4 text-base leading-relaxed text-[#3B4A5A]">
                「密涅瓦學習法思考引擎」協助高一學生透過七項核心思考習慣（Habits of Mind），在地球科學與真實生活議題中練習定義問題、拆解系統、查核證據缺口，並學會在 AI 時代保持獨立判斷。
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/student"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0D1B2A] px-5 py-3 text-base font-medium text-[#F7F5EE] hover:bg-[#13263B] transition-colors whitespace-nowrap"
              >
                <Compass className="h-5 w-5 text-[#C49A3D]" />
                我是學生（班級代碼登入）
              </Link>
              <Link
                to="/teacher"
                className="inline-flex items-center gap-2 rounded-lg border border-[#0D1B2A] bg-transparent px-5 py-3 text-base font-medium text-[#0D1B2A] hover:bg-[#ECE8DD] transition-colors whitespace-nowrap"
              >
                <GraduationCap className="h-5 w-5" />
                教師管理後台
              </Link>
              <Link
                to="/tutorial"
                className="inline-flex items-center gap-2 rounded-lg border border-[#C49A3D] bg-[#FFFDF7] px-5 py-3 text-base font-medium text-[#967121] hover:bg-[#F7F5EE] transition-colors whitespace-nowrap"
              >
                <BookOpen className="h-5 w-5 text-[#C49A3D]" />
                示範教學（手把手上手）
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-[#D8D2C3] bg-[#0D1B2A] p-7 text-[#F7F5EE]">
            <div className="flex items-center gap-5">
              <img
                src="/src/assets/images/academy_crest_emblem_1795960854878.jpg"
                alt="密涅瓦數位書院徽章"
                referrerPolicy="no-referrer"
                className="h-24 w-24 shrink-0 rounded-lg border border-[#C49A3D]/40 object-cover bg-[#13263B]"
              />
              <div>
                <h2 className="font-serif text-xl font-bold text-[#F7F5EE]">四大基石學習模組</h2>
                <p className="mt-1 text-sm leading-relaxed text-[#CBD5E1]">
                  每個模組約兩節課，貫穿 #selflearning 自主學習習慣。
                </p>
              </div>
            </div>

            <dl className="mt-6 space-y-3 border-t border-[#F7F5EE]/15 pt-5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="font-semibold text-[#C49A3D] whitespace-nowrap">M1 實證分析</dt>
                <dd className="text-right text-[#E2E8F0]">#rightproblem · #plausibility</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="font-semibold text-[#C49A3D] whitespace-nowrap">M2 複雜系統</dt>
                <dd className="text-right text-[#E2E8F0]">#breakitdown · #powerdynamics</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="font-semibold text-[#C49A3D] whitespace-nowrap">M3 多元模式溝通</dt>
                <dd className="text-right text-slate-200">口語答辯 · 邏輯說服與圖文呈現</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="font-semibold text-[#C49A3D] whitespace-nowrap">M4 理論分析／解決</dt>
                <dd className="text-right text-[#E2E8F0]">#gapanalysis · #constraints</dd>
              </div>
            </dl>

            <div className="mt-6 flex items-center justify-between border-t border-[#F7F5EE]/15 pt-4 text-xs text-[#CBD5E1]">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#C49A3D]" />
                不收集真實姓名與位置
              </span>
              {isInstallable && <span>支援安裝離線書院 App</span>}
            </div>
          </div>
        </section>

        {/* Accessibility Font Scale Bar */}
        <section className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] px-6 py-4">
          <div className="flex items-center gap-2 text-sm text-[#3B4A5A]">
            <BookOpen className="h-4 w-4 text-[#967121]" />
            <span>閱讀無障礙設定：可依平板或筆電螢幕調整全站字級大小</span>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-[#ECE8DD] p-1">
            {([
              { id: 'standard', label: '標準字級' },
              { id: 'large', label: '較大字級' },
              { id: 'xlarge', label: '特大字級' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeFontScale(item.id)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  fontScale === item.id
                    ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                    : 'text-[#3B4A5A] hover:text-[#0D1B2A]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>

        {/* Home Pre vs Post Radar Chart Visualization */}
        <section className="mt-8 rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 sm:p-8 space-y-5">
          {!activeStudent && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECE8DD] pb-4">
              <div className="text-xs text-[#526071]">
                目前為 <span className="font-semibold text-[#0D1B2A]">5 分制能力目標對照預覽</span>（前測基準 2.0 分對比目標等級）；登入學生思考室後將自動連動個人真實前後測雷達圖。
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-[#ECE8DD] p-1">
                {([
                  { level: 3 as const, label: '目標 3 分（提示應用）' },
                  { level: 4 as const, label: '目標 4 分（獨立完整）' },
                  { level: 5 as const, label: '目標 5 分（創新遷移）' },
                ]).map((opt) => (
                  <button
                    key={opt.level}
                    type="button"
                    onClick={() => setPreviewLevel(opt.level)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      previewLevel === opt.level
                        ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                        : 'text-[#3B4A5A] hover:text-[#0D1B2A]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <ThinkingRadarChart
            data={radarData}
            title={
              activeStudent
                ? `「${activeStudent.codename}」七大思考習慣前後測對比雷達圖`
                : '七大思考習慣（HCs）前後測對比雷達圖'
            }
            subtitle={
              activeStudent
                ? `班級代碼 ${activeStudent.classCode} · 即時連動思考護照前後測數據`
                : '疊加比較前測基準與目標／後測精通度，直觀掌握思考力成長幅度'
            }
            contextNote={
              activeStudent
                ? '可進入「學生思考室」查看完整 M1–M4 模組進度軌跡圖並持續累積任務證據。'
                : '點擊上方目標等級可比較不同 Rubric 精通程度的成長範圍，或登入學生代號開始記錄真實前測。'
            }
          />
        </section>

        {/* 7 HCs Directory + 115 Full Catalog Entry */}
        <section className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#0D1B2A]">
                七個核心思考習慣（Habits of Mind）
              </h2>
              <p className="mt-1 text-sm text-[#526071]">
                本引擎實作 7 大核心任務卡 · 完整架構收錄密涅瓦四大能力共 115 項 HCs
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCatalogOpen(true)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#0D1B2A] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#0D1B2A] hover:border-[#C49A3D] hover:bg-[#ECE8DD] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Library className="h-4 w-4 text-[#C49A3D]" />
              瀏覽完整 115 項密涅瓦 HCs 圖鑑
            </button>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {hcs.map((hc, index) => (
              <article
                key={hc.id}
                className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2 text-xs font-mono text-[#967121]">
                    <span>0{index + 1}</span>
                    <span>{hc.tag}</span>
                  </div>
                  <h3 className="mt-2 font-serif text-lg font-bold text-[#0D1B2A]">{hc.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#3B4A5A]">{hc.definition}</p>
                </div>
                <p className="mt-4 border-t border-[#ECE8DD] pt-3 text-xs leading-relaxed text-[#526071]">
                  核心問句：{hc.coreQuestions[0]}
                </p>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};
