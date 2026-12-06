import { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Check,
  Clock,
  Columns2,
  Eye,
  EyeOff,
  FileText,
  MessageSquare,
  Network,
  Printer,
  Search,
} from 'lucide-react';
import type { DeckProgress, StudyDeck } from '../types/study';
import { computeDeckMastery } from '../lib/storage';

interface StudyGuideViewProps {
  deck: StudyDeck;
  progress: DeckProgress;
  onToggleSectionMastery: (sectionId: string) => void;
  onSaveCornellDraft: (text: string) => void;
  onAskTutorAbout: (prompt: string) => void;
  onJumpToExam: () => void;
  onJumpToMatch: (mode?: 'diagram' | 'paper') => void;
  onJumpToAnalysis: () => void;
  onJumpToTimeline: () => void;
}

type GuideMode = 'structured' | 'cornell' | 'conceptmap';

export function StudyGuideView({
  deck,
  progress,
  onToggleSectionMastery,
  onSaveCornellDraft,
  onAskTutorAbout,
  onJumpToExam,
  onJumpToMatch,
  onJumpToAnalysis,
  onJumpToTimeline,
}: StudyGuideViewProps) {
  const [viewMode, setViewMode] = useState<GuideMode>('structured');
  const [blurRecall, setBlurRecall] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMapNode, setSelectedMapNode] = useState<{
    kind: 'section' | 'term';
    title: string;
    tag: string;
    body: string;
    bullets?: string[];
  } | null>(null);

  const mastery = computeDeckMastery(deck, progress);

  const toggleReveal = (key: string) => {
    if (!blurRecall) return;
    setRevealedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isHidden = (key: string) => blurRecall && !revealedKeys[key];

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return deck.studyGuide;
    return deck.studyGuide.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.tag.toLowerCase().includes(q) ||
        s.bullets.some((b) => b.toLowerCase().includes(q)) ||
        s.keyTerms.some(
          (kt) => kt.term.toLowerCase().includes(q) || kt.definition.toLowerCase().includes(q)
        )
    );
  }, [deck.studyGuide, searchQuery]);

  const cornellRows = useMemo(() => {
    if (deck.analysis?.cornellCues?.length) {
      return deck.analysis.cornellCues;
    }
    return deck.studyGuide.flatMap((sec) => [
      { cue: `How does ${sec.title} work, and why is it tested?`, notes: `${sec.summary} ${sec.bullets.join(' ')}` },
      ...sec.keyTerms.slice(0, 2).map((kt) => ({
        cue: `Define: ${kt.term}`,
        notes: kt.definition,
      })),
    ]);
  }, [deck.analysis, deck.studyGuide]);

  return (
    <div className="print-sheet space-y-6">
      {/* Editorial Hero Header */}
      <section className="rounded-2xl border border-[#232327] bg-[#111113] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono-label text-[11px] uppercase tracking-wider px-2.5 py-1 rounded-md bg-[#1B1914] border border-[#E5C185]/30 text-[#E5C185]">
              {deck.subject}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono-label text-[11px] text-[#9B978E]">
              <Clock className="w-3.5 h-3.5" />
              ~{deck.estimatedMinutes} min study
            </span>
            {deck.sources.map((src) => (
              <span
                key={src.id}
                className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-md bg-[#17171B] border border-[#25252B] text-[#B8B3A9]"
              >
                <FileText className="w-3 h-3 text-[#E5C185]" />
                {src.name}
              </span>
            ))}
          </div>
          <span className="font-mono-label text-xs text-[#E5C185]">{mastery}% Mastery</span>
        </div>

        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F4F1EA] tracking-tight">
          {deck.title}
        </h1>
        <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#B5B0A6] max-w-3xl">
          {deck.executiveSummary}
        </p>

        {deck.keyTakeaways.length > 0 && (
          <div className="mt-6 pt-5 border-t border-[#1E1E22]">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-mono-label text-[11px] uppercase tracking-wider text-[#9B978E]">
                High-Signal Exam Takeaways
              </h2>
              {blurRecall && (
                <span className="font-mono-label text-[10px] text-[#E5C185]">
                  Tap any blurred card to test recall
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {deck.keyTakeaways.map((point, i) => {
                const k = `takeaway_${i}`;
                const hidden = isHidden(k);
                return (
                  <div
                    key={i}
                    onClick={() => toggleReveal(k)}
                    className={`rounded-xl border border-[#202025] bg-[#141417] px-4 py-3 text-xs sm:text-[13px] leading-relaxed text-[#E3DFD6] flex gap-3 transition-all ${
                      blurRecall ? 'cursor-pointer hover:border-[#E5C185]/45' : ''
                    }`}
                  >
                    <span className="font-mono-label text-[11px] text-[#E5C185] shrink-0 mt-0.5">
                      0{i + 1}
                    </span>
                    <span className={hidden ? 'blur-sm select-none opacity-65 transition-all' : 'transition-all'}>
                      {point}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick Launchers */}
        <div className="no-print mt-6 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onJumpToExam}
            className="px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] transition-colors cursor-pointer"
          >
            Practice Exam ({deck.mcqs.length} Qs)
          </button>
          <button
            type="button"
            onClick={() => onJumpToMatch('paper')}
            className="px-4 py-2 rounded-lg border border-[#2A2A31] bg-[#161619] text-xs font-medium text-[#F4F1EA] hover:border-[#E5C185]/50 transition-colors cursor-pointer"
          >
            Exam-Paper Matching Sheet
          </button>
          <button
            type="button"
            onClick={() => onJumpToMatch('diagram')}
            className="px-4 py-2 rounded-lg border border-[#2A2A31] bg-[#161619] text-xs font-medium text-[#D8D3C8] hover:border-[#E5C185]/50 transition-colors cursor-pointer"
          >
            Line-Matching Diagram
          </button>
          <button
            type="button"
            onClick={onJumpToTimeline}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#2C2922] bg-[#171614] text-xs font-medium text-[#E5C185] hover:bg-[#1F1D18] transition-colors cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Story Timeline
          </button>
          <button
            type="button"
            onClick={onJumpToAnalysis}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#2A2A31] bg-[#161619] text-xs font-medium text-[#D8D3C8] hover:border-[#E5C185]/50 transition-colors cursor-pointer"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#E5C185]" />
            Deep Document Analysis
          </button>
        </div>
      </section>

      {/* Interactive Study Guide Strategy Toolbar */}
      <div className="no-print rounded-2xl border border-[#232327] bg-[#111113] p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[#25252C] bg-[#151518] p-1 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => setViewMode('structured')}
            className={`flex-1 lg:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              viewMode === 'structured'
                ? 'bg-[#E5C185] text-[#0B0B0C] font-semibold'
                : 'text-[#9B978E] hover:text-[#F4F1EA]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Structured Guide
          </button>
          <button
            type="button"
            onClick={() => setViewMode('cornell')}
            className={`flex-1 lg:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              viewMode === 'cornell'
                ? 'bg-[#E5C185] text-[#0B0B0C] font-semibold'
                : 'text-[#9B978E] hover:text-[#F4F1EA]'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            Cornell Notes
          </button>
          <button
            type="button"
            onClick={() => setViewMode('conceptmap')}
            className={`flex-1 lg:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              viewMode === 'conceptmap'
                ? 'bg-[#E5C185] text-[#0B0B0C] font-semibold'
                : 'text-[#9B978E] hover:text-[#F4F1EA]'
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            Concept Map
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {viewMode === 'structured' && (
            <div className="relative flex-1 sm:flex-initial sm:w-52">
              <Search className="w-3.5 h-3.5 text-[#7E7A72] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter terms & notes..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#25252C] bg-[#151518] text-xs text-[#F4F1EA] placeholder:text-[#6E6A63] focus:outline-none focus:border-[#E5C185]/60"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setBlurRecall((b) => !b);
              setRevealedKeys({});
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
              blurRecall
                ? 'border-[#E5C185] bg-[#1D1A13] text-[#E5C185]'
                : 'border-[#26262C] bg-[#151518] text-[#D8D3C8] hover:border-[#E5C185]/45'
            }`}
          >
            {blurRecall ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            Active Recall Blur: {blurRecall ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#26262C] bg-[#151518] text-xs text-[#D8D3C8] hover:border-[#E5C185]/45 transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Sheet
          </button>
        </div>
      </div>

      {/* VIEW 1: STRUCTURED EDITORIAL STUDY GUIDE */}
      {viewMode === 'structured' && (
        <div className="space-y-4">
          {filteredSections.length === 0 && (
            <div className="rounded-2xl border border-[#232327] bg-[#111113] p-8 text-center text-xs text-[#9B978E]">
              No study guide sections match “{searchQuery}”.
            </div>
          )}
          {filteredSections.map((sec, idx) => {
            const mastered = progress.masteredSectionIds.includes(sec.id);
            return (
              <article
                key={sec.id}
                className={`rounded-2xl border p-6 transition-colors ${
                  mastered
                    ? 'border-[#E5C185]/35 bg-[#121213]'
                    : 'border-[#232327] bg-[#111113]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono-label text-[11px] text-[#8E8A82]">
                        SECTION 0{idx + 1}
                      </span>
                      <span className="font-mono-label text-[10px] px-2 py-0.5 rounded bg-[#1B1B20] text-[#E5C185]">
                        {sec.tag}
                      </span>
                    </div>
                    <h3 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                      {sec.title}
                    </h3>
                  </div>

                  <div className="no-print flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onAskTutorAbout(
                          `Quiz me briefly and clarify the trickiest exam nuance in "${sec.title}".`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#25252C] bg-[#151518] text-xs text-[#A7A299] hover:text-[#E5C185] transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Ask Tutor
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSectionMastery(sec.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                        mastered
                          ? 'border-[#E5C185] bg-[#E5C185] text-[#0B0B0C]'
                          : 'border-[#2B2B32] bg-[#16161A] text-[#D8D3C8] hover:border-[#E5C185]/50'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {mastered ? 'Mastered' : 'Mark Studied'}
                    </button>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-[#C2BDB2] mb-4">{sec.summary}</p>

                {sec.bullets.length > 0 && (
                  <ul className="space-y-2 mb-5">
                    {sec.bullets.map((b, bIdx) => {
                      const bk = `b_${sec.id}_${bIdx}`;
                      const hidden = isHidden(bk);
                      return (
                        <li
                          key={bIdx}
                          onClick={() => toggleReveal(bk)}
                          className={`flex items-start gap-2.5 text-[13px] leading-relaxed text-[#E3DFD6] ${
                            blurRecall ? 'cursor-pointer' : ''
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-[#E5C185] mt-2 shrink-0" />
                          <span className={hidden ? 'blur-sm select-none opacity-60 transition-all' : 'transition-all'}>
                            {b}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {sec.subtopics && sec.subtopics.length > 0 && (
                  <div className="mb-5 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {sec.subtopics.map((st) => {
                      const sk = `st_${sec.id}_${st.id}`;
                      const hidden = isHidden(sk);
                      return (
                        <div
                          key={st.id}
                          onClick={() => toggleReveal(sk)}
                          className={`rounded-xl border border-[#202026] bg-[#141417] p-3.5 ${
                            blurRecall ? 'cursor-pointer hover:border-[#E5C185]/45' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-xs font-semibold text-[#F4F1EA]">{st.title}</span>
                            <span className="font-mono-label text-[10px] text-[#E5C185]">{st.tag}</span>
                          </div>
                          <p
                            className={`text-xs text-[#A9A49B] leading-relaxed ${
                              hidden ? 'blur-sm select-none opacity-60' : ''
                            }`}
                          >
                            {st.detail}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {sec.keyTerms.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-4 border-t border-[#1E1E22]">
                    {sec.keyTerms.map((kt) => {
                      const tk = `kt_${sec.id}_${kt.term}`;
                      const hidden = isHidden(tk);
                      return (
                        <div
                          key={kt.term}
                          onClick={() => toggleReveal(tk)}
                          className={`rounded-xl bg-[#151518] border border-[#222228] p-3.5 transition-colors ${
                            blurRecall ? 'cursor-pointer hover:border-[#E5C185]/50' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5 text-xs font-semibold text-[#E5C185] mb-1">
                            <span className="inline-flex items-center gap-1.5">
                              <BookOpen className="w-3.5 h-3.5" />
                              {kt.term}
                            </span>
                            {hidden && (
                              <span className="font-mono-label text-[9px] text-[#8E8A82]">
                                Tap to reveal
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-xs text-[#A9A49B] leading-relaxed transition-all ${
                              hidden ? 'blur-sm select-none opacity-55' : ''
                            }`}
                          >
                            {kt.definition}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* VIEW 2: CORNELL NOTES WORKSPACE */}
      {viewMode === 'cornell' && (
        <section className="rounded-2xl border border-[#232327] bg-[#111113] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#1E1E22] flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185]">
                Cornell Active-Recall Note System
              </span>
              <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                Cue Column &amp; Detailed Notes
              </h2>
            </div>
            <span className="text-xs text-[#8E8A82]">
              Turn on Active Recall Blur above to cover the right column while answering each cue.
            </span>
          </div>

          {/* Column headers */}
          <div className="hidden md:grid grid-cols-12 border-b border-[#1F1F24] bg-[#141417]">
            <div className="col-span-4 px-5 py-2.5 font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185] border-r border-[#1F1F24]">
              Cue Questions &amp; Prompts
            </div>
            <div className="col-span-8 px-5 py-2.5 font-mono-label text-[10px] uppercase tracking-widest text-[#9B978E]">
              Condensed Notes &amp; Mechanisms
            </div>
          </div>

          <div className="divide-y divide-[#1E1E22]">
            {cornellRows.map((row, idx) => {
              const ck = `cornell_${idx}`;
              const hidden = isHidden(ck);
              return (
                <div
                  key={idx}
                  onClick={() => toggleReveal(ck)}
                  className={`grid grid-cols-1 md:grid-cols-12 ${
                    blurRecall ? 'cursor-pointer hover:bg-[#151519]' : ''
                  }`}
                >
                  <div className="md:col-span-4 p-5 md:border-r border-[#1F1F24] bg-[#131316]/60">
                    <span className="font-mono-label text-[10px] text-[#7E7A72] block mb-1">
                      CUE 0{idx + 1}
                    </span>
                    <p className="text-sm font-medium text-[#E5C185] leading-snug">{row.cue}</p>
                  </div>
                  <div className="md:col-span-8 p-5">
                    <p
                      className={`text-sm text-[#DDD8CE] leading-relaxed transition-all ${
                        hidden ? 'blur-sm select-none opacity-55' : ''
                      }`}
                    >
                      {row.notes}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom Synthesis Summary Box */}
          <div className="p-5 sm:p-6 border-t border-[#24242A] bg-[#131316]">
            <div className="flex items-center justify-between gap-2 mb-2">
              <label
                htmlFor="cornell-summary"
                className="font-mono-label text-[11px] uppercase tracking-wider text-[#E5C185]"
              >
                Your Synthesis Summary (Saved Locally)
              </label>
              <span className="font-mono-label text-[10px] text-[#7E7A72]">
                Write 2–4 sentences in your own words to lock retention
              </span>
            </div>
            <textarea
              id="cornell-summary"
              rows={3}
              value={progress.cornellSummaryDraft ?? ''}
              onChange={(e) => onSaveCornellDraft(e.target.value)}
              placeholder="Summarize the core thesis, cause-and-effect relationships, and exam pitfalls from memory..."
              className="w-full rounded-xl border border-[#26262E] bg-[#0F0F12] px-4 py-3 text-sm text-[#F4F1EA] placeholder:text-[#66625B] focus:outline-none focus:border-[#E5C185]/65 resize-y"
            />
          </div>
        </section>
      )}

      {/* VIEW 3: INTERACTIVE CONCEPT MAP / KNOWLEDGE GRAPH */}
      {viewMode === 'conceptmap' && (
        <section className="rounded-2xl border border-[#232327] bg-[#111113] p-5 sm:p-7 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185]">
                Interactive Visual Concept Map
              </span>
              <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                Knowledge Architecture — {deck.title}
              </h2>
              <p className="text-xs text-[#9B978E] mt-0.5">
                Click any section pillar or concept node to inspect its definition, mechanisms, or quiz yourself.
              </p>
            </div>
          </div>

          {/* Central Hub -> Section Branches -> Key Term Leaves */}
          <div className="rounded-2xl border border-[#202026] bg-[#0E0E10] p-5 sm:p-6 space-y-6">
            {/* Central Root Node */}
            <div className="flex flex-col items-center">
              <div className="rounded-2xl border border-[#E5C185]/60 bg-[#1B1813] px-6 py-3.5 text-center shadow-lg max-w-md">
                <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185]">
                  {deck.subject} · Root Thesis
                </span>
                <div className="font-editorial text-xl sm:text-2xl font-semibold text-[#F4F1EA] mt-0.5">
                  {deck.title}
                </div>
              </div>
              <div className="w-px h-6 bg-[#E5C185]/40" />
              <div className="w-3/4 max-w-2xl h-px bg-gradient-to-r from-transparent via-[#E5C185]/40 to-transparent" />
            </div>

            {/* Section Branches Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {deck.studyGuide.map((sec, idx) => {
                const mastered = progress.masteredSectionIds.includes(sec.id);
                const isSelected = selectedMapNode?.title === sec.title;
                return (
                  <div
                    key={sec.id}
                    className="rounded-xl border border-[#24242B] bg-[#131317] p-4 flex flex-col gap-3"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedMapNode({
                          kind: 'section',
                          title: sec.title,
                          tag: sec.tag,
                          body: sec.summary,
                          bullets: sec.bullets,
                        })
                      }
                      className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[#E5C185] bg-[#1C1A14]'
                          : mastered
                            ? 'border-[#6CD4A0]/40 bg-[#131B17] hover:border-[#E5C185]/60'
                            : 'border-[#292932] bg-[#17171C] hover:border-[#E5C185]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-mono-label text-[10px] text-[#E5C185]">
                          NODE 0{idx + 1} · {sec.tag}
                        </span>
                        {mastered && <Check className="w-3.5 h-3.5 text-[#6CD4A0]" />}
                      </div>
                      <div className="text-sm font-semibold text-[#F4F1EA]">{sec.title}</div>
                    </button>

                    {/* Connected Term Leaf Nodes */}
                    <div className="pl-3 border-l border-[#2B2923] space-y-2">
                      {sec.keyTerms.map((kt) => {
                        const leafActive = selectedMapNode?.title === kt.term;
                        return (
                          <button
                            key={kt.term}
                            type="button"
                            onClick={() =>
                              setSelectedMapNode({
                                kind: 'term',
                                title: kt.term,
                                tag: sec.title,
                                body: kt.definition,
                              })
                            }
                            className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-all cursor-pointer ${
                              leafActive
                                ? 'border-[#E5C185] bg-[#1D1B15] text-[#E5C185]'
                                : 'border-[#23232A] bg-[#151519] text-[#D8D3C8] hover:border-[#E5C185]/50'
                            }`}
                          >
                            {kt.term}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Node Detail Inspector */}
          {selectedMapNode && (
            <div className="rounded-xl border border-[#E5C185]/45 bg-[#171613] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
                <div>
                  <span className="font-mono-label text-[10px] uppercase tracking-wider text-[#E5C185]">
                    {selectedMapNode.kind === 'section' ? 'Section Node' : 'Key Term'} ·{' '}
                    {selectedMapNode.tag}
                  </span>
                  <h3 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                    {selectedMapNode.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onAskTutorAbout(
                      `Explain "${selectedMapNode.title}" and how it connects to the rest of ${deck.title}.`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Deep-Dive with Tutor
                </button>
              </div>
              <p className="text-sm text-[#D8D3C8] leading-relaxed">{selectedMapNode.body}</p>
              {selectedMapNode.bullets && selectedMapNode.bullets.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {selectedMapNode.bullets.map((b, i) => (
                    <li key={i} className="text-xs text-[#B5B0A6] flex items-start gap-2">
                      <span className="w-1 h-1 rounded-full bg-[#E5C185] mt-1.5 shrink-0" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
