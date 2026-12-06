import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  Filter,
  Keyboard,
  Layers,
  Loader2,
  RotateCw,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import type { DeckProgress, StudyDeck } from '../types/study';

interface FlashcardsViewProps {
  deck: StudyDeck;
  progress: DeckProgress;
  onRateCard: (cardId: string, rating: 'again' | 'good' | 'mastered') => void;
  onGenerateMoreCards: () => Promise<void>;
  isGeneratingMore: boolean;
}

const STOP_WORDS = new Set([
  'the', 'and', 'that', 'with', 'from', 'into', 'this', 'they', 'them', 'have', 'been',
  'were', 'when', 'what', 'which', 'their', 'about', 'there', 'only', 'also', 'does',
  'than', 'then', 'over', 'such', 'most', 'some', 'each', 'more', 'very', 'through',
]);

function evaluateWriteIn(typed: string, canonical: string): {
  scorePct: number;
  matched: string[];
  missing: string[];
} {
  const extractKeywords = (s: string) =>
    Array.from(
      new Set(
        (s.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []).filter((w) => !STOP_WORDS.has(w))
      )
    );
  const targetKeys = extractKeywords(canonical);
  const userSet = new Set(extractKeywords(typed));
  if (targetKeys.length === 0) {
    return { scorePct: typed.trim() ? 100 : 0, matched: [], missing: [] };
  }
  const matched = targetKeys.filter((k) => userSet.has(k));
  const missing = targetKeys.filter((k) => !userSet.has(k));
  const scorePct = Math.round((matched.length / targetKeys.length) * 100);
  return { scorePct, matched, missing };
}

export function FlashcardsView({
  deck,
  progress,
  onRateCard,
  onGenerateMoreCards,
  isGeneratingMore,
}: FlashcardsViewProps) {
  const [mode, setMode] = useState<'flip' | 'write'>('flip');
  const [onlyHard, setOnlyHard] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [checkedWrite, setCheckedWrite] = useState<{
    scorePct: number;
    matched: string[];
    missing: string[];
  } | null>(null);

  const cards = useMemo(() => {
    const base = onlyHard
      ? deck.flashcards.filter((c) => progress.flashcardRatings[c.id] !== 'mastered')
      : deck.flashcards;
    if (shuffleSeed === 0) return base;
    const arr = [...base];
    let s = shuffleSeed * 9301 + 49297;
    for (let i = arr.length - 1; i > 0; i--) {
      s = (s * 1664525 + 1013904223) % 4294967296;
      const j = s % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, [deck.flashcards, onlyHard, progress.flashcardRatings, shuffleSeed]);

  const safeIndex = Math.min(index, Math.max(0, cards.length - 1));
  const card = cards[safeIndex];

  useEffect(() => {
    setFlipped(false);
    setShowHint(false);
    setTypedAnswer('');
    setCheckedWrite(null);
  }, [safeIndex, deck.id, mode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' && mode === 'flip') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === 'ArrowRight') {
        setIndex((i) => Math.min(cards.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cards.length, mode]);

  const masteredCount = deck.flashcards.filter(
    (c) => progress.flashcardRatings[c.id] === 'mastered' || progress.flashcardRatings[c.id] === 'good'
  ).length;

  const rateAndAdvance = (rating: 'again' | 'good' | 'mastered') => {
    if (!card) return;
    onRateCard(card.id, rating);
    setTypedAnswer('');
    setCheckedWrite(null);
    if (safeIndex < cards.length - 1) {
      setIndex(safeIndex + 1);
    } else {
      setFlipped(false);
    }
  };

  if (deck.flashcards.length === 0) {
    return (
      <div className="rounded-2xl border border-[#232327] bg-[#111113] p-8 text-center text-sm text-[#9B978E]">
        No flashcards generated for this deck yet.
      </div>
    );
  }

  const currentRating = card ? progress.flashcardRatings[card.id] : undefined;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono-label text-[11px] uppercase tracking-wider text-[#E5C185]">
            Active Recall Deck
          </span>
          <h1 className="font-editorial text-3xl font-semibold text-[#F4F1EA]">
            {cards.length > 0 ? `Card ${safeIndex + 1} of ${cards.length}` : 'All Cards Mastered'}
          </h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-mono-label text-xs px-3 py-1.5 rounded-lg bg-[#151518] border border-[#24242A] text-[#A8A39A]">
            <span className="text-[#E5C185]">{masteredCount}</span>/{deck.flashcards.length} Retained
          </span>
          <button
            type="button"
            disabled={isGeneratingMore}
            onClick={onGenerateMoreCards}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2C2922] bg-[#171614] text-xs text-[#E5C185] hover:bg-[#1F1D18] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {isGeneratingMore ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            +6 Cards
          </button>
        </div>
      </div>

      {/* Study Mode & Deck Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex rounded-xl border border-[#25252C] bg-[#141417] p-1">
          <button
            type="button"
            onClick={() => setMode('flip')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              mode === 'flip'
                ? 'bg-[#E5C185] text-[#0B0B0C] font-semibold'
                : 'text-[#9B978E] hover:text-[#F4F1EA]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            3D Flip
          </button>
          <button
            type="button"
            onClick={() => setMode('write')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              mode === 'write'
                ? 'bg-[#E5C185] text-[#0B0B0C] font-semibold'
                : 'text-[#9B978E] hover:text-[#F4F1EA]'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            Write-In Recall
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setOnlyHard((v) => !v);
              setIndex(0);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
              onlyHard
                ? 'border-[#E5C185]/70 bg-[#1B1914] text-[#E5C185]'
                : 'border-[#26262C] bg-[#151518] text-[#B8B3A9] hover:text-[#F4F1EA]'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            {onlyHard ? 'Unmastered Only' : 'All Cards'}
          </button>
          <button
            type="button"
            onClick={() => {
              setShuffleSeed((s) => s + 1);
              setIndex(0);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#26262C] bg-[#151518] text-xs text-[#D8D3C8] hover:border-[#E5C185]/45 transition-colors cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Shuffle
          </button>
        </div>
      </div>

      {!card ? (
        <div className="rounded-2xl border border-[#E5C185]/40 bg-[#141417] p-10 text-center space-y-3">
          <Check className="w-8 h-8 text-[#6CD4A0] mx-auto" />
          <p className="font-editorial text-2xl text-[#F4F1EA]">Every card in this filter is mastered.</p>
          <button
            type="button"
            onClick={() => setOnlyHard(false)}
            className="px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold cursor-pointer"
          >
            Review All {deck.flashcards.length} Cards
          </button>
        </div>
      ) : (
        <>
          {/* Progress bar */}
          <div className="h-1 rounded-full bg-[#1D1D22] overflow-hidden">
            <div
              className="h-full bg-[#E5C185] transition-all duration-300"
              style={{ width: `${((safeIndex + 1) / cards.length) * 100}%` }}
            />
          </div>

          {/* MODE 1: 3D FLIP CARD */}
          {mode === 'flip' && (
            <div className="perspective-1200">
              <div
                role="button"
                tabIndex={0}
                onClick={() => setFlipped((f) => !f)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setFlipped((f) => !f);
                }}
                className={`relative w-full min-h-[300px] sm:min-h-[340px] cursor-pointer transition-transform duration-500 preserve-3d ${
                  flipped ? 'rotate-y-180' : ''
                }`}
              >
                {/* Front */}
                <div className="absolute inset-0 backface-hidden rounded-2xl border border-[#27272E] bg-[#121215] p-6 sm:p-10 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-label text-[11px] px-2.5 py-1 rounded bg-[#1B1B20] text-[#9B978E]">
                      {card.topicTag}
                    </span>
                    {currentRating && (
                      <span className="font-mono-label text-[10px] uppercase text-[#E5C185]">
                        Last: {currentRating}
                      </span>
                    )}
                  </div>

                  <div className="text-center px-2">
                    <p className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F4F1EA] leading-snug">
                      {card.front}
                    </p>
                    {showHint && (
                      <p className="mt-4 text-xs text-[#E5C185]/90 italic">Hint: {card.hint}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#7E7A72]">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowHint((h) => !h);
                      }}
                      className="inline-flex items-center gap-1.5 text-[#9B978E] hover:text-[#E5C185] transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {showHint ? 'Hide Hint' : 'Show Hint'}
                    </button>
                    <span className="inline-flex items-center gap-1.5 font-mono-label text-[11px]">
                      <RotateCw className="w-3.5 h-3.5" />
                      Tap or Space to flip
                    </span>
                  </div>
                </div>

                {/* Back */}
                <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl border border-[#E5C185]/45 bg-[#161512] p-6 sm:p-10 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-label text-[11px] uppercase tracking-wider text-[#E5C185]">
                      Answer
                    </span>
                    <span className="font-mono-label text-[11px] text-[#8E8A82]">
                      {card.topicTag}
                    </span>
                  </div>

                  <div className="text-center px-2">
                    <p className="text-base sm:text-lg leading-relaxed text-[#F4F1EA]">{card.back}</p>
                  </div>

                  <div className="flex items-center justify-center text-[11px] font-mono-label text-[#9B978E]">
                    Rate your recall below to schedule next review
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE 2: WRITE-IN RECALL */}
          {mode === 'write' && (
            <section className="rounded-2xl border border-[#27272E] bg-[#121215] p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between">
                <span className="font-mono-label text-[11px] px-2.5 py-1 rounded bg-[#1B1B20] text-[#9B978E]">
                  {card.topicTag}
                </span>
                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  className="inline-flex items-center gap-1.5 text-xs text-[#9B978E] hover:text-[#E5C185] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {showHint ? 'Hide Hint' : 'Hint'}
                </button>
              </div>

              <div>
                <p className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F4F1EA] leading-snug">
                  {card.front}
                </p>
                {showHint && (
                  <p className="mt-2 text-xs text-[#E5C185]/90 italic">Hint: {card.hint}</p>
                )}
              </div>

              <textarea
                rows={3}
                value={typedAnswer}
                onChange={(e) => setTypedAnswer(e.target.value)}
                placeholder="Type the definition, mechanism, or key points from memory..."
                className="w-full rounded-xl border border-[#2A2A32] bg-[#0E0E11] px-4 py-3 text-sm text-[#F4F1EA] placeholder:text-[#66625B] focus:outline-none focus:border-[#E5C185]/65"
              />

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCheckedWrite(evaluateWriteIn(typedAnswer, card.back))}
                  className="px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] cursor-pointer"
                >
                  Check Recall
                </button>
              </div>

              {checkedWrite && (
                <div className="rounded-xl border border-[#2D2A22] bg-[#161512] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-label text-[11px] uppercase tracking-wider text-[#E5C185]">
                      Canonical Answer
                    </span>
                    <span
                      className={`font-mono-label text-xs px-2 py-0.5 rounded ${
                        checkedWrite.scorePct >= 65
                          ? 'bg-[#6CD4A0]/15 text-[#6CD4A0]'
                          : 'bg-[#E5C185]/15 text-[#E5C185]'
                      }`}
                    >
                      {checkedWrite.scorePct}% Keyword Match
                    </span>
                  </div>
                  <p className="text-sm text-[#F4F1EA] leading-relaxed">{card.back}</p>
                  {checkedWrite.missing.length > 0 && (
                    <div className="text-[11px] text-[#9B978E]">
                      Missed key terms:{' '}
                      <span className="text-[#E5C185]">
                        {checkedWrite.missing.slice(0, 7).join(', ')}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Rating & Navigation Controls */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safeIndex === 0}
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
                className="p-2.5 rounded-xl border border-[#24242A] bg-[#141417] text-[#E3DFD6] hover:border-[#3A3942] disabled:opacity-35 cursor-pointer"
                aria-label="Previous card"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={safeIndex >= cards.length - 1}
                onClick={() => setIndex((i) => Math.min(cards.length - 1, i + 1))}
                className="p-2.5 rounded-xl border border-[#24242A] bg-[#141417] text-[#E3DFD6] hover:border-[#3A3942] disabled:opacity-35 cursor-pointer"
                aria-label="Next card"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => rateAndAdvance('again')}
                className="px-4 py-2.5 rounded-xl border border-[#3E2525] bg-[#1A1313] text-xs font-medium text-[#E57A6B] hover:bg-[#231717] transition-colors cursor-pointer"
              >
                Hard
              </button>
              <button
                type="button"
                onClick={() => rateAndAdvance('good')}
                className="px-4 py-2.5 rounded-xl border border-[#2A2A31] bg-[#16161A] text-xs font-medium text-[#F4F1EA] hover:border-[#E5C185]/50 transition-colors cursor-pointer"
              >
                Good
              </button>
              <button
                type="button"
                onClick={() => rateAndAdvance('mastered')}
                className="px-4 py-2.5 rounded-xl border border-[#243B30] bg-[#131C18] text-xs font-medium text-[#6CD4A0] hover:bg-[#17251F] transition-colors cursor-pointer"
              >
                Mastered
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
