import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Eye,
  EyeOff,
  Film,
  History,
  Lightbulb,
  List,
  Loader2,
  MessageSquare,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type {
  DeckProgress,
  StoryTimelineBeat,
  StoryTimelineStyle,
  StoryTimelineVocabSpotlight,
  StudyDeck,
} from '../types/study';

interface StoryTimelineViewProps {
  deck: StudyDeck;
  progress: DeckProgress;
  isGenerating: boolean;
  onGenerateTimeline: (style: StoryTimelineStyle, customTheme?: string) => Promise<void>;
  onCompleteBeat: (beatId: string) => void;
  onAskTutorAbout: (prompt: string) => void;
}

const STYLE_OPTIONS: Array<{
  id: StoryTimelineStyle;
  label: string;
  desc: string;
  Icon: typeof Sparkles;
}> = [
  {
    id: 'analogy',
    label: 'Real-World Analogy',
    desc: 'Maps every term to a vivid everyday metaphor',
    Icon: Lightbulb,
  },
  {
    id: 'journey',
    label: 'Step-by-Step Journey',
    desc: 'Follows one traveler through the whole process',
    Icon: Compass,
  },
  {
    id: 'narrative',
    label: 'Cinema Story',
    desc: 'Dramatic multi-act plot with stakes & turning points',
    Icon: Film,
  },
  {
    id: 'historical',
    label: 'Chronicle / Case Study',
    desc: 'Cause-and-effect timeline of events & outcomes',
    Icon: History,
  },
];

const THEME_CHIPS = [
  'Cyberpunk Metropolis',
  'High-Stakes Heist',
  'Kitchen & Michelin Chef',
  'Space Station Mission',
  'Championship Sports Playbook',
  'Medieval Kingdom',
];

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface HighlightedTextProps {
  text: string;
  spotlights: StoryTimelineVocabSpotlight[];
  activeTerm: string | null;
  blurVocab: boolean;
  revealedTerms: Record<string, boolean>;
  onSelectSpotlight: (spot: StoryTimelineVocabSpotlight) => void;
}

function HighlightedNarrative({
  text,
  spotlights,
  activeTerm,
  blurVocab,
  revealedTerms,
  onSelectSpotlight,
}: HighlightedTextProps) {
  const segments = useMemo(() => {
    if (spotlights.length === 0) return [{ text, spotlight: null as StoryTimelineVocabSpotlight | null }];
    const sorted = [...spotlights].sort((a, b) => b.term.length - a.term.length);
    const pattern = new RegExp(`(${sorted.map((s) => escapeRegex(s.term)).join('|')})`, 'gi');
    const parts = text.split(pattern);
    return parts.map((part) => {
      const matched = sorted.find((s) => s.term.toLowerCase() === part.toLowerCase()) ?? null;
      return { text: part, spotlight: matched };
    });
  }, [text, spotlights]);

  return (
    <p className="text-[15px] sm:text-base leading-[1.8] text-[#E6E2D9]">
      {segments.map((seg, idx) => {
        if (!seg.spotlight) return <span key={idx}>{seg.text}</span>;
        const spot = seg.spotlight;
        const isActive = activeTerm?.toLowerCase() === spot.term.toLowerCase();
        const isMasked = blurVocab && !revealedTerms[spot.term.toLowerCase()];

        return (
          <button
            key={idx}
            type="button"
            onClick={() => onSelectSpotlight(spot)}
            className={`inline-flex items-center mx-0.5 px-1.5 py-0.5 rounded-md border text-[14px] sm:text-[15px] font-medium align-baseline transition-all cursor-pointer ${
              isActive
                ? 'border-[#E5C185] bg-[#E5C185] text-[#0B0B0C]'
                : 'border-[#E5C185]/45 bg-[#1D1A13] text-[#E5C185] hover:border-[#E5C185] hover:bg-[#262218]'
            }`}
          >
            <span className={isMasked ? 'blur-[5px] select-none' : ''}>{seg.text}</span>
          </button>
        );
      })}
    </p>
  );
}

export function StoryTimelineView({
  deck,
  progress,
  isGenerating,
  onGenerateTimeline,
  onCompleteBeat,
  onAskTutorAbout,
}: StoryTimelineViewProps) {
  const timeline = deck.storyTimeline;
  const [style, setStyle] = useState<StoryTimelineStyle>(timeline?.style ?? 'analogy');
  const [customTheme, setCustomTheme] = useState(timeline?.customTheme ?? '');
  const [showRemixer, setShowRemixer] = useState(!timeline);
  const [layoutMode, setLayoutMode] = useState<'focus' | 'full'>('focus');
  const [activeBeatIdx, setActiveBeatIdx] = useState(0);
  const [blurVocab, setBlurVocab] = useState(false);
  const [revealedTerms, setRevealedTerms] = useState<Record<string, boolean>>({});
  const [selectedSpot, setSelectedSpot] = useState<StoryTimelineVocabSpotlight | null>(null);
  const [checkpointAnswers, setCheckpointAnswers] = useState<Record<string, number>>({});

  const completedBeats = progress.completedTimelineBeats ?? [];

  useEffect(() => {
    setActiveBeatIdx(0);
    setRevealedTerms({});
    setCheckpointAnswers({});
    if (timeline) {
      setStyle(timeline.style);
      setCustomTheme(timeline.customTheme ?? '');
      setSelectedSpot(timeline.beats[0]?.vocabSpotlights[0] ?? null);
      setShowRemixer(false);
    } else {
      setSelectedSpot(null);
      setShowRemixer(true);
    }
  }, [deck.id, timeline]);

  const beats = timeline?.beats ?? [];
  const safeIdx = Math.min(activeBeatIdx, Math.max(0, beats.length - 1));
  const activeBeat = beats[safeIdx];

  useEffect(() => {
    if (activeBeat && layoutMode === 'focus') {
      setSelectedSpot(activeBeat.vocabSpotlights[0] ?? null);
    }
  }, [safeIdx, activeBeat?.id, layoutMode]);

  const allStoryVocab = useMemo(() => {
    const list: Array<{ spot: StoryTimelineVocabSpotlight; beatIdx: number; beatTitle: string }> = [];
    const seen = new Set<string>();
    beats.forEach((b, idx) => {
      b.vocabSpotlights.forEach((spot) => {
        const key = spot.term.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          list.push({ spot, beatIdx: idx, beatTitle: b.timeLabel });
        }
      });
    });
    return list;
  }, [beats]);

  const handleSelectSpotlight = (spot: StoryTimelineVocabSpotlight) => {
    setSelectedSpot(spot);
    setRevealedTerms((prev) => ({ ...prev, [spot.term.toLowerCase()]: true }));
  };

  const handleAnswerCheckpoint = (beat: StoryTimelineBeat, optionIdx: number) => {
    setCheckpointAnswers((prev) => ({ ...prev, [beat.id]: optionIdx }));
    if (beat.checkpoint && optionIdx === beat.checkpoint.correctIndex) {
      onCompleteBeat(beat.id);
    }
  };

  const handleTriggerGenerate = async () => {
    await onGenerateTimeline(style, customTheme.trim() || undefined);
  };

  return (
    <div className="space-y-6">
      {/* Hero Story Header & AI World Remixer */}
      <section className="rounded-2xl border border-[#232327] bg-[#111113] p-5 sm:p-7 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono-label text-[11px] uppercase tracking-wider px-2.5 py-1 rounded-md bg-[#1B1914] border border-[#E5C185]/35 text-[#E5C185]">
                AI Story Timeline · Contextual Vocab
              </span>
              {timeline && (
                <span className="font-mono-label text-[11px] px-2.5 py-1 rounded-md bg-[#17171C] border border-[#26262F] text-[#B8B3A9] capitalize">
                  {timeline.customTheme ? `Theme: ${timeline.customTheme}` : `Style: ${timeline.style}`}
                </span>
              )}
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F4F1EA] leading-tight">
              {timeline ? timeline.title : `Turn ${deck.title} Into an Interactive Story`}
            </h1>
            <p className="text-xs sm:text-sm text-[#A8A39A] leading-relaxed max-w-3xl">
              {timeline
                ? timeline.premise
                : 'Let AI weave every difficult vocabulary term from your lesson into an unforgettable chronological story timeline with clickable definitions, story roles, and chapter checkpoints.'}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {timeline && (
              <button
                type="button"
                onClick={() => setShowRemixer((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  showRemixer
                    ? 'border-[#E5C185] bg-[#1B1914] text-[#E5C185]'
                    : 'border-[#2A2A32] bg-[#16161A] text-[#E5E1D8] hover:border-[#E5C185]/60'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5 text-[#E5C185]" />
                {showRemixer ? 'Hide Remixer' : 'Remix Story World'}
              </button>
            )}
          </div>
        </div>

        {/* Story Style & Custom Theme Studio */}
        {showRemixer && (
          <div className="rounded-xl border border-[#282722] bg-[#141416] p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {STYLE_OPTIONS.map(({ id, label, desc, Icon }) => {
                const active = style === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setStyle(id)}
                    className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                      active
                        ? 'border-[#E5C185] bg-[#1C1913]'
                        : 'border-[#24242B] bg-[#111114] hover:border-[#3A3842]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 mb-2 ${active ? 'text-[#E5C185]' : 'text-[#8E8A82]'}`} />
                    <div className="text-xs font-semibold text-[#F4F1EA]">{label}</div>
                    <p className="text-[11px] text-[#8E8A82] mt-0.5 leading-snug">{desc}</p>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="story-theme-input"
                className="block font-mono-label text-[10px] uppercase tracking-wider text-[#9B978E]"
              >
                Optional Custom World / Theme (make vocab unforgettable in any setting you love)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="story-theme-input"
                  type="text"
                  value={customTheme}
                  onChange={(e) => setCustomTheme(e.target.value)}
                  placeholder="e.g., Sci-fi starship crew, Detective noir mystery, Basketball championship..."
                  className="flex-1 rounded-xl border border-[#282830] bg-[#0E0E11] px-3.5 py-2.5 text-xs sm:text-sm text-[#F4F1EA] placeholder:text-[#66625B] focus:outline-none focus:border-[#E5C185]/70"
                />
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={handleTriggerGenerate}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] disabled:opacity-55 transition-colors shrink-0 cursor-pointer"
                >
                  {isGenerating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {isGenerating
                    ? 'Weaving Story Timeline...'
                    : timeline
                      ? 'Regenerate Story Timeline'
                      : 'Generate AI Story Timeline'}
                </button>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                <span className="font-mono-label text-[10px] text-[#7E7A72] mr-1">Quick worlds:</span>
                {THEME_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setCustomTheme(chip)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] transition-colors cursor-pointer ${
                      customTheme === chip
                        ? 'border-[#E5C185]/70 bg-[#1B1914] text-[#E5C185]'
                        : 'border-[#23232A] bg-[#121215] text-[#9B978E] hover:text-[#F4F1EA]'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Interactive Story Timeline Stage */}
      {timeline && beats.length > 0 && (
        <>
          {/* Controls + Interactive Horizontal Timeline Track */}
          <section className="rounded-2xl border border-[#232327] bg-[#111113] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-xl border border-[#25252C] bg-[#151518] p-1">
                <button
                  type="button"
                  onClick={() => setLayoutMode('focus')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    layoutMode === 'focus'
                      ? 'bg-[#E5C185] text-[#0B0B0C] font-semibold'
                      : 'text-[#9B978E] hover:text-[#F4F1EA]'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  Chapter-by-Chapter
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('full')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    layoutMode === 'full'
                      ? 'bg-[#E5C185] text-[#0B0B0C] font-semibold'
                      : 'text-[#9B978E] hover:text-[#F4F1EA]'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  Full Timeline Spine
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setBlurVocab((b) => !b);
                    setRevealedTerms({});
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                    blurVocab
                      ? 'border-[#E5C185] bg-[#1D1A13] text-[#E5C185]'
                      : 'border-[#26262C] bg-[#151518] text-[#D8D3C8] hover:border-[#E5C185]/45'
                  }`}
                >
                  {blurVocab ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  Vocab Recall Mask: {blurVocab ? 'ON' : 'OFF'}
                </button>
                <span className="font-mono-label text-xs px-3 py-1.5 rounded-lg bg-[#151518] border border-[#24242A] text-[#A8A39A]">
                  <span className="text-[#E5C185]">
                    {beats.filter((b) => completedBeats.includes(b.id)).length}
                  </span>
                  /{beats.length} Acts Mastered
                </span>
              </div>
            </div>

            {/* Interactive Horizontal Timeline Rail */}
            <div className="relative pt-2 pb-1 overflow-x-auto">
              <div className="min-w-[540px] relative flex items-start justify-between gap-2 px-2">
                <div
                  className="absolute top-[18px] left-6 right-6 h-[2px] bg-[#24242A]"
                  aria-hidden="true"
                />
                <div
                  className="absolute top-[18px] left-6 h-[2px] bg-[#E5C185] transition-all duration-500"
                  style={{
                    width:
                      beats.length > 1
                        ? `calc(${(safeIdx / (beats.length - 1)) * 100}% - 24px)`
                        : '0%',
                  }}
                  aria-hidden="true"
                />
                {beats.map((b, idx) => {
                  const isActive = layoutMode === 'focus' && idx === safeIdx;
                  const isDone = completedBeats.includes(b.id);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setLayoutMode('focus');
                        setActiveBeatIdx(idx);
                      }}
                      className="relative z-10 flex flex-col items-center text-center group flex-1 min-w-[96px] cursor-pointer"
                    >
                      <span
                        className={`w-9 h-9 rounded-full border-2 font-mono-label text-xs font-semibold flex items-center justify-center transition-all ${
                          isActive
                            ? 'border-[#E5C185] bg-[#E5C185] text-[#0B0B0C] scale-105 shadow-[0_0_18px_rgba(229,193,133,0.35)]'
                            : isDone
                              ? 'border-[#6CD4A0] bg-[#122019] text-[#6CD4A0]'
                              : 'border-[#32323A] bg-[#141417] text-[#9B978E] group-hover:border-[#E5C185]/60'
                        }`}
                      >
                        {isDone && !isActive ? <Check className="w-4 h-4" /> : `0${idx + 1}`}
                      </span>
                      <span
                        className={`mt-2 font-mono-label text-[10px] uppercase tracking-wider line-clamp-1 ${
                          isActive ? 'text-[#E5C185]' : 'text-[#8E8A82]'
                        }`}
                      >
                        {b.timeLabel}
                      </span>
                      <span
                        className={`mt-0.5 text-[11px] font-medium line-clamp-1 max-w-[130px] ${
                          isActive ? 'text-[#F4F1EA]' : 'text-[#A8A39A]'
                        }`}
                      >
                        {b.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* FOCUS CHAPTER MODE (Left: Interactive Story Beat, Right: Live Vocab Spotlight Decoder) */}
          {layoutMode === 'focus' && activeBeat && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Story Chapter Card */}
              <article className="lg:col-span-7 rounded-2xl border border-[#232327] bg-[#111113] p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-label text-[11px] uppercase tracking-widest text-[#E5C185]">
                    {activeBeat.timeLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => onCompleteBeat(activeBeat.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-[11px] font-medium transition-all cursor-pointer ${
                      completedBeats.includes(activeBeat.id)
                        ? 'border-[#6CD4A0]/60 bg-[#132018] text-[#6CD4A0]'
                        : 'border-[#282830] bg-[#151519] text-[#A8A39A] hover:border-[#E5C185]/50'
                    }`}
                  >
                    <Check className="w-3 h-3" />
                    {completedBeats.includes(activeBeat.id) ? 'Chapter Mastered' : 'Mark Read'}
                  </button>
                </div>

                <div>
                  <h2 className="font-editorial text-3xl font-semibold text-[#F4F1EA] leading-tight">
                    {activeBeat.title}
                  </h2>
                  <p className="text-xs text-[#9B978E] italic mt-1.5">{activeBeat.setting}</p>
                </div>

                {/* Story Narrative with Clickable Highlighted Vocab */}
                <div className="rounded-xl border border-[#252420] bg-[#141416] p-5">
                  <div className="font-mono-label text-[10px] uppercase tracking-wider text-[#8E8A82] mb-2.5">
                    {blurVocab
                      ? 'Guess each masked vocabulary word from story context, then tap to reveal'
                      : 'Tap any highlighted vocabulary term to decode its story role & definition'}
                  </div>
                  <HighlightedNarrative
                    text={activeBeat.narrative}
                    spotlights={activeBeat.vocabSpotlights}
                    activeTerm={selectedSpot?.term ?? null}
                    blurVocab={blurVocab}
                    revealedTerms={revealedTerms}
                    onSelectSpotlight={handleSelectSpotlight}
                  />
                </div>

                {/* Exam Takeaway Bridge */}
                <div className="rounded-xl border border-[#29261E] bg-[#171511] px-4 py-3 flex items-start gap-2.5">
                  <BookOpen className="w-4 h-4 text-[#E5C185] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-mono-label text-[10px] uppercase tracking-wider text-[#E5C185] block">
                      Exam Bridge
                    </span>
                    <p className="text-xs sm:text-[13px] text-[#E3DFD6] leading-relaxed mt-0.5">
                      {activeBeat.takeaway}
                    </p>
                  </div>
                </div>

                {/* Inline Mini Story-Context Checkpoint */}
                {activeBeat.checkpoint && (
                  <div className="rounded-xl border border-[#24242B] bg-[#131317] p-4 sm:p-5 space-y-3">
                    <div className="font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185]">
                      Chapter Vocab Checkpoint
                    </div>
                    <p className="text-sm font-medium text-[#F4F1EA] leading-snug">
                      {activeBeat.checkpoint.question}
                    </p>
                    <div className="space-y-2">
                      {activeBeat.checkpoint.options.map((opt, oIdx) => {
                        const picked = checkpointAnswers[activeBeat.id];
                        const answered = picked !== undefined;
                        const isRight = oIdx === activeBeat.checkpoint!.correctIndex;
                        let cls =
                          'border-[#26262E] bg-[#16161B] text-[#DDD8CE] hover:border-[#E5C185]/55';
                        if (answered) {
                          if (isRight) {
                            cls = 'border-[#6CD4A0]/70 bg-[#121E17] text-[#6CD4A0]';
                          } else if (picked === oIdx) {
                            cls = 'border-[#E57A6B]/70 bg-[#201414] text-[#E57A6B]';
                          } else {
                            cls = 'border-[#1E1E24] bg-[#121215] text-[#6E6A63]';
                          }
                        }
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() => handleAnswerCheckpoint(activeBeat, oIdx)}
                            className={`w-full text-left rounded-xl border px-3.5 py-2.5 text-xs sm:text-[13px] transition-all cursor-pointer ${cls}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {checkpointAnswers[activeBeat.id] !== undefined && (
                      <p className="text-xs text-[#C7C2B8] leading-relaxed pt-1">
                        {activeBeat.checkpoint.feedback}
                      </p>
                    )}
                  </div>
                )}

                {/* Prev / Next Act Navigation */}
                <div className="pt-3 border-t border-[#1E1E22] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={safeIdx === 0}
                    onClick={() => setActiveBeatIdx((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#26262C] bg-[#151518] text-xs font-medium text-[#E5E1D8] hover:border-[#3A3942] disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Previous Act
                  </button>
                  <span className="font-mono-label text-[11px] text-[#8E8A82]">
                    Act {safeIdx + 1} of {beats.length}
                  </span>
                  <button
                    type="button"
                    disabled={safeIdx >= beats.length - 1}
                    onClick={() => {
                      onCompleteBeat(activeBeat.id);
                      setActiveBeatIdx((i) => Math.min(beats.length - 1, i + 1));
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] disabled:opacity-35 cursor-pointer"
                  >
                    Next Act
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>

              {/* Right Column: Dual-Coded Vocab Spotlight Decoder */}
              <aside className="lg:col-span-5 space-y-4">
                <section className="rounded-2xl border border-[#232327] bg-[#111113] p-5 sm:p-6 space-y-4">
                  <div>
                    <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185]">
                      Vocab Spotlight Decoder
                    </span>
                    <h3 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                      Terms Featured in This Act
                    </h3>
                  </div>

                  {/* Term pills for this beat */}
                  <div className="flex flex-wrap gap-2">
                    {activeBeat.vocabSpotlights.map((spot) => {
                      const active = selectedSpot?.term.toLowerCase() === spot.term.toLowerCase();
                      return (
                        <button
                          key={spot.term}
                          type="button"
                          onClick={() => handleSelectSpotlight(spot)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                            active
                              ? 'border-[#E5C185] bg-[#E5C185] text-[#0B0B0C] font-semibold'
                              : 'border-[#272730] bg-[#151519] text-[#E3DFD6] hover:border-[#E5C185]/60'
                          }`}
                        >
                          {spot.term}
                        </button>
                      );
                    })}
                  </div>

                  {selectedSpot && (
                    <div className="rounded-xl border border-[#E5C185]/40 bg-[#171511] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-editorial text-2xl font-semibold text-[#E5C185]">
                          {selectedSpot.term}
                        </h4>
                        <button
                          type="button"
                          onClick={() =>
                            onAskTutorAbout(
                              `Give me two more memorable real-world analogies and an exam memory hook for the vocabulary term "${selectedSpot.term}" (${selectedSpot.definition}).`
                            )
                          }
                          className="inline-flex items-center gap-1 text-[11px] text-[#B5B0A6] hover:text-[#E5C185] cursor-pointer"
                        >
                          <MessageSquare className="w-3 h-3" />
                          More Analogies
                        </button>
                      </div>

                      <div className="rounded-lg border border-[#29261E] bg-[#12110F] p-3">
                        <span className="font-mono-label text-[10px] uppercase tracking-wider text-[#E5C185] block mb-1">
                          Role in the Story
                        </span>
                        <p className="text-xs sm:text-[13px] text-[#F4F1EA] leading-relaxed">
                          {selectedSpot.storyRole}
                        </p>
                      </div>

                      <div className="rounded-lg border border-[#23232A] bg-[#131316] p-3">
                        <span className="font-mono-label text-[10px] uppercase tracking-wider text-[#9B978E] block mb-1">
                          Exact Academic Definition
                        </span>
                        <p className="text-xs sm:text-[13px] text-[#D8D3C8] leading-relaxed">
                          {selectedSpot.definition}
                        </p>
                      </div>
                    </div>
                  )}
                </section>

                {/* Full Story Cast / Vocabulary Index */}
                <section className="rounded-2xl border border-[#232327] bg-[#111113] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#9B978E]">
                      Story Vocab Cast ({allStoryVocab.length} Terms)
                    </span>
                    <span className="font-mono-label text-[10px] text-[#7E7A72]">
                      Tap to jump to chapter
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                    {allStoryVocab.map(({ spot, beatIdx, beatTitle }) => (
                      <button
                        key={spot.term}
                        type="button"
                        onClick={() => {
                          setActiveBeatIdx(beatIdx);
                          handleSelectSpotlight(spot);
                        }}
                        className={`w-full text-left rounded-lg border px-3 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          selectedSpot?.term === spot.term
                            ? 'border-[#E5C185]/60 bg-[#1B1914] text-[#F4F1EA]'
                            : 'border-[#202026] bg-[#141417] text-[#C8C3B9] hover:border-[#34343E]'
                        }`}
                      >
                        <span className="text-xs font-medium truncate">{spot.term}</span>
                        <span className="font-mono-label text-[10px] text-[#8E8A82] shrink-0">
                          {beatTitle}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              </aside>
            </div>
          )}

          {/* FULL VERTICAL TIMELINE SPINE VIEW */}
          {layoutMode === 'full' && (
            <section className="relative pl-6 sm:pl-10 space-y-5">
              <div
                className="absolute left-2.5 sm:left-4 top-3 bottom-3 w-[2px] bg-gradient-to-b from-[#E5C185] via-[#3A352A] to-[#232329]"
                aria-hidden="true"
              />
              {beats.map((beat, idx) => {
                const isDone = completedBeats.includes(beat.id);
                return (
                  <article
                    key={beat.id}
                    className="relative rounded-2xl border border-[#232327] bg-[#111113] p-5 sm:p-6 space-y-4"
                  >
                    <span
                      className={`absolute -left-[25px] sm:-left-[35px] top-6 w-6 h-6 rounded-full border-2 font-mono-label text-[10px] font-semibold flex items-center justify-center ${
                        isDone
                          ? 'border-[#6CD4A0] bg-[#122019] text-[#6CD4A0]'
                          : 'border-[#E5C185] bg-[#0B0B0C] text-[#E5C185]'
                      }`}
                    >
                      {idx + 1}
                    </span>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185]">
                          {beat.timeLabel}
                        </span>
                        <h3 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                          {beat.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveBeatIdx(idx);
                          setLayoutMode('focus');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#2A2A32] bg-[#16161A] text-xs text-[#E5C185] hover:border-[#E5C185] cursor-pointer"
                      >
                        Open Interactive Act
                      </button>
                    </div>

                    <HighlightedNarrative
                      text={beat.narrative}
                      spotlights={beat.vocabSpotlights}
                      activeTerm={selectedSpot?.term ?? null}
                      blurVocab={blurVocab}
                      revealedTerms={revealedTerms}
                      onSelectSpotlight={handleSelectSpotlight}
                    />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-2">
                      {beat.vocabSpotlights.map((spot) => (
                        <div
                          key={spot.term}
                          className="rounded-xl border border-[#252420] bg-[#151412] p-3.5 space-y-1"
                        >
                          <div className="text-xs font-semibold text-[#E5C185]">{spot.term}</div>
                          <p className="text-xs text-[#F4F1EA] leading-relaxed">{spot.storyRole}</p>
                          <p className="text-[11px] text-[#9B978E] leading-relaxed">
                            Definition: {spot.definition}
                          </p>
                        </div>
                      ))}
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </>
      )}
    </div>
  );
}
