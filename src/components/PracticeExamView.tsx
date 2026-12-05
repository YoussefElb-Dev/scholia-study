import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  MessageSquare,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type { DeckProgress, StudyDeck } from '../types/study';
import { MasteryOutline } from './MasteryOutline';

interface PracticeExamViewProps {
  deck: StudyDeck;
  progress: DeckProgress;
  onSelectAnswer: (questionId: string, optionIndex: number) => void;
  onResetExam: () => void;
  onToggleSectionMastery: (sectionId: string) => void;
  onOpenFullGuide: () => void;
  onAskTutorAbout: (prompt: string) => void;
  onGenerateMoreMcqs: () => Promise<void>;
  isGeneratingMore: boolean;
}

const LETTERS = ['A', 'B', 'C', 'D'] as const;

export function PracticeExamView({
  deck,
  progress,
  onSelectAnswer,
  onResetExam,
  onToggleSectionMastery,
  onOpenFullGuide,
  onAskTutorAbout,
  onGenerateMoreMcqs,
  isGeneratingMore,
}: PracticeExamViewProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const total = deck.mcqs.length;
  const safeIndex = Math.min(currentIndex, Math.max(0, total - 1));
  const currentQ = deck.mcqs[safeIndex];

  const answeredCount = deck.mcqs.filter((q) => progress.mcqAnswers[q.id] !== undefined).length;
  const correctCount = deck.mcqs.filter((q) => progress.mcqAnswers[q.id] === q.correctIndex).length;

  if (!currentQ) {
    return (
      <div className="rounded-2xl border border-[#232327] bg-[#111113] p-8 text-center">
        <p className="text-[#9B978E] text-sm">No multiple-choice questions in this deck yet.</p>
      </div>
    );
  }

  const chosen = progress.mcqAnswers[currentQ.id];
  const hasAnswered = chosen !== undefined;
  const isCorrect = chosen === currentQ.correctIndex;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: MCQ Practice Test Card (Design B focal pane) */}
      <section className="lg:col-span-7 rounded-2xl border border-[#232327] bg-[#111113] p-5 sm:p-7 flex flex-col">
        <div className="flex items-center justify-between gap-3 mb-2">
          <span className="text-xs font-medium tracking-wide text-[#9B978E]">
            MCQ Practice Test
          </span>
          <div className="flex items-center gap-2">
            <span className="font-mono-label text-[11px] px-2 py-0.5 rounded-md bg-[#19191D] border border-[#26262C] text-[#9B978E]">
              {currentQ.difficulty}
            </span>
            <span className="font-mono-label text-[11px] text-[#E5C185]">
              {correctCount}/{answeredCount || 0} Correct
            </span>
          </div>
        </div>

        <div className="flex items-baseline justify-between gap-4 mb-4">
          <h1 className="font-editorial text-3xl sm:text-[34px] font-semibold tracking-tight text-[#F4F1EA] leading-none">
            Question {safeIndex + 1} of {total}
          </h1>
          {answeredCount > 0 && (
            <button
              type="button"
              onClick={() => {
                onResetExam();
                setCurrentIndex(0);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-[#8E8A82] hover:text-[#F4F1EA] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>

        {/* Question progress dots */}
        <div className="flex items-center gap-1.5 mb-5 flex-wrap">
          {deck.mcqs.map((q, idx) => {
            const ans = progress.mcqAnswers[q.id];
            const active = idx === safeIndex;
            let dotStyle = 'bg-[#232328] hover:bg-[#34343C]';
            if (ans !== undefined) {
              dotStyle = ans === q.correctIndex ? 'bg-[#6CD4A0]/80' : 'bg-[#E57A6B]/80';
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

        <p className="text-[15px] sm:text-base leading-relaxed text-[#E9E5DD] mb-6">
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

            if (hasAnswered) {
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
                {hasAnswered && isRightOption && (
                  <Check className="w-4 h-4 text-[#E5C185] shrink-0" />
                )}
                {hasAnswered && isSelected && !isRightOption && (
                  <X className="w-4 h-4 text-[#E57A6B] shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {/* AI Explanation Card */}
        <div
          className={`mt-5 rounded-xl border p-4 transition-all ${
            hasAnswered
              ? 'border-[#2B2924] bg-[#161513]'
              : 'border-[#1E1E23] bg-[#131316]/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#F4F1EA]">AI Explanation</span>
              {hasAnswered && (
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
            {hasAnswered
              ? currentQ.explanation
              : 'Select an option above to reveal the editorial explanation and verify your reasoning.'}
          </p>
        </div>

        {/* Navigation + Generate More footer */}
        <div className="mt-6 pt-4 border-t border-[#1E1E22] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#26262C] bg-[#151518] text-xs font-medium text-[#E5E1D8] hover:border-[#3A3942] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <button
              type="button"
              disabled={safeIndex >= total - 1}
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
          activeTopicTag={currentQ.topicTag}
          onToggleSectionMastery={onToggleSectionMastery}
          onOpenFullGuide={onOpenFullGuide}
        />
      </div>
    </div>
  );
}
