import {
  BarChart3,
  BookOpen,
  Camera,
  ClipboardList,
  FileText,
  Layers,
  Link2,
  ListChecks,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { DeckProgress, StudyDeck, StudyTab } from '../types/study';
import { computeDeckMastery, defaultProgress } from '../lib/storage';

interface MobileHomeViewProps {
  decks: StudyDeck[];
  activeDeck: StudyDeck;
  progressMap: Record<string, DeckProgress>;
  onSelectDeck: (deckId: string) => void;
  onDeleteDeck: (deckId: string) => void;
  onNavigateTab: (tab: StudyTab, matchMode?: 'diagram' | 'paper') => void;
  onOpenUpload: (initialFiles?: File[]) => void;
}

export function MobileHomeView({
  decks,
  activeDeck,
  progressMap,
  onSelectDeck,
  onDeleteDeck,
  onNavigateTab,
  onOpenUpload,
}: MobileHomeViewProps) {
  const handleQuickFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files ? Array.from(e.target.files) : [];
    if (list.length > 0) {
      onOpenUpload(list);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6 pb-4">
      {/* Drop or Scan Hero Box — Design B Mobile */}
      <div className="rounded-2xl border border-dashed border-[#3B3934] bg-[#131315] p-6 text-center transition-colors hover:border-[#E5C185]/60">
        <button
          type="button"
          onClick={() => onOpenUpload()}
          className="w-full flex flex-col items-center cursor-pointer"
        >
          <div className="w-11 h-11 rounded-xl border border-[#2B2924] bg-[#191815] flex items-center justify-center mb-3">
            <Upload className="w-5 h-5 text-[#E5C185]" />
          </div>
          <h2 className="text-base font-medium text-[#F4F1EA]">Drop or Scan</h2>
          <p className="text-xs text-[#9B978E] mt-1 tracking-wide">
            PDF &nbsp;·&nbsp; Word &nbsp;·&nbsp; PPT &nbsp;·&nbsp; Excel &nbsp;·&nbsp; Image
          </p>
        </button>

        <div className="mt-4 pt-3.5 border-t border-[#1F1F24] flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenUpload()}
            className="px-3.5 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] transition-colors cursor-pointer"
          >
            Choose Files
          </button>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2A2A31] bg-[#17171B] text-xs font-medium text-[#E5E1D8] hover:border-[#E5C185]/50 transition-colors cursor-pointer">
            <Camera className="w-3.5 h-3.5 text-[#E5C185]" />
            Scan Page
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleQuickFiles}
            />
          </label>
        </div>
      </div>

      {/* Recent Study Decks horizontal strip */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium text-[#F4F1EA]">Recent Study Decks</h3>
          <span className="font-mono-label text-[11px] text-[#8E8A82]">{decks.length} saved</span>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-1 -mx-1 px-1">
          {decks.map((d) => {
            const isActive = d.id === activeDeck.id;
            const prog = progressMap[d.id] ?? defaultProgress();
            const pct = computeDeckMastery(d, prog);
            return (
              <div
                key={d.id}
                onClick={() => onSelectDeck(d.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSelectDeck(d.id);
                }}
                className={`relative shrink-0 w-44 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                  isActive
                    ? 'border-[#E5C185]/70 bg-[#181613]'
                    : 'border-[#232328] bg-[#121215] hover:border-[#34343C]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono-label text-[10px] uppercase text-[#E5C185] truncate">
                    {d.subject}
                  </span>
                  {decks.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteDeck(d.id);
                      }}
                      aria-label={`Delete ${d.title}`}
                      className="text-[#6E6A63] hover:text-[#E57A6B] transition-colors p-0.5 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <div className="text-xs font-medium text-[#F4F1EA] line-clamp-2 min-h-[32px]">
                  {d.title}
                </div>
                <div className="mt-2.5 flex items-center gap-1.5 text-[10px] text-[#8E8A82] truncate">
                  <FileText className="w-3 h-3 text-[#9B978E] shrink-0" />
                  <span className="truncate">{d.sources[0]?.name ?? 'Notes'}</span>
                </div>
                <div className="mt-2.5 h-1 rounded-full bg-[#222228] overflow-hidden">
                  <div
                    className="h-full bg-[#E5C185]"
                    style={{ width: `${Math.max(6, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Study Suite Launcher Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs text-[#9B978E] truncate">
            Active: <span className="text-[#F4F1EA] font-medium">{activeDeck.title}</span>
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('timeline')}
          className="mb-3 w-full rounded-2xl border border-[#342F24] bg-gradient-to-r from-[#191713] to-[#131316] px-4 py-3.5 flex items-center justify-between hover:border-[#E5C185] transition-all cursor-pointer"
        >
          <div className="flex items-center gap-3 text-left">
            <div className="w-9 h-9 rounded-xl border border-[#E5C185]/35 bg-[#1D1A13] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-[#E5C185]" />
            </div>
            <div>
              <div className="text-sm font-medium text-[#F4F1EA]">AI Story Timeline</div>
              <div className="text-[11px] text-[#9B978E]">
                Learn vocab inside an interactive chronological story
              </div>
            </div>
          </div>
          <span className="font-mono-label text-[11px] text-[#E5C185] shrink-0">Story</span>
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onNavigateTab('guide')}
            className="rounded-2xl border border-[#24242A] bg-[#141417] hover:border-[#E5C185]/50 p-4 flex flex-col items-center justify-center gap-2 min-h-[108px] transition-all cursor-pointer"
          >
            <BookOpen className="w-5 h-5 text-[#D8D3C8] stroke-[1.5]" />
            <span className="text-sm font-medium text-[#F4F1EA]">Study Guide</span>
            <span className="font-mono-label text-[10px] text-[#8E8A82]">
              Cornell · Map · Blur
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('analysis')}
            className="rounded-2xl border border-[#24242A] bg-[#141417] hover:border-[#E5C185]/50 p-4 flex flex-col items-center justify-center gap-2 min-h-[108px] transition-all cursor-pointer"
          >
            <BarChart3 className="w-5 h-5 text-[#E5C185] stroke-[1.5]" />
            <span className="text-sm font-medium text-[#F4F1EA]">Doc Analysis</span>
            <span className="font-mono-label text-[10px] text-[#8E8A82]">
              Traps · Matrix · Stats
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('match', 'paper')}
            className="rounded-2xl border border-[#24242A] bg-[#141417] hover:border-[#E5C185]/50 p-4 flex flex-col items-center justify-center gap-2 min-h-[108px] transition-all cursor-pointer"
          >
            <ClipboardList className="w-5 h-5 text-[#E5C185] stroke-[1.5]" />
            <span className="text-sm font-medium text-[#F4F1EA]">Matching Paper</span>
            <span className="font-mono-label text-[10px] text-[#8E8A82]">
              1–6 Words · A–F Bank
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('match', 'diagram')}
            className="rounded-2xl border border-[#24242A] bg-[#141417] hover:border-[#E5C185]/50 p-4 flex flex-col items-center justify-center gap-2 min-h-[108px] transition-all cursor-pointer"
          >
            <Link2 className="w-5 h-5 text-[#D8D3C8] stroke-[1.5]" />
            <span className="text-sm font-medium text-[#F4F1EA]">Line Diagram</span>
            <span className="font-mono-label text-[10px] text-[#8E8A82]">
              {activeDeck.lineMatchRounds.length} visual rounds
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('exam')}
            className="rounded-2xl border border-[#24242A] bg-[#141417] hover:border-[#E5C185]/50 p-4 flex flex-col items-center justify-center gap-2 min-h-[108px] transition-all cursor-pointer"
          >
            <ListChecks className="w-5 h-5 text-[#D8D3C8] stroke-[1.5]" />
            <span className="text-sm font-medium text-[#F4F1EA]">Practice Exam</span>
            <span className="font-mono-label text-[10px] text-[#8E8A82]">
              {activeDeck.mcqs.length} Qs · Timed
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('flashcards')}
            className="rounded-2xl border border-[#24242A] bg-[#141417] hover:border-[#E5C185]/50 p-4 flex flex-col items-center justify-center gap-2 min-h-[108px] transition-all cursor-pointer"
          >
            <Layers className="w-5 h-5 text-[#D8D3C8] stroke-[1.5]" />
            <span className="text-sm font-medium text-[#F4F1EA]">Flashcards</span>
            <span className="font-mono-label text-[10px] text-[#8E8A82]">
              Flip &amp; Write-In
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('games')}
          className="mt-3 w-full rounded-xl border border-[#2A2822] bg-[#161513] px-4 py-3.5 flex items-center justify-between hover:border-[#E5C185]/60 transition-all cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[#E5C185]" />
            <div className="text-left">
              <div className="text-xs font-medium text-[#F4F1EA]">Interactive Study Lab (8 Modes)</div>
              <div className="text-[11px] text-[#8E8A82]">
                Sequence · Sorter · Feynman AI · Cloze · Blitz · Memory
              </div>
            </div>
          </div>
          <span className="font-mono-label text-[11px] text-[#E5C185]">Open</span>
        </button>
      </div>
    </div>
  );
}
