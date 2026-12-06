import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Clock,
  Flag,
  Loader2,
  MessageSquare,
  RotateCcw,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import type { DeckProgress, StudyDeck } from '../types/study';
import { MasteryOutline } from './MasteryOutline';

interface PracticeExamViewProps {
  deck: StudyDeck;
  progress: DeckProgress;
  onSelectAnswer: (questionId: string, optionIndex: number) => void;
  onToggleBookmark: (questionId: string) => void;
  onSetConfidence: (questionId: string, level: 'guess' | 'unsure' | 'confident') => void;
  onResetExam: () => void;
  onToggleSectionMastery: (sectionId: string) => void;
  onOpenFullGuide: () => void;
  onAskTutorAbout: (prompt: string) => void;
  onGenerateMoreMcqs: () => Promise<void>;
  isGeneratingMore: boolean;
}

const LETTERS = ['A', 'B', 'C', 'D'] as const;
type FilterMode = 'all' | 'bookmarked' | 'missed' | 'unanswered';

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function PracticeExamView({
  deck,
  progress,
  onSelectAnswer,
  onToggleBookmark,
  onSetConfidence,
  onResetExam,
  onToggleSectionMastery,
  onOpenFullGuide,
  onAskTutorAbout,
  onGenerateMoreMcqs,
  isGeneratingMore,
}: PracticeExamViewProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [examMode, setExamMode] = useState<'practice' | 'timed'>('practice');
  const [timedSubmitted, setTimedSubmitted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(() => Math.max(180, deck.mcqs.length * 75));
  const [filterMode, setFilterMode] = useState<FilterMode>('all');

  const bookmarks = progress.mcqBookmarks ?? [];
  const confidenceMap = progress.mcqConfidence ?? {};

  useEffect(() => {
    setSecondsLeft(Math.max(180, deck.mcqs.length * 75));
    setTimedSubmitted(false);
    setCurrentIndex(0);
  }, [deck.id, deck.mcqs.length]);

  useEffect(() => {
    if (examMode !== 'timed' || timedSubmitted) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimedSubmitted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [examMode, timedSubmitted]);

  const filteredMcqs = useMemo(() => {
    if (filterMode === 'bookmarked') {
      return deck.mcqs.filter((q) => bookmarks.includes(q.id));
    }
    if (filterMode === 'missed') {
      return deck.mcqs.filter(
        (q) => progress.mcqAnswers[q.id] !== undefined && progress.mcqAnswers[q.id] !== q.correctIndex
      );
    }
    if (filterMode === 'unanswered') {
      return deck.mcqs.filter((q) => progress.mcqAnswers[q.id] === undefined);
    }
    return deck.mcqs;
  }, [deck.mcqs, filterMode, bookmarks, progress.mcqAnswers]);

  const total = filteredMcqs.length;
  const safeIndex = Math.min(currentIndex, Math.max(0, total - 1));
  const currentQ = filteredMcqs[safeIndex];

  const answeredCount = deck.mcqs.filter((q) => progress.mcqAnswers[q.id] !== undefined).length;
  const correctCount = deck.mcqs.filter((q) => progress.mcqAnswers[q.id] === q.correctIndex).length;

  const topicBreakdown = useMemo(() => {
    const map: Record<string, { total: number; correct: number }> = {};
    deck.mcqs.forEach((q) => {
      const tag = q.topicTag || 'General';
      if (!map[tag]) map[tag] = { total: 0, correct: 0 };
      map[tag].total += 1;
      if (progress.mcqAnswers[q.id] === q.correctIndex) map[tag].correct += 1;
    });
    return Object.entries(map);
  }, [deck.mcqs, progress.mcqAnswers]);

  const overconfidentMisses = useMemo(
    () =>
      deck.mcqs.filter(
        (q) =>
          confidenceMap[q.id] === 'confident' &&
          progress.mcqAnswers[q.id] !== undefined &&
          progress.mcqAnswers[q.id] !== q.correctIndex
      ).length,
    [deck.mcqs, confidenceMap, progress.mcqAnswers]
  );

  const revealFeedback = examMode === 'practice' || timedSubmitted;

  if (deck.mcqs.length === 0) {
    return (
      <div className="rounded-2xl border border-[#232327] bg-[#111113] p-8 text-center">
        <p className="text-[#9B978E] text-sm">No multiple-choice questions in this deck yet.</p>
      </div>
    );
  }

  const chosen = currentQ ? progress.mcqAnswers[currentQ.id] : undefined;
  const hasAnswered = chosen !== undefined;
  const isCorrect = currentQ ? chosen === currentQ.correctIndex : false;
  const isBookmarked = currentQ ? bookmarks.includes(currentQ.id) : false;
  const currentConfidence = currentQ ? confidenceMap[currentQ.id] : undefined;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: MCQ Practice & Timed Exam Card */}
      <section className="lg:col-span-7 rounded-2xl border border-[#232327] bg-[#111113] p-5 sm:p-7 flex flex-col">
        {/* Mode & Filter Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-[#1E1E22]">
          <div className="inline-flex rounded-xl border border-[#25252C] bg-[#141417] p-1">
            <button
              type="button"
              onClick={() => {
                setExamMode('practice');
                setTimedSubmitted(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                examMode === 'practice'
                  ? 'bg-[#E5C185] text-[#0B0B0C] font-semibold'
                  : 'text-[#9B978E] hover:text-[#F4F1EA]'
              }`}
            >
              Practice Mode
            </button>
            <button
              type="button"
              onClick={() => {
                setExamMode('timed');
                setTimedSubmitted(false);
                setSecondsLeft(Math.max(180, deck.mcqs.length * 75));
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                examMode === 'timed'
                  ? 'bg-[#E5C185] text-[#0B0B0C] font-semibold'
                  : 'text-[#9B978E] hover:text-[#F4F1EA]'
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              Timed Exam
            </button>
          </div>

          <div className="flex items-center gap-2">
            {examMode === 'timed' && (
              <span
                className={`inline-flex items-center gap-1.5 font-mono-label text-xs px-2.5 py-1 rounded-lg border ${
                  secondsLeft < 60 && !timedSubmitted
                    ? 'border-[#E57A6B]/60 bg-[#211414] text-[#E57A6B]'
                    : 'border-[#2A2822] bg-[#171614] text-[#E5C185]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {formatSeconds(secondsLeft)}
              </span>
            )}
            {examMode === 'timed' && !timedSubmitted && (
              <button
                type="button"
                onClick={() => setTimedSubmitted(true)}
                className="px-3 py-1.5 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] cursor-pointer"
              >
                Submit Exam ({answeredCount}/{deck.mcqs.length})
              </button>
            )}
          </div>
        </div>

        {/* Timed Exam Score Report Card */}
        {examMode === 'timed' && timedSubmitted && (
          <div className="mb-5 rounded-xl border border-[#E5C185]/45 bg-[#171613] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono-label text-[10px] uppercase tracking-wider text-[#E5C185]">
                  Timed Exam Report Card
                </span>
                <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                  {correctCount} / {deck.mcqs.length} Correct ({" "}
                  {Math.round((correctCount / deck.mcqs.length) * 100)}%)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  onResetExam();
                  setTimedSubmitted(false);
                  setSecondsLeft(Math.max(180, deck.mcqs.length * 75));
                  setCurrentIndex(0);
                }}
                className="px-3 py-1.5 rounded-lg border border-[#343026] bg-[#141417] text-xs text-[#E5C185] cursor-pointer"
              >
                Retake Timed Exam
              </button>
            </div>

            {overconfidentMisses > 0 && (
              <p className="text-xs text-[#E57A6B]">
                Calibration alert: {overconfidentMisses} missed{' '}
                {overconfidentMisses === 1 ? 'question was' : 'questions were'} tagged “Confident” — review those explanations closely.
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {topicBreakdown.map(([tag, stat]) => {
                const pct = Math.round((stat.correct / stat.total) * 100);
                return (
                  <div
                    key={tag}
                    className="rounded-lg border border-[#262520] bg-[#121214] px-3 py-2"
                  >
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="text-[#D8D3C8] truncate">{tag}</span>
                      <span className="font-mono-label text-[#E5C185]">
                        {stat.correct}/{stat.total} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1 rounded-full bg-[#222227] overflow-hidden">
                      <div
                        className={`h-full ${pct >= 75 ? 'bg-[#6CD4A0]' : 'bg-[#E5C185]'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Filter Pills */}
        <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {([
              { id: 'all', label: `All (${deck.mcqs.length})` },
              { id: 'bookmarked', label: `Flagged (${bookmarks.length})` },
              {
                id: 'missed',
                label: `Missed (${deck.mcqs.filter((q) => progress.mcqAnswers[q.id] !== undefined && progress.mcqAnswers[q.id] !== q.correctIndex).length})`,
              },
              { id: 'unanswered', label: `Unanswered (${deck.mcqs.length - answeredCount})` },
            ] as const).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setFilterMode(f.id);
                  setCurrentIndex(0);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] border transition-colors cursor-pointer ${
                  filterMode === f.id
                    ? 'border-[#E5C185]/65 bg-[#1B1914] text-[#E5C185]'
                    : 'border-[#232329] bg-[#141417] text-[#8E8A82] hover:text-[#F4F1EA]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {answeredCount > 0 && (
            <button
              type="button"
              onClick={() => {
                onResetExam();
                setTimedSubmitted(false);
                setCurrentIndex(0);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-[#8E8A82] hover:text-[#F4F1EA] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>

        {!currentQ ? (
          <div className="rounded-xl border border-[#232328] bg-[#141417] p-8 text-center space-y-2">
            <p className="text-sm text-[#D8D3C8]">No questions match this filter.</p>
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className="px-3 py-1.5 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold cursor-pointer"
            >
              Show All Questions
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-2">
                <span className="font-mono-label text-[11px] px-2 py-0.5 rounded-md bg-[#19191D] border border-[#26262C] text-[#9B978E]">
                  {currentQ.difficulty}
                </span>
                <span className="font-mono-label text-[11px] text-[#8E8A82]">
                  {currentQ.topicTag}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {revealFeedback && (
                  <span className="font-mono-label text-[11px] text-[#E5C185]">
                    {correctCount}/{answeredCount || 0} Correct
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onToggleBookmark(currentQ.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] transition-colors cursor-pointer ${
                    isBookmarked
                      ? 'border-[#E5C185]/60 bg-[#1B1914] text-[#E5C185]'
                      : 'border-[#25252C] bg-[#151518] text-[#8E8A82] hover:text-[#F4F1EA]'
                  }`}
                >
                  <Bookmark className="w-3 h-3" />
                  {isBookmarked ? 'Flagged' : 'Flag'}
                </button>
              </div>
            </div>

            <h1 className="font-editorial text-3xl sm:text-[34px] font-semibold tracking-tight text-[#F4F1EA] leading-none mb-4">
              Question {safeIndex + 1} of {total}
            </h1>

            {/* Question progress dots */}
            <div className="flex items-center gap-1.5 mb-5 flex-wrap">
              {filteredMcqs.map((q, idx) => {
                const ans = progress.mcqAnswers[q.id];
                const active = idx === safeIndex;
                let dotStyle = 'bg-[#232328] hover:bg-[#34343C]';
                if (ans !== undefined) {
                  if (revealFeedback) {
                    dotStyle = ans === q.correctIndex ? 'bg-[#6CD4A0]/80' : 'bg-[#E57A6B]/80';
                  } else {
                    dotStyle = 'bg-[#8E8A82]';
                  }
                }
                if (active) {
                  dotStyle = 'bg-[#E5C185] ring-2 ring-[#E5C185]/30';
                }
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`Jump to question ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      active ? 'w-7' : 'w-3'
                    } ${dotStyle}`}
                  />
                );
              })}
            </div>

            <p className="text-[15px] sm:text-base leading-relaxed text-[#E9E5DD] mb-5">
              {currentQ.question}
            </p>

            {/* A / B / C / D option rows */}
            <div className="space-y-2.5">
              {currentQ.options.map((opt, idx) => {
                const isSelected = chosen === idx;
                const isRightOption = idx === currentQ.correctIndex;

                let rowClasses =
                  'border-[#25252A] bg-[#141417] hover:border-[#3A3942] hover:bg-[#18181C] text-[#E6E2D9]';
                let badgeClasses = 'bg-[#1D1D22] text-[#9B978E] border-[#2C2C33]';

                if (hasAnswered && revealFeedback) {
                  if (isRightOption) {
                    rowClasses = 'border-[#E5C185]/70 bg-[#1B1915] text-[#F4F1EA]';
                    badgeClasses = 'bg-[#E5C185] text-[#0B0B0C] border-[#E5C185] font-semibold';
                  } else if (isSelected && !isRightOption) {
                    rowClasses = 'border-[#E57A6B]/60 bg-[#1C1414] text-[#F4F1EA]';
                    badgeClasses = 'bg-[#E57A6B] text-[#0B0B0C] border-[#E57A6B] font-semibold';
                  } else {
                    rowClasses = 'border-[#1E1E22] bg-[#111113] text-[#76726A]';
                    badgeClasses = 'bg-[#18181C] text-[#66625B] border-[#232328]';
                  }
                } else if (isSelected) {
                  rowClasses = 'border-[#E5C185] bg-[#1B1915] text-[#F4F1EA]';
                  badgeClasses = 'bg-[#E5C185] text-[#0B0B0C] border-[#E5C185] font-semibold';
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSelectAnswer(currentQ.id, idx)}
                    className={`w-full text-left rounded-xl border px-4 py-3.5 flex items-center justify-between gap-3 transition-all cursor-pointer ${rowClasses}`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-full border text-xs flex items-center justify-center shrink-0 transition-colors ${badgeClasses}`}
                      >
                        {LETTERS[idx]}
                      </span>
                      <span className="text-sm leading-snug">{opt}</span>
                    </div>
                    {hasAnswered && revealFeedback && isRightOption && (
                      <Check className="w-4 h-4 text-[#E5C185] shrink-0" />
                    )}
                    {hasAnswered && revealFeedback && isSelected && !isRightOption && (
                      <X className="w-4 h-4 text-[#E57A6B] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Confidence Calibration Row */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#8E8A82]">
                <Flag className="w-3 h-3" />
                Confidence:
              </span>
              <div className="flex items-center gap-1.5">
                {(['guess', 'unsure', 'confident'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onSetConfidence(currentQ.id, lvl)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] capitalize transition-colors cursor-pointer ${
                      currentConfidence === lvl
                        ? 'border-[#E5C185]/70 bg-[#1B1914] text-[#E5C185]'
                        : 'border-[#232329] bg-[#141417] text-[#8E8A82] hover:text-[#F4F1EA]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* AI Explanation Card */}
            <div
              className={`mt-4 rounded-xl border p-4 transition-all ${
                hasAnswered && revealFeedback
                  ? 'border-[#2B2924] bg-[#161513]'
                  : 'border-[#1E1E23] bg-[#131316]/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#F4F1EA]">AI Explanation</span>
                  {hasAnswered && revealFeedback && (
                    <span
                      className={`font-mono-label text-[10px] px-1.5 py-0.5 rounded ${
                        isCorrect
                          ? 'bg-[#6CD4A0]/15 text-[#6CD4A0]'
                          : 'bg-[#E57A6B]/15 text-[#E57A6B]'
                      }`}
                    >
                      {isCorrect ? 'Correct' : `Answer: ${LETTERS[currentQ.correctIndex]}`}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onAskTutorAbout(
                      `Explain this question in simple intuition and give one memory anchor: "${currentQ.question}" (Correct answer: ${currentQ.options[currentQ.correctIndex]})`
                    )
                  }
                  className="inline-flex items-center gap-1 text-[11px] text-[#9B978E] hover:text-[#E5C185] transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-3 h-3" />
                  Ask Tutor
                </button>
              </div>
              <p className="text-xs sm:text-[13px] leading-relaxed text-[#A7A299]">
                {hasAnswered && revealFeedback
                  ? currentQ.explanation
                  : examMode === 'timed'
                    ? 'Answer recorded. Explanations and topic diagnostics unlock when you submit the timed exam.'
                    : 'Select an option above to reveal the editorial explanation and verify your reasoning.'}
              </p>
            </div>
          </>
        )}

        {/* Navigation + Generate More footer */}
        <div className="mt-6 pt-4 border-t border-[#1E1E22] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safeIndex === 0 || total === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#26262C] bg-[#151518] text-xs font-medium text-[#E5E1D8] hover:border-[#3A3942] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <button
              type="button"
              disabled={safeIndex >= total - 1 || total === 0}
              onClick={() => setCurrentIndex((i) => Math.min(total - 1, i + 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#ecd09d] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Next Question
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            disabled={isGeneratingMore}
            onClick={onGenerateMoreMcqs}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2C2922] bg-[#171614] text-xs text-[#E5C185] hover:bg-[#1F1D18] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {isGeneratingMore ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            +5 AI Questions
          </button>
        </div>
      </section>

      {/* Right Column: Structured Study Guide & Mastery Outline */}
      <div className="lg:col-span-5">
        <MasteryOutline
          deck={deck}
          progress={progress}
          activeTopicTag={currentQ?.topicTag}
          onToggleSectionMastery={onToggleSectionMastery}
          onOpenFullGuide={onOpenFullGuide}
        />
      </div>
    </div>
  );
}
