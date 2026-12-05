import { BookOpen, Check, Clock, FileText, MessageSquare } from 'lucide-react';
import type { DeckProgress, StudyDeck } from '../types/study';
import { computeDeckMastery } from '../lib/storage';

interface StudyGuideViewProps {
  deck: StudyDeck;
  progress: DeckProgress;
  onToggleSectionMastery: (sectionId: string) => void;
  onAskTutorAbout: (prompt: string) => void;
  onJumpToExam: () => void;
  onJumpToMatch: () => void;
}

export function StudyGuideView({
  deck,
  progress,
  onToggleSectionMastery,
  onAskTutorAbout,
  onJumpToExam,
  onJumpToMatch,
}: StudyGuideViewProps) {
  const mastery = computeDeckMastery(deck, progress);

  return (
    <div className="space-y-6">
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
            <h2 className="font-mono-label text-[11px] uppercase tracking-wider text-[#9B978E] mb-3">
              High-Signal Exam Takeaways
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {deck.keyTakeaways.map((point, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-[#202025] bg-[#141417] px-4 py-3 text-xs sm:text-[13px] leading-relaxed text-[#E3DFD6] flex gap-3"
                >
                  <span className="font-mono-label text-[11px] text-[#E5C185] shrink-0 mt-0.5">
                    0{i + 1}
                  </span>
                  <span>{point}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onJumpToExam}
            className="px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] transition-colors cursor-pointer"
          >
            Start Practice Exam ({deck.mcqs.length} Qs)
          </button>
          <button
            type="button"
            onClick={onJumpToMatch}
            className="px-4 py-2 rounded-lg border border-[#2A2A31] bg-[#161619] text-xs font-medium text-[#F4F1EA] hover:border-[#E5C185]/50 transition-colors cursor-pointer"
          >
            Play Line-Matching Diagram
          </button>
        </div>
      </section>

      {/* Detailed Structured Sections */}
      <div className="space-y-4">
        {deck.studyGuide.map((sec, idx) => {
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

                <div className="flex items-center gap-2">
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
                  {sec.bullets.map((b, bIdx) => (
                    <li
                      key={bIdx}
                      className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#E3DFD6]"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#E5C185] mt-2 shrink-0" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}

              {sec.keyTerms.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-4 border-t border-[#1E1E22]">
                  {sec.keyTerms.map((kt) => (
                    <div
                      key={kt.term}
                      className="rounded-xl bg-[#151518] border border-[#222228] p-3.5"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#E5C185] mb-1">
                        <BookOpen className="w-3.5 h-3.5" />
                        {kt.term}
                      </div>
                      <p className="text-xs text-[#A9A49B] leading-relaxed">{kt.definition}</p>
                    </div>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
