import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, Loader2, RotateCw, Sparkles } from 'lucide-react';
import type { DeckProgress, StudyDeck } from '../types/study';

interface FlashcardsViewProps {
  deck: StudyDeck;
  progress: DeckProgress;
  onRateCard: (cardId: string, rating: 'again' | 'good' | 'mastered') => void;
  onGenerateMoreCards: () => Promise<void>;
  isGeneratingMore: boolean;
}

export function FlashcardsView({
  deck,
  progress,
  onRateCard,
  onGenerateMoreCards,
  isGeneratingMore,
}: FlashcardsViewProps) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const cards = deck.flashcards;
  const safeIndex = Math.min(index, Math.max(0, cards.length - 1));
  const card = cards[safeIndex];

  useEffect(() => {
    setFlipped(false);
    setShowHint(false);
  }, [safeIndex, deck.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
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
  }, [cards.length]);

  if (!card) {
    return (
      <div className="rounded-2xl border border-[#232327] bg-[#111113] p-8 text-center text-sm text-[#9B978E]">
        No flashcards generated for this deck yet.
      </div>
    );
  }

  const masteredCount = cards.filter(
    (c) => progress.flashcardRatings[c.id] === 'mastered' || progress.flashcardRatings[c.id] === 'good'
  ).length;
  const currentRating = progress.flashcardRatings[card.id];

  const rateAndAdvance = (rating: 'again' | 'good' | 'mastered') => {
    onRateCard(card.id, rating);
    if (safeIndex < cards.length - 1) {
      setIndex(safeIndex + 1);
    } else {
      setFlipped(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-mono-label text-[11px] uppercase tracking-wider text-[#E5C185]">
            Active Recall Deck
          </span>
          <h1 className="font-editorial text-3xl font-semibold text-[#F4F1EA]">
            Card {safeIndex + 1} of {cards.length}
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="font-mono-label text-xs px-3 py-1.5 rounded-lg bg-[#151518] border border-[#24242A] text-[#A8A39A]">
            <span className="text-[#E5C185]">{masteredCount}</span>/{cards.length} Retained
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

      {/* Progress bar */}
      <div className="h-1 rounded-full bg-[#1D1D22] overflow-hidden">
        <div
          className="h-full bg-[#E5C185] transition-all duration-300"
          style={{ width: `${((safeIndex + 1) / cards.length) * 100}%` }}
        />
      </div>

      {/* 3D Flip Card */}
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
              <span className="font-mono-label text-[11px] text-[#8E8A82]">{card.topicTag}</span>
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
    </div>
  );
}
