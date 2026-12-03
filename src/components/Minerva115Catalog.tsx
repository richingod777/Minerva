import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Search, X } from 'lucide-react';
import { storageAdapter } from '../services/storageAdapter';
import type { MinervaCornerstone, MinervaHCCompetency, MinervaHCEntry } from '../types/minerva';

interface Minerva115CatalogProps {
  selectedTags?: string[];
  onToggleTag?: (tag: string) => void;
  title?: string;
  subtitle?: string;
}

const COMPETENCY_OPTIONS: Array<{ id: 'all' | MinervaHCCompetency; label: string }> = [
  { id: 'all', label: '全部領域' },
  { id: '思辨力 Thinking Critically', label: '思辨力' },
  { id: '創造力 Thinking Creatively', label: '創造力' },
  { id: '溝通力 Communicating Effectively', label: '溝通力' },
  { id: '協作力 Interacting Effectively', label: '協作力' },
];

const CORNERSTONE_OPTIONS: Array<{ id: 'all' | MinervaCornerstone; label: string }> = [
  { id: 'all', label: '全部基石模組' },
  { id: 'M1 實證分析', label: 'M1 實證分析' },
  { id: 'M2 複雜系統', label: 'M2 複雜系統' },
  { id: 'M3 多元模式溝通', label: 'M3 多元模式溝通' },
  { id: 'M4 形式與問題解決', label: 'M4 形式與問題解決' },
];

export const Minerva115Catalog: React.FC<Minerva115CatalogProps> = ({
  selectedTags,
  onToggleTag,
  title = '密涅瓦 115 項核心思考習慣與基礎概念完整圖鑑',
  subtitle = '收錄 Minerva University 四大核心能力（Habits of Mind & Foundational Concepts），結合高一地球科學與跨領域生活實例。',
}) => {
  const allEntries = useMemo(() => storageAdapter.getAll115HCs(), []);

  const [query, setQuery] = useState('');
  const [competencyFilter, setCompetencyFilter] = useState<'all' | MinervaHCCompetency>('all');
  const [kindFilter, setKindFilter] = useState<'all' | 'H' | 'C'>('all');
  const [cornerstoneFilter, setCornerstoneFilter] = useState<'all' | MinervaCornerstone>('all');
  const [coreOnly, setCoreOnly] = useState(false);
  const [copiedTag, setCopiedTag] = useState<string | null>(null);
  const [activeEntry, setActiveEntry] = useState<MinervaHCEntry | null>(() => allEntries[0] || null);

  const competencyCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allEntries.length };
    for (const item of allEntries) {
      counts[item.competency] = (counts[item.competency] || 0) + 1;
    }
    return counts;
  }, [allEntries]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allEntries.filter((item) => {
      if (competencyFilter !== 'all' && item.competency !== competencyFilter) return false;
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (cornerstoneFilter !== 'all' && item.cornerstone !== cornerstoneFilter) return false;
      if (coreOnly && !item.coreEngineId) return false;
      if (!q) return true;
      return (
        item.tag.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.englishTitle.toLowerCase().includes(q) ||
        item.definition.toLowerCase().includes(q) ||
        item.earthScienceExample.toLowerCase().includes(q) ||
        item.subCompetency.toLowerCase().includes(q)
      );
    });
  }, [allEntries, query, competencyFilter, kindFilter, cornerstoneFilter, coreOnly]);

  const handleCopyTag = (tag: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(tag).catch(() => undefined);
    }
    setCopiedTag(tag);
    setTimeout(() => setCopiedTag((prev) => (prev === tag ? null : prev)), 1600);
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary Stats */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D8D2C3] pb-5">
        <div className="max-w-3xl">
          <p className="text-xs font-mono text-[#967121]">
            Minerva HCs & FCs Complete Curriculum · 共 {allEntries.length} 項
          </p>
          <h2 className="mt-1 font-serif text-2xl font-bold text-[#0D1B2A]">{title}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#526071]">{subtitle}</p>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono text-[#3B4A5A] tabular-nums">
          <span>H 思考習慣 {allEntries.filter((x) => x.kind === 'H').length} 項</span>
          <span aria-hidden="true">·</span>
          <span>C 基礎概念 {allEntries.filter((x) => x.kind === 'C').length} 項</span>
          <span aria-hidden="true">·</span>
          <span>顯示 {filteredEntries.length} / {allEntries.length}</span>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="space-y-3 rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#526071]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋 #標籤、中文名稱、英文原名或地球科學實例（例如：#bayes、板塊、地下水）"
              className="min-h-[42px] w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] pl-10 pr-9 py-2 text-sm text-[#162230] placeholder:text-[#7A8699]"
            />
            {query && (
              <button
                type="button"
                aria-label="清除搜尋條件"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#526071] hover:text-[#0D1B2A] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="依基石模組篩選"
              value={cornerstoneFilter}
              onChange={(e) => setCornerstoneFilter(e.target.value as 'all' | MinervaCornerstone)}
              className="min-h-[42px] w-full rounded-lg border border-[#D8D2C3] bg-[#F7F5EE] px-3 py-2 text-sm font-medium text-[#0D1B2A]"
            >
              {CORNERSTONE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex items-center gap-1 rounded-lg bg-[#ECE8DD] p-1">
            {([
              { id: 'all', label: '全部 H/C' },
              { id: 'H', label: 'H 思考習慣' },
              { id: 'C', label: 'C 基礎概念' },
            ] as const).map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setKindFilter(k.id)}
                className={`flex-1 min-h-[34px] rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  kindFilter === k.id
                    ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                    : 'text-[#3B4A5A] hover:text-[#0D1B2A]'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {COMPETENCY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCompetencyFilter(opt.id)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  competencyFilter === opt.id
                    ? 'bg-[#0D1B2A] text-[#F7F5EE]'
                    : 'border border-[#D8D2C3] bg-[#F7F5EE] text-[#3B4A5A] hover:border-[#C49A3D]'
                }`}
              >
                {opt.label}（<span className="tabular-nums">{competencyCounts[opt.id] || 0}</span>）
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCoreOnly((v) => !v)}
            className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              coreOnly
                ? 'bg-[#C49A3D] text-[#0D1B2A] font-semibold'
                : 'border border-[#D8D2C3] bg-[#FFFFFF] text-[#3B4A5A] hover:border-[#C49A3D]'
            }`}
          >
            {coreOnly ? '已篩選：本引擎 7 大核心訓練項目' : '僅顯示本引擎 7 大核心項目'}
          </button>
        </div>
      </div>

      {/* Split View: Detail Spotlight + Scrollable Grid */}
      {activeEntry && (
        <section className="rounded-xl border border-[#C49A3D]/60 bg-[#0D1B2A] p-6 text-[#F7F5EE] space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#C49A3D] tabular-nums">
                <span>#{String(activeEntry.index).padStart(3, '0')}</span>
                <span aria-hidden="true">·</span>
                <span>{activeEntry.tag}</span>
                <span aria-hidden="true">·</span>
                <span>{activeEntry.kind === 'H' ? 'H 思考習慣' : 'C 基礎概念'}</span>
                <span aria-hidden="true">·</span>
                <span>{activeEntry.cornerstone}</span>
                {activeEntry.coreEngineId && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#F7F5EE]">高一實作引擎核心項目</span>
                  </>
                )}
              </div>
              <h3 className="mt-1.5 font-serif text-xl font-bold text-[#F7F5EE]">
                {activeEntry.name}
              </h3>
              <p className="mt-0.5 text-xs text-[#CBD5E1]">{activeEntry.englishTitle}</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => handleCopyTag(activeEntry.tag, e)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C49A3D]/50 px-3 py-1.5 text-xs font-medium text-[#F7F5EE] hover:bg-[#13263B] whitespace-nowrap cursor-pointer"
              >
                {copiedTag === activeEntry.tag ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#C49A3D]" />
                    已複製 {activeEntry.tag}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-[#C49A3D]" />
                    複製標籤
                  </>
                )}
              </button>
              {onToggleTag && (
                <button
                  type="button"
                  onClick={() => onToggleTag(activeEntry.tag)}
                  className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    selectedTags?.includes(activeEntry.tag)
                      ? 'bg-[#C49A3D] text-[#0D1B2A]'
                      : 'border border-[#F7F5EE]/30 text-[#F7F5EE] hover:bg-[#13263B]'
                  }`}
                >
                  {selectedTags?.includes(activeEntry.tag) ? '已加入任務標籤' : '加入目前任務標籤'}
                </button>
              )}
            </div>
          </div>

          <div className="grid gap-4 pt-2 sm:grid-cols-2 border-t border-[#F7F5EE]/15 text-sm leading-relaxed">
            <div>
              <div className="text-xs font-semibold text-[#C49A3D]">思考定義與應用核心</div>
              <p className="mt-1 text-[#E2E8F0]">{activeEntry.definition}</p>
            </div>
            <div>
              <div className="text-xs font-semibold text-[#C49A3D]">高一地球科學／跨域實例</div>
              <p className="mt-1 text-[#E2E8F0]">{activeEntry.earthScienceExample}</p>
            </div>
          </div>
        </section>
      )}

      {/* Catalog Grid */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-xl border border-[#D8D2C3] bg-[#FFFFFF] p-10 text-center text-sm text-[#526071]">
          找不到符合目前搜尋或篩選條件的思考習慣，請清除搜尋關鍵字或切換篩選選項。
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredEntries.map((item) => {
            const isActive = activeEntry?.tag === item.tag;
            const isSelectedForScenario = Boolean(selectedTags?.includes(item.tag));
            return (
              <article
                key={item.tag}
                onClick={() => setActiveEntry(item)}
                className={`flex flex-col justify-between rounded-xl border p-5 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#0D1B2A] bg-[#FFFFFF] ring-1 ring-[#0D1B2A]'
                    : 'border-[#D8D2C3] bg-[#FFFFFF] hover:border-[#C49A3D]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs font-mono text-[#967121] tabular-nums">
                    <span>
                      {String(item.index).padStart(3, '0')} · {item.tag}
                    </span>
                    <span className="text-[#526071]">
                      {item.kind === 'H' ? 'H 思考習慣' : 'C 基礎概念'}
                    </span>
                  </div>

                  <h3 className="mt-2 font-serif text-base font-bold text-[#0D1B2A]">
                    {item.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#526071] line-clamp-1">{item.englishTitle}</p>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#3B4A5A]">{item.definition}</p>
                </div>

                <div className="mt-4 space-y-2.5 border-t border-[#ECE8DD] pt-3">
                  <p className="text-xs leading-relaxed text-[#526071]">
                    <span className="font-semibold text-[#0D1B2A]">地科實例：</span>
                    {item.earthScienceExample}
                  </p>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#526071]">
                    <span className="truncate">
                      {item.cornerstone} · {item.subCompetency.split(' ')[0]}
                    </span>
                    {onToggleTag ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleTag(item.tag);
                        }}
                        className={`rounded px-2 py-1 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                          isSelectedForScenario
                            ? 'bg-[#0D1B2A] text-[#C49A3D]'
                            : 'border border-[#D8D2C3] text-[#0D1B2A] hover:border-[#C49A3D]'
                        }`}
                      >
                        {isSelectedForScenario ? '已納入' : '+ 納入'}
                      </button>
                    ) : (
                      item.coreEngineId && (
                        <span className="font-semibold text-[#967121] whitespace-nowrap">
                          7 大實作核心
                        </span>
                      )
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface Minerva115CatalogModalProps {
  open: boolean;
  onClose: () => void;
}

export const Minerva115CatalogModal: React.FC<Minerva115CatalogModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D1B2A]/75 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="密涅瓦 115 項核心思考習慣完整圖鑑"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#C49A3D]/60 bg-[#F7F5EE] shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-[#D8D2C3] bg-[#0D1B2A] px-5 py-4 text-[#F7F5EE]">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-[#C49A3D]" />
            <span className="font-serif text-base sm:text-lg font-bold">
              密涅瓦 115 HCs 完整圖鑑資料庫
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉圖鑑視窗"
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#F7F5EE]/25 px-3 py-1.5 text-xs font-medium text-[#F7F5EE] hover:bg-[#13263B] cursor-pointer"
          >
            <X className="h-4 w-4" />
            關閉
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-7">
          <Minerva115Catalog />
        </div>
      </div>
    </div>
  );
};
