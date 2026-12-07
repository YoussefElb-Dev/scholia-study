import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Clock,
  Download,
  FileCheck2,
  Flag,
  History,
  Loader2,
  MessageSquare,
  Printer,
  RotateCcw,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import type { DeckProgress, StudyDeck, TestAttemptReport } from '../types/study';
import { createMcqTestReport, exportTestReportPdf, printTestReport } from '../lib/pdfReport';
import { MasteryOutline } from './MasteryOutline';

interface PracticeExamViewProps {
  deck: StudyDeck;
  progress: DeckProgress;
  onSelectAnswer: (questionId: string, optionIndex: number) => void;
  onToggleBookmark: (questionId: string) => void;
  onSetConfidence: (questionId: string, level: 'guess' | 'unsure' | 'confident') => void;
  onResetExam: () => void;
  onRecordTestReport: (report: TestAttemptReport) => void;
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
  onRecordTestReport,
  onToggleSectionMastery,
  onOpenFullGuide,
  onAskTutorAbout,
  onGenerateMoreMcqs,
  isGeneratingMore,
}: PracticeExamViewProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [examMode, setExamMode] = useState<'practice' | 'timed'>('practice');
  const [timedSubmitted, setTimedSubmitted] = useState(false);
  const initialDuration = Math.max(180, deck.mcqs.length * 60);
  const [secondsLeft, setSecondsLeft] = useState(() => initialDuration);
  const [filterMode, setFilterMode] = useState<FilterMode>('all');

  // Graded Test Report state (created whenever a test is finished/submitted)
  const [activeReport, setActiveReport] = useState<TestAttemptReport | null>(null);
  const [showReportView, setShowReportView] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);

  const bookmarks = progress.mcqBookmarks ?? [];
  const confidenceMap = progress.mcqConfidence ?? {};
  const savedReports = progress.testReports ?? [];

  useEffect(() => {
    setSecondsLeft(Math.max(180, deck.mcqs.length * 60));
    setTimedSubmitted(false);
    setCurrentIndex(0);
    setShowReportView(false);
  }, [deck.id, deck.mcqs.length]);

  const finalizeAndSaveTestReport = (modeOverride?: 'practice' | 'timed') => {
    const elapsed = Math.max(0, initialDuration - secondsLeft);
    const report = createMcqTestReport(
      deck,
      progress,
      modeOverride ?? examMode,
      (modeOverride ?? examMode) === 'timed' ? elapsed : undefined
    );
    onRecordTestReport(report);
    setActiveReport(report);
    setShowReportView(true);
    if ((modeOverride ?? examMode) === 'timed') {
      setTimedSubmitted(true);
    }
  };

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

  // Auto-generate report when timed exam countdown hits 0
  useEffect(() => {
    if (examMode === 'timed' && timedSubmitted && secondsLeft === 0 && !activeReport) {
      finalizeAndSaveTestReport('timed');
    }
  }, [examMode, timedSubmitted, secondsLeft]);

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
  const wrongCount = answeredCount - correctCount;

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
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: MCQ Practice & Timed Exam Card */}
        <section className="lg:col-span-7 rounded-2xl border border-[#232327] bg-[#111113] p-5 sm:p-7 flex flex-col">
          {/* Mode & Report Action Header */}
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
                Practice Mode ({deck.mcqs.length} Qs)
              </button>
              <button
                type="button"
                onClick={() => {
                  setExamMode('timed');
                  setTimedSubmitted(false);
                  setSecondsLeft(Math.max(180, deck.mcqs.length * 60));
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

            <div className="flex items-center gap-2 flex-wrap">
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

              {/* Finish & Grade Test Report button (available for EVERY test taken) */}
              <button
                type="button"
                onClick={() => finalizeAndSaveTestReport()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] transition-colors cursor-pointer"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                {examMode === 'timed' && !timedSubmitted
                  ? `Submit & Print Report (${answeredCount}/${deck.mcqs.length})`
                  : `Finish & Export Report (${answeredCount}/${deck.mcqs.length})`}
              </button>

              {savedReports.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowHistoryDrawer((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#2A2822] bg-[#161513] text-xs text-[#E5C185] hover:border-[#E5C185] cursor-pointer"
                  title="View all past test reports"
                >
                  <History className="w-3.5 h-3.5" />
                  Reports ({savedReports.length})
                </button>
              )}
            </div>
          </div>

          {/* Past Test Reports History Strip */}
          {showHistoryDrawer && savedReports.length > 0 && (
            <div className="mb-5 rounded-xl border border-[#2A2822] bg-[#151412] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono-label text-[10px] uppercase tracking-wider text-[#E5C185]">
                  Saved Test Reports History ({savedReports.length} Attempts)
                </span>
                <button
                  type="button"
                  onClick={() => setShowHistoryDrawer(false)}
                  className="text-xs text-[#8E8A82] hover:text-[#F4F1EA] cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {savedReports.map((rep) => (
                  <div
                    key={rep.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#24231F] bg-[#111113] px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#F4F1EA]">
                        Attempt #{rep.attemptNumber}
                      </span>{' '}
                      <span className="text-[#8E8A82]">
                        · {new Date(rep.takenAt).toLocaleString()} · {rep.mode.toUpperCase()}
                      </span>
                      <div className="font-mono-label text-[11px] mt-0.5 flex items-center gap-2.5">
                        <span className="text-[#E5C185]">
                          Score: {rep.correctCount}/{rep.totalQuestions} ({rep.scorePct}%)
                        </span>
                        <span className="text-[#6CD4A0]">✓ {rep.correctCount} Right</span>
                        <span className="text-[#E57A6B]">✗ {rep.wrongCount} Wrong</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveReport(rep);
                          setShowReportView(true);
                        }}
                        className="px-2.5 py-1 rounded bg-[#1D1B16] border border-[#353024] text-[#E5C185] text-[11px] cursor-pointer"
                      >
                        View Report
                      </button>
                      <button
                        type="button"
                        onClick={() => exportTestReportPdf(rep)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#E5C185] text-[#0B0B0C] font-semibold text-[11px] cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => printTestReport(rep)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#2B2B33] bg-[#16161A] text-[#F4F1EA] text-[11px] cursor-pointer"
                      >
                        <Printer className="w-3 h-3" />
                        Print
                      </button>
                    </div>
                  </div>
                ))}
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
                  label: `Missed (${wrongCount})`,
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
                  setShowReportView(false);
                  setCurrentIndex(0);
                }}
                className="inline-flex items-center gap-1.5 text-xs text-[#8E8A82] hover:text-[#F4F1EA] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Answers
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

              {/* Numbered Question Navigator Pills (scales cleanly to 30, 50, 100+ questions) */}
              <div className="flex items-center gap-1.5 mb-5 overflow-x-auto pb-1">
                {filteredMcqs.map((q, idx) => {
                  const ans = progress.mcqAnswers[q.id];
                  const active = idx === safeIndex;
                  let pillClass = 'border-[#25252C] bg-[#151518] text-[#8E8A82] hover:text-[#F4F1EA]';
                  if (ans !== undefined) {
                    if (revealFeedback) {
                      pillClass =
                        ans === q.correctIndex
                          ? 'border-[#6CD4A0]/60 bg-[#102419] text-[#6CD4A0] font-semibold'
                          : 'border-[#E57A6B]/60 bg-[#261214] text-[#E57A6B] font-semibold';
                    } else {
                      pillClass = 'border-[#E5C185]/50 bg-[#1C1A14] text-[#E5C185]';
                    }
                  }
                  if (active) {
                    pillClass = 'border-[#E5C185] bg-[#E5C185] text-[#0B0B0C] font-bold';
                  }
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      aria-label={`Jump to question ${idx + 1}`}
                      className={`min-w-[28px] h-7 px-1.5 rounded-lg border font-mono-label text-[11px] shrink-0 transition-all cursor-pointer ${pillClass}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <p className="text-[15px] sm:text-base leading-relaxed text-[#E9E5DD] mb-5">
                {currentQ.question}
              </p>

              {/* A / B / C / D option rows with Right (Emerald Green) & Wrong (Coral Red) highlighted */}
              <div className="space-y-2.5">
                {currentQ.options.map((opt, idx) => {
                  const isSelected = chosen === idx;
                  const isRightOption = idx === currentQ.correctIndex;

                  let rowClasses =
                    'border-[#25252A] bg-[#141417] hover:border-[#3A3942] hover:bg-[#18181C] text-[#E6E2D9]';
                  let badgeClasses = 'bg-[#1D1D22] text-[#9B978E] border-[#2C2C33]';

                  if (hasAnswered && revealFeedback) {
                    if (isRightOption) {
                      rowClasses = 'border-[#6CD4A0] bg-[#102419] text-[#F4F1EA]';
                      badgeClasses = 'bg-[#6CD4A0] text-[#0B0B0C] border-[#6CD4A0] font-semibold';
                    } else if (isSelected && !isRightOption) {
                      rowClasses = 'border-[#E57A6B] bg-[#261214] text-[#F4F1EA]';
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
                        <span className="inline-flex items-center gap-1 font-mono-label text-[10px] px-2 py-0.5 rounded bg-[#6CD4A0]/20 text-[#6CD4A0] shrink-0">
                          <Check className="w-3.5 h-3.5" />
                          {isSelected ? 'RIGHT' : 'CORRECT'}
                        </span>
                      )}
                      {hasAnswered && revealFeedback && isSelected && !isRightOption && (
                        <span className="inline-flex items-center gap-1 font-mono-label text-[10px] px-2 py-0.5 rounded bg-[#E57A6B]/20 text-[#E57A6B] shrink-0">
                          <X className="w-3.5 h-3.5" />
                          WRONG
                        </span>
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
                      ? 'Answer recorded. Explanations and full right/wrong report unlock when you finish the test.'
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
              {safeIndex < total - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIndex((i) => Math.min(total - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#ecd09d] transition-colors cursor-pointer"
                >
                  Next Question
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => finalizeAndSaveTestReport()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6CD4A0] text-[#0B0B0C] text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  Finish Test &amp; Print/Export PDF Report
                </button>
              )}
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

      {/* OFFICIAL GRADED TEST REPORT WITH RIGHT (GREEN) & WRONG (RED) HIGHLIGHTED + PDF EXPORT */}
      {showReportView && activeReport && (
        <section className="rounded-2xl border-2 border-[#E5C185]/60 bg-[#111113] p-5 sm:p-7 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#222228]">
            <div>
              <span className="font-mono-label text-[11px] uppercase tracking-widest text-[#E5C185]">
                SCHOLIA Official Graded Test Report · Attempt #{activeReport.attemptNumber}
              </span>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F4F1EA] mt-1">
                {activeReport.deckTitle} — {activeReport.correctCount} / {activeReport.totalQuestions} Correct ({
                  activeReport.scorePct
                }%)
              </h2>
              <p className="text-xs text-[#9B978E] mt-1">
                Taken {new Date(activeReport.takenAt).toLocaleString()} · Mode:{' '}
                {activeReport.mode.toUpperCase()} · Right answers highlighted in Emerald Green, wrong answers highlighted in Coral Red.
              </p>
              {overconfidentMisses > 0 && (
                <p className="text-xs text-[#E57A6B] mt-1">
                  Calibration Alert: {overconfidentMisses} missed{' '}
                  {overconfidentMisses === 1 ? 'question was' : 'questions were'} tagged “Confident”.
                </p>
              )}
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => exportTestReportPdf(activeReport)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Export PDF Report
              </button>
              <button
                type="button"
                onClick={() => printTestReport(activeReport)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#353024] bg-[#171613] text-xs font-medium text-[#F4F1EA] hover:border-[#E5C185] transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#E5C185]" />
                Print Highlighted Report
              </button>
              <button
                type="button"
                onClick={() => setShowReportView(false)}
                className="px-3 py-2.5 rounded-xl border border-[#26262C] bg-[#151518] text-xs text-[#9B978E] hover:text-[#F4F1EA] cursor-pointer"
              >
                Hide Report
              </button>
            </div>
          </div>

          {/* Score Summary Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#25252C] bg-[#151518] p-3.5">
              <div className="font-mono-label text-[10px] uppercase text-[#8E8A82]">
                Total Questions
              </div>
              <div className="font-editorial text-2xl font-semibold text-[#F4F1EA] mt-1">
                {activeReport.totalQuestions}
              </div>
            </div>
            <div className="rounded-xl border border-[#6CD4A0]/50 bg-[#102419] p-3.5">
              <div className="font-mono-label text-[10px] uppercase text-[#6CD4A0]">
                ✓ Right (Green)
              </div>
              <div className="font-editorial text-2xl font-semibold text-[#6CD4A0] mt-1">
                {activeReport.correctCount}
              </div>
            </div>
            <div className="rounded-xl border border-[#E57A6B]/50 bg-[#261214] p-3.5">
              <div className="font-mono-label text-[10px] uppercase text-[#E57A6B]">
                ✗ Wrong (Red)
              </div>
              <div className="font-editorial text-2xl font-semibold text-[#E57A6B] mt-1">
                {activeReport.wrongCount}
              </div>
            </div>
            <div className="rounded-xl border border-[#25252C] bg-[#151518] p-3.5">
              <div className="font-mono-label text-[10px] uppercase text-[#E5C185]">
                Unanswered
              </div>
              <div className="font-editorial text-2xl font-semibold text-[#E5C185] mt-1">
                {activeReport.unansweredCount}
              </div>
            </div>
          </div>

          {/* Question-by-Question Highlighted Breakdown */}
          <div className="space-y-4">
            {activeReport.items.map((item) => {
              const isRight = item.status === 'correct';
              const isWrong = item.status === 'wrong';

              const cardBorder = isRight
                ? 'border-[#6CD4A0]/60 bg-[#0D1A13]'
                : isWrong
                  ? 'border-[#E57A6B]/60 bg-[#1F1012]'
                  : 'border-[#E5C185]/45 bg-[#171511]';

              return (
                <div
                  key={item.questionId}
                  className={`rounded-xl border p-4 sm:p-5 space-y-3 ${cardBorder}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-label text-xs font-bold text-[#F4F1EA]">
                        Question {item.questionNumber} of {activeReport.totalQuestions}
                      </span>
                      <span className="font-mono-label text-[10px] px-2 py-0.5 rounded bg-[#18181C] text-[#9B978E]">
                        {item.topicTag} · {item.difficulty}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 font-mono-label text-[11px] font-bold px-2.5 py-1 rounded-md ${
                        isRight
                          ? 'bg-[#6CD4A0] text-[#0B0B0C]'
                          : isWrong
                            ? 'bg-[#E57A6B] text-[#0B0B0C]'
                            : 'bg-[#E5C185] text-[#0B0B0C]'
                      }`}
                    >
                      {isRight ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> RIGHT / CORRECT
                        </>
                      ) : isWrong ? (
                        <>
                          <X className="w-3.5 h-3.5" /> WRONG / INCORRECT
                        </>
                      ) : (
                        'UNANSWERED'
                      )}
                    </span>
                  </div>

                  <p className="text-sm sm:text-[15px] font-medium text-[#F4F1EA] leading-snug">
                    {item.question}
                  </p>

                  <div className="space-y-2">
                    {item.options.map((opt, optIdx) => {
                      const letter = LETTERS[optIdx] ?? String(optIdx + 1);
                      const isCorrectOpt = optIdx === item.correctIndex;
                      const isSelectedOpt = item.selectedIndex === optIdx;

                      let optStyle = 'border-[#24242A] bg-[#131316] text-[#9B978E]';
                      let tagLabel: string | null = null;

                      if (isCorrectOpt && isSelectedOpt) {
                        optStyle =
                          'border-[#6CD4A0] bg-[#112A1D] text-[#F4F1EA] font-semibold';
                        tagLabel = '✓ YOUR ANSWER (RIGHT)';
                      } else if (isCorrectOpt) {
                        optStyle =
                          'border-[#6CD4A0] bg-[#112A1D] text-[#F4F1EA] font-semibold';
                        tagLabel = '✓ CORRECT ANSWER';
                      } else if (isSelectedOpt && !isCorrectOpt) {
                        optStyle =
                          'border-[#E57A6B] bg-[#2B1315] text-[#F4F1EA] font-semibold';
                        tagLabel = '✗ YOUR ANSWER (WRONG)';
                      }

                      return (
                        <div
                          key={optIdx}
                          className={`rounded-lg border px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm ${optStyle}`}
                        >
                          <div>
                            <span className="font-mono-label font-bold mr-2">{letter}.</span>
                            <span>{opt}</span>
                          </div>
                          {tagLabel && (
                            <span
                              className={`font-mono-label text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                                isCorrectOpt
                                  ? 'bg-[#6CD4A0] text-[#0B0B0C]'
                                  : 'bg-[#E57A6B] text-[#0B0B0C]'
                              }`}
                            >
                              {tagLabel}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {item.explanation && (
                    <div className="pt-2 border-t border-[#25252C] text-xs text-[#B8B3A8]">
                      <strong className="text-[#E5C185]">Explanation:</strong> {item.explanation}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
